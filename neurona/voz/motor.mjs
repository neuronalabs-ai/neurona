/**
 * Voz en vivo en el motor de Neurona (pieza V4, 2-dic 2026; diseño: DISENO-NEURONA-JARVIS «Ajuste 15:15 · A3»).
 *
 * Quién arranca la voz: el motor (`arbrain/scripts/servidor.mjs`), nunca la ventana (cerrar la ventana no apaga el
 * motor, y la voz no debe morir con ella). Este archivo es todo lo nuestro; en `servidor.mjs` solo hay unos renglones
 * que lo llaman (arrancar, apagar, relanzar al guardar la llave, y las rutas `/voz…` del control).
 *
 *   - APAGADA DE FÁBRICA. Sin `voz.json` con `encendida: true`, sin llave de Gemini o sin el módulo instalado no se
 *     lanza ningún proceso, y por tanto la Mac no pide el micrófono. Recién instalada: nada.
 *   - Solo Mac (la llamada con Gemini y la cancelación de eco del módulo existen solo en macOS).
 *   - El módulo de voz (repo abierto neuronalabs-ai/neurona-voz, AGPL-3.0) vive aparte, en `dirModulo()`: su núcleo
 *     (`nucleo/arrancar.mjs`) y la mini-app «Neurona Voz» (`NeuronaVoz.app`, a cuyo nombre la Mac pide el micrófono).
 *     Aquí no hay código suyo: solo se lanza como un programa aparte, con el Node que Neurona ya trae.
 *   - La llave de Gemini y la credencial de `/api/voz` viajan SOLO por la primera línea de su entrada; nunca por
 *     argumentos, variables ni archivos. La llave no llega al cerebro (`sinLlavesDeVoz`).
 *   - La entrada queda abierta como vigía: si el motor muere, el núcleo cuelga y se va solo.
 *
 * Sin dependencias.
 */
import { spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** La llave que usa la voz en vivo. Vive en el mismo archivo privado que las demás (llaves.json, 0600). */
export const LLAVE_VOZ = 'GEMINI_API_KEY'
/** Repo abierto del módulo (AGPL-3.0). La app enlaza al commit exacto (src/lib/voz/modulo.ts). */
export const REPO_MODULO = 'neuronalabs-ai/neurona-voz'
/**
 * Nombre para despertar por defecto del cliente: «Nuri» («Oye Nuri» / «Hey Nuri»), el nombre de fábrica del asistente
 * (decisión del 2-dic 16:49; manda sobre «Neurona» del pre-mortem M2). Cada persona lo cambia en Ajustes › Esta
 * computadora › Voz en vivo.
 */
export const NOMBRE_POR_DEFECTO = 'Nuri'
/** Voces de Gemini Live que ofrece Ajustes (vacío = la de Gemini por defecto). */
export const VOCES = ['', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Aoede', 'Leda', 'Orus', 'Zephyr']
export const SILENCIO_S = 40
/**
 * Tope propio de minutos de Gemini (pre-mortem M1): una llamada no pasa de 15 min y el día no pasa de 60. Al llegar,
 * el módulo cuelga y avisa en la pastilla; con el día agotado, «Oye Nuri» avisa y no abre. Lo usado se guarda en la
 * carpeta privada de la voz (voz-en-vivo/uso-voz.json, solo fecha y milisegundos).
 */
export const TOPE_LLAMADA_MIN = 15
export const TOPE_DIA_MIN = 60
const MAX_CAIDAS = 5

export const dirModulo = (home = homedir(), env = process.env) => env.NEURONA_VOZ_DIR?.trim() || join(home, 'Library', 'Application Support', 'Neurona Voz')
export const rutaNucleo = (dir) => join(dir, 'nucleo', 'arrancar.mjs')
export const rutaMiniApp = (dir) => join(dir, 'NeuronaVoz.app')

/**
 * 26.12.13 (decisión de producto, 3-dic 16:10: todos los permisos seguidos en la instalación): la mini-app «Neurona Voz»
 * ya trae `--perms` (imprime el estado) y `--request mic|speech` (pide y lo imprime). Se lanza con `open` (así macOS se lo
 * atribuye a ella, no al motor) y su salida va a un archivo con `open --stdout`: sin tocar su binario.
 * Estado: `granted` | `denied` | `unknown` (aún no se le preguntó). `speechNeeded` false = esta Mac no lo necesita.
 */
export function leerSalidaPermisos(texto) {
  for (const l of String(texto ?? '').split('\n').reverse()) {
    try { const j = JSON.parse(l); if (j && j.type === 'perms') return { mic: j.mic, speech: j.speech, speechNeeded: j.speechNeeded !== false } } catch { /* otra línea */ }
  }
  return null
}

const archivoSalida = () => join(tmpdir(), `neurona-voz-permisos-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`)

/** Lee el estado de los permisos de la mini-app (espera a que termine; unos cientos de ms). */
const leerPermisosMiniApp = (app) => new Promise((ok) => {
  const salida = archivoSalida()
  const h = spawn('open', ['-W', '-n', '-g', '--stdout', salida, app, '--args', '--perms'], { stdio: 'ignore' })
  const t = setTimeout(() => { try { h.kill() } catch { /* ya terminó */ } }, 15_000)
  h.on('close', () => {
    clearTimeout(t)
    let texto = ''
    try { texto = readFileSync(salida, 'utf8') } catch { /* sin salida */ }
    try { rmSync(salida, { force: true }) } catch { /* no estaba */ }
    ok(leerSalidaPermisos(texto))
  })
  h.on('error', () => { clearTimeout(t); ok(null) })
})

/** Pide UN permiso (`mic` o `speech`) a nombre de la mini-app; no espera la respuesta de la persona. */
const pedirUnPermisoMiniApp = (app, que) => {
  const h = spawn('open', ['-W', '-n', '-g', app, '--args', '--request', que], { detached: true, stdio: 'ignore' })
  h.unref()
}
/** Los cuatro botones hacia el cerebro (puerta `/api/voz`). Es nuestro, vive junto a este archivo. */
export const rutaCerebro = () => join(dirname(fileURLToPath(import.meta.url)), 'cerebro.mjs')

/** Las llaves que sí viajan al cerebro: todas menos la de la voz. Pura. */
export function sinLlavesDeVoz(llaves) {
  const o = { ...llaves }
  delete o[LLAVE_VOZ]
  return o
}

/**
 * Nombre para despertar válido: una palabra de 4 a 20 letras (con acentos). La misma regla que el oído del módulo
 * (`WakeWord.setName`): un nombre de 3 letras lo rechazaba en silencio y seguía despertando con el anterior. Puro.
 */
export function nombreValido(n) {
  return typeof n === 'string' && /^[\p{L}]{4,20}$/u.test(n.trim())
}

/**
 * El idioma que eligió la persona ('es' o 'en'), como el daemon (`server/src/idioma.ts › idiomaInstalacion`):
 * `ARBRAIN_IDIOMA` > `idioma.json` de Ajustes (en la misma carpeta que llaves.json) > marcador `arbrain/IDIOMA` > español.
 */
export function idiomaVoz(dirConfig, env = process.env, marcador = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'arbrain', 'IDIOMA')) {
  const norm = (v) => { const t = String(v ?? '').trim().toLowerCase(); return t === 'en' || t.startsWith('en-') || t === 'english' || t === 'ingles' || t === 'inglés' ? 'en' : 'es' }
  if (env.ARBRAIN_IDIOMA?.trim()) return norm(env.ARBRAIN_IDIOMA)
  try { return norm(JSON.parse(readFileSync(join(dirConfig, 'idioma.json'), 'utf8').replace(/^\ufeff/, ''))?.idioma) } catch { /* sin Ajustes */ }
  try {
    const l = readFileSync(marcador, 'utf8').split(/\r?\n/).map((x) => x.trim()).find((x) => x && !x.startsWith('#'))
    if (l) return norm(l)
  } catch { /* sin marcador */ }
  return 'es'
}

/** Lee `voz.json`. Sin archivo o ilegible: apagada, con los valores de fábrica. Pura salvo la lectura. */
export function leerAjustes(ruta) {
  let j = null
  try { j = JSON.parse(readFileSync(ruta, 'utf8')) } catch { /* de fábrica */ }
  return {
    encendida: j?.encendida === true,
    nombre: nombreValido(j?.nombre) ? j.nombre.trim() : NOMBRE_POR_DEFECTO,
    voz: VOCES.includes(j?.voz) ? j.voz : '',
  }
}

function escribirPrivado(ruta, texto) {
  mkdirSync(dirname(ruta), { recursive: true, mode: 0o700 })
  const tmp = `${ruta}.${process.pid}.tmp`
  writeFileSync(tmp, texto, { mode: 0o600 })
  chmodSync(tmp, 0o600)
  renameSync(tmp, ruta)
}

/**
 * ¿Parece una llave de Gemini (Google AI Studio)? `AIza…` (39) o las nuevas `AQ.…`. Pura. Sirve para no guardar por
 * error lo que haya en el portapapeles (un texto, una contraseña): solo se toma algo con forma de llave de Gemini.
 */
export function pareceLlaveGemini(v) {
  const t = String(v ?? '').trim().replace(/^['"`]+|['"`]+$/g, '')
  return /^AIza[0-9A-Za-z_-]{35}$/.test(t) || /^AQ\.[0-9A-Za-z_.-]{20,300}$/.test(t)
}

/** El portapapeles de la Mac (texto). Nunca se registra ni se devuelve. */
const leerPortapapelesMac = () => { const r = spawnSync('pbpaste', [], { encoding: 'utf8', timeout: 3000 }); return r.status === 0 ? r.stdout : '' }
const vaciarPortapapelesMac = () => { spawnSync('pbcopy', [], { input: '', timeout: 3000 }) }

/** Valida un cambio de ajustes que llega de la web. Devuelve `{ error }` o `{ ajustes }`. Pura. */
export function aplicarCambio(actual, cambio) {
  const o = { ...actual }
  if ('encendida' in cambio) {
    if (typeof cambio.encendida !== 'boolean') return { error: 'El interruptor no es válido.' }
    o.encendida = cambio.encendida
  }
  if ('nombre' in cambio) {
    if (!nombreValido(cambio.nombre)) return { error: 'El nombre para despertar es una sola palabra, de 4 a 20 letras.' }
    o.nombre = cambio.nombre.trim()
  }
  if ('voz' in cambio) {
    if (!VOCES.includes(cambio.voz)) return { error: 'Esa voz no está en la lista.' }
    o.voz = cambio.voz
  }
  return { ajustes: o }
}

/**
 * @param {{
 *   dirConfig: string,              carpeta privada de configuración del motor (la de llaves.json)
 *   node: () => string,             el Node que usa el motor
 *   llave: () => string | undefined la llave de Gemini guardada (se lee al arrancar, nunca se guarda aquí)
 *   puertoWeb: () => number,
 *   token: () => string,            la credencial de /api/voz de este arranque
 *   registrar?: (texto: string) => void,
 *   plataforma?: string, home?: string, env?: Record<string,string|undefined>, lanzar?: typeof spawn,
 *   guardarLlave?: (valor: string) => void,   guarda la llave de Gemini en el archivo privado (llaves.json, 0600)
 *   portapapeles?: { leer: () => string, vaciar: () => void },   el de la Mac por omisión (pruebas: uno falso)
 * }} op
 */
export function crearVozMotor(op) {
  const registrar = op.registrar ?? (() => {})
  const plataforma = op.plataforma ?? process.platform
  const env = op.env ?? process.env
  const lanzar = op.lanzar ?? spawn
  const rutaAjustes = join(op.dirConfig, 'voz.json')
  const carpeta = join(op.dirConfig, 'voz-en-vivo')
  const dir = dirModulo(op.home ?? homedir(), env)
  const S = { hijo: null, caidas: 0, apagando: false, espera: null, ultimo: null, aviso: null, motivo: null }

  const ajustes = () => leerAjustes(rutaAjustes)
  const hayModulo = () => existsSync(rutaNucleo(dir)) && existsSync(rutaMiniApp(dir))

  /** Por qué no corre (null = puede correr). Texto para la persona. */
  function impedimento() {
    if (plataforma !== 'darwin') return 'La voz en vivo por ahora solo está en Mac.'
    if (!ajustes().encendida) return 'Está apagada.'
    if (!op.llave()) return 'Falta tu llave de Gemini.'
    // 26.12.17 (ronda 11): sin la ruta (enseñaba la carpeta interna de la app); el arreglo es actualizar.
    if (!hayModulo()) return 'Falta el módulo de voz en esta Mac: actualiza Neurona (clase 6).'
    return null
  }

  function arrancar() {
    if (S.hijo || S.apagando) return false
    const no = impedimento()
    S.motivo = no
    if (no) return false
    mkdirSync(carpeta, { recursive: true, mode: 0o700 })
    try { chmodSync(carpeta, 0o700) } catch { /* */ }
    const a = ajustes()
    // Entorno mínimo: nada de las llaves ni tokens del motor (no se heredan de la terminal).
    const entorno = { PATH: env.PATH ?? '/usr/bin:/bin', HOME: op.home ?? homedir(), LANG: env.LANG ?? 'es_MX.UTF-8', TMPDIR: env.TMPDIR ?? '/tmp' }
    const hijo = lanzar(op.node(), [rutaNucleo(dir)], { cwd: dir, env: entorno, stdio: ['pipe', 'ignore', 'pipe'] })
    S.hijo = hijo
    const conf = {
      llave: op.llave(), app: rutaMiniApp(dir), carpeta,
      cerebro: { modulo: rutaCerebro(), url: `http://127.0.0.1:${op.puertoWeb()}`, token: op.token() },
      nombre: a.nombre, ...(a.voz ? { voz: a.voz } : {}), silencioS: SILENCIO_S,
      topeLlamadaMin: TOPE_LLAMADA_MIN, topeDiaMin: TOPE_DIA_MIN, idioma: idiomaVoz(op.dirConfig, env),
    }
    hijo.stdin.on('error', () => {})
    hijo.stdin.write(`${JSON.stringify(conf)}\n`)
    let resto = ''
    hijo.stderr?.on('data', (d) => {
      resto += d.toString('utf8')
      let i
      while ((i = resto.indexOf('\n')) >= 0) {
        const l = resto.slice(0, i); resto = resto.slice(i + 1)
        // El núcleo registra una línea JSON por evento y nunca lo dicho. Se guarda el tipo del último.
        try {
          const j = JSON.parse(l)
          S.ultimo = j?.tipo ?? S.ultimo
          // El último aviso (tope_llamada, tope_dia, key, quota…): Ajustes lo enseña. Nunca lleva lo dicho.
          if (j?.tipo === 'aviso' && typeof j.razon === 'string') S.aviso = { razon: j.razon, t: j.t ?? new Date().toISOString() }
        } catch { /* */ }
        if (l.trim()) registrar(`Voz en vivo: ${l.slice(0, 400)}`)
      }
    })
    hijo.on('exit', (codigo, senal) => {
      // Apagado a propósito (apagar): no es una caída y no se relanza.
      if (S.hijo !== hijo || S.apagando) return
      S.hijo = null
      S.caidas += 1
      registrar(`Voz en vivo: el módulo salió (${senal ?? codigo}).`)
      if (codigo === 2) { S.motivo = 'El módulo de voz rechazó su configuración.'; return }
      if (S.caidas > MAX_CAIDAS) { S.motivo = 'El módulo de voz se cayó varias veces; la apagué hasta el próximo arranque.'; return }
      clearTimeout(S.espera)
      S.espera = setTimeout(() => arrancar(), Math.min(30_000, 1000 * 2 ** S.caidas))
      S.espera.unref?.()
    })
    hijo.on('error', (e) => registrar(`Voz en vivo: no pude lanzar el módulo (${e?.message ?? e}).`))
    registrar(`Voz en vivo: encendida («Oye ${a.nombre}»).`)
    return true
  }

  function apagar() {
    clearTimeout(S.espera)
    const h = S.hijo
    S.hijo = null
    if (!h) return Promise.resolve()
    return new Promise((ok) => {
      const t = setTimeout(() => { try { h.kill('SIGKILL') } catch { /* */ } ok() }, 4000)
      t.unref?.()
      h.once('exit', () => { clearTimeout(t); ok() })
      try { h.stdin.end() } catch { /* */ }
      try { h.kill('SIGTERM') } catch { /* */ }
    })
  }

  async function relanzar() {
    await apagar()
    S.caidas = 0
    return arrancar()
  }

  function mandar(cmd) {
    if (!S.hijo) return false
    try { S.hijo.stdin.write(`${JSON.stringify({ cmd })}\n`); return true } catch { return false }
  }

  function estado() {
    const a = ajustes()
    return {
      plataforma: plataforma === 'darwin' ? 'mac' : 'otra',
      encendida: a.encendida, nombre: a.nombre, voz: a.voz, voces: VOCES,
      llave: !!op.llave(), modulo: hayModulo(), corriendo: !!S.hijo,
      motivo: S.hijo ? null : (S.motivo ?? impedimento()), ultimo: S.ultimo, aviso: S.aviso,
      topes: { llamadaMin: TOPE_LLAMADA_MIN, diaMin: TOPE_DIA_MIN },
      repo: REPO_MODULO,
    }
  }

  /** Rutas del control del motor: GET /voz · POST /voz/ajustes · /voz/probar · /voz/llamar · /voz/colgar. */
  async function atenderControl({ metodo, ruta, cuerpo }) {
    if (metodo === 'GET' && ruta === '/voz') return [200, estado()]
    if (metodo !== 'POST') return [404, { error: 'No existe.' }]
    if (ruta === '/voz/ajustes') {
      const r = aplicarCambio(ajustes(), cuerpo ?? {})
      if (r.error) return [400, { error: r.error }]
      escribirPrivado(rutaAjustes, JSON.stringify(r.ajustes, null, 1) + '\n')
      registrar(`Voz en vivo: ajustes guardados (${r.ajustes.encendida ? 'encendida' : 'apagada'}).`)
      await apagar()
      S.caidas = 0
      if (r.ajustes.encendida) arrancar()
      return [200, estado()]
    }
    if (ruta === '/voz/probar') {
      if (!S.hijo) arrancar()
      if (!S.hijo) return [409, { error: estado().motivo ?? 'La voz no está corriendo.', ...estado() }]
      mandar('pedir_permisos')
      return [200, estado()]
    }
    // 26.12.12 (decisión de producto, 3-dic): los permisos de macOS se piden al instalar, en la bienvenida, sin buscar nada
    // en Ajustes. La mini-app «Neurona Voz» los pide a SU nombre (`--request mic`, luego `--request speech`), lanzada por
    // LaunchServices (`open`), así el permiso queda en esa copia y no en el motor. No hace falta llave ni encender la voz.
    // 26.12.13: el paso «Permisos» de la bienvenida lee el estado y pide uno por uno, con su frase antes.
    if (ruta === '/voz/permisos-estado') {
      if (plataforma !== 'darwin') return [409, { error: 'La voz en vivo por ahora solo está en Mac.' }]
      if (!hayModulo()) return [409, { error: 'Falta el módulo de voz en esta Mac: actualiza Neurona (clase 6).' }]
      const e = await (op.leerPermisosMac ?? leerPermisosMiniApp)(rutaMiniApp(dir))
      return e ? [200, e] : [503, { error: 'No pude leer los permisos de «Neurona Voz».' }]
    }
    if (ruta === '/voz/pedir-permiso') {
      if (plataforma !== 'darwin') return [409, { error: 'La voz en vivo por ahora solo está en Mac.' }]
      if (!hayModulo()) return [409, { error: 'Falta el módulo de voz en esta Mac: actualiza Neurona (clase 6).' }]
      const que = cuerpo?.que
      if (que !== 'mic' && que !== 'speech') return [400, { error: 'que: mic | speech' }]
      ;(op.pedirUnPermisoMac ?? pedirUnPermisoMiniApp)(rutaMiniApp(dir), que)
      registrar(`Voz en vivo: pedí a «Neurona Voz» ${que === 'mic' ? 'el micrófono' : 'el reconocimiento de voz'} (aviso de macOS).`)
      return [200, { pedido: true, que }]
    }
    if (ruta === '/voz/pedir-permisos') {
      if (plataforma !== 'darwin') return [409, { error: 'La voz en vivo por ahora solo está en Mac.' }]
      if (!hayModulo()) return [409, { error: 'Falta el módulo de voz en esta Mac: actualiza Neurona (clase 6).' }]
      const pedir = op.pedirPermisosMac ?? ((app) => {
        const h = spawn('/bin/sh', ['-c', 'open -W -n -g "$1" --args --request mic; open -W -n -g "$1" --args --request speech', 'sh', app], { detached: true, stdio: 'ignore' })
        h.unref()
      })
      pedir(rutaMiniApp(dir))
      registrar('Voz en vivo: pedí a «Neurona Voz» el micrófono y el reconocimiento de voz (avisos de macOS).')
      return [200, { pedido: true }]
    }
    // «Pegar la llave copiada»: la llave pasa del portapapeles al archivo privado aquí mismo, en el motor. No viaja por
    // el chat, ni por el modelo, ni por la página: la respuesta solo dice si quedó. Así las manos de Nuri pueden
    // copiarla en Google AI Studio (botón «Copiar») y dejarla puesta sin leerla ni escribirla nunca.
    if (ruta === '/voz/llave-portapapeles') {
      if (plataforma !== 'darwin' || !op.guardarLlave) return [409, { error: 'La voz en vivo por ahora solo está en Mac.' }]
      const pp = op.portapapeles ?? { leer: leerPortapapelesMac, vaciar: vaciarPortapapelesMac }
      const texto = String(pp.leer() ?? '').trim().replace(/^['"`]+|['"`]+$/g, '')
      if (!pareceLlaveGemini(texto)) return [400, { error: 'Lo copiado no parece una llave de Gemini. Cópiala con el botón «Copiar» de Google AI Studio y vuelve a intentar.' }]
      op.guardarLlave(texto)
      try { if (String(pp.leer() ?? '').trim().replace(/^['"`]+|['"`]+$/g, '') === texto) pp.vaciar() } catch { /* */ }
      registrar('Voz en vivo: llave de Gemini guardada desde el portapapeles (el portapapeles quedó vacío).')
      await relanzar()
      return [200, { ...estado(), guardada: true }]
    }
    if (ruta === '/voz/llamar' || ruta === '/voz/colgar') {
      if (!mandar(ruta === '/voz/llamar' ? 'llamar' : 'colgar')) return [409, { error: estado().motivo ?? 'La voz no está corriendo.', ...estado() }]
      return [200, estado()]
    }
    return [404, { error: 'No existe.' }]
  }

  return { arrancar, apagar, relanzar, estado, atenderControl, mandar, rutaAjustes }
}
