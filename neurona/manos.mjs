/**
 * Neurona Manos en la Mac del cliente (decisión de Fable 2-dic, «manos y ojos locales»).
 *
 * Las manos y los ojos son la app de `arbrain/server/manos-casa`, compilada UNA vez por nosotros
 * (`neurona/empaquetar-manos.mjs`) y bajada ya compilada. Aquí nunca se corre `swift`.
 *
 *   - Lugar fijo: `~/Applications/Neurona Manos.app`. El supervisor se lo dice al cerebro con `MANOS_CASA_APP`
 *     (`arbrain/scripts/servidor.mjs › entornoComun`).
 *   - Confianza: la huella del archivo viaja DENTRO del mensaje de la etiqueta firmada vX.Y.Z, en una línea
 *     `manos <so-arq> <clave> <sha256> <bytes>`, igual que el programa compilado de Daniel (`programa.mjs`).
 *     Se verifica la firma de la etiqueta contra el ancla de la persona, se baja, se compara la huella y solo entonces
 *     se instala. Si algo no cuadra no se instala y el aviso dice qué pasó.
 *   - Permisos una sola vez: la app solo se reemplaza si cambia la huella de la etiqueta, y la huella solo cambia si
 *     cambia el código de las manos (la `clave`). Mismo archivo = misma app = mismo cdhash: macOS conserva
 *     Accesibilidad y Grabación de pantalla.
 *   - Nunca junto a una Arbrain: si la Mac ya tiene una, no instala nada (`hayArbrain`).
 *
 * Sin dependencias. `node neurona/manos.mjs estado|instalar [--version X.Y.Z]` para soporte.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { etiquetaVerificada } from '../arbrain/scripts/servidor/programa.mjs'

export const REPO_NEURONA = 'neuronalabs-ai/neurona'
/** Lo que se ve en pantalla (Ajustes del Sistema, avisos de permisos). */
export const NOMBRE_APP = 'Neurona Manos'
/** Propio: sus permisos nunca se mezclan con los de una ArbrainManos (`ai.arbrain.manos[.cliente]`). */
export const BUNDLE_ID = 'ai.neuronalabs.manos'
export const EJECUTABLE = 'NeuronaManos'
/** Primera entrega: Apple Silicon (Fable 2-dic §4, «sin verificar» Intel). */
export const PLATAFORMAS = ['darwin-arm64']

export const rutaApp = (home = homedir()) => join(home, 'Applications', `${NOMBRE_APP}.app`)
export const dirNeurona = (home = homedir()) => join(home, '.config', 'neurona')
export const anclaPorDefecto = (home = homedir()) => join(dirNeurona(home), 'firmas-permitidas')
export const rutaMarca = (home = homedir()) => join(dirNeurona(home), 'manos.json')
export const nombreArchivo = (clave, plat) => `neurona-manos-${clave}-${plat}.zip`
export const plataforma = (p = process.platform, a = process.arch) => `${p}-${a}`

/** Líneas `manos <plat> <clave> <sha256> <bytes>` del mensaje de una etiqueta. Puro. */
export function huellasManos(texto) {
  const o = {}
  for (const l of String(texto).split(/\r?\n/)) {
    const m = /^manos ([a-z0-9]+-[a-z0-9]+) ([0-9a-f]{12}) ([0-9a-f]{64}) (\d+)$/.exec(l.trim())
    if (m) o[m[1]] = { clave: m[2], sha256: m[3], bytes: Number(m[4]) }
  }
  return o
}

/** La línea que va en el mensaje de la etiqueta. Pura. */
export const lineaManos = ({ plat, clave, sha256, bytes }) => `manos ${plat} ${clave} ${sha256} ${bytes}`

/**
 * ¿Hay una Arbrain en esta Mac? Neurona no se instala junto a otra: comparten nombres internos (carpeta de datos
 * `ai.arbrain.servidor`, puertos) y el arranque de una apagaría a la otra. Devuelve la lista de lo hallado (vacía = no).
 */
export function hayArbrain(home = homedir(), { git = gitEn } = {}) {
  const hallado = []
  const ancla = join(home, '.config', 'arbrain', 'firmas-permitidas')
  if (existsSync(ancla)) hallado.push(ancla)
  for (const app of [join(home, 'Applications', 'ArbrainManos.app'), join(home, 'Applications', 'Arbrain.app'), '/Applications/Arbrain.app']) {
    if (existsSync(app)) hallado.push(app)
  }
  // Una copia del repo de Daniel: cualquier remoto que apunte a arbrain-ai/arbrain.
  const proceso = join(home, 'Library', 'Application Support', 'ai.arbrain.servidor', 'daemon', 'config', 'servidor.json')
  const repos = new Set([join(home, 'Arbrain')])
  try { const r = JSON.parse(readFileSync(proceso, 'utf8')).repo; if (r) repos.add(r) } catch { /* sin servidor */ }
  for (const repo of repos) {
    if (!existsSync(join(repo, '.git'))) continue
    const remotos = git(repo, ['remote', '-v']).stdout ?? ''
    if (/arbrain-ai\/arbrain(\.git)?\b/i.test(remotos)) hallado.push(repo)
  }
  return hallado
}

function gitEn(repo, args) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf8' })
}

export function sha256Archivo(ruta) {
  return new Promise((ok, mal) => {
    const h = createHash('sha256')
    createReadStream(ruta).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', mal)
  })
}

/** `codesign --verify --strict` y el cdhash de la app (null si no verifica). */
export function firmaDe(app) {
  const v = spawnSync('codesign', ['--verify', '--strict', app], { encoding: 'utf8' })
  if (v.status !== 0) return { ok: false, motivo: (v.stderr || '').trim().split('\n').pop() || 'codesign no verifica' }
  const d = spawnSync('codesign', ['-dvvv', app], { encoding: 'utf8' })
  const cdhash = /CDHash=([0-9a-f]+)/.exec(d.stderr || '')?.[1] ?? ''
  const id = /Identifier=(\S+)/.exec(d.stderr || '')?.[1] ?? ''
  return { ok: !!cdhash, cdhash, id, motivo: cdhash ? '' : 'sin cdhash' }
}

function leerPlist(app, llave) {
  const r = spawnSync('/usr/libexec/PlistBuddy', ['-c', `Print :${llave}`, join(app, 'Contents', 'Info.plist')], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : ''
}

/** Revisa una app recién sacada del archivo: firma estricta, identidad y edición cliente. Devuelve el motivo o ''. */
export function revisarApp(app) {
  if (!existsSync(join(app, 'Contents', 'MacOS', EJECUTABLE))) return `no trae Contents/MacOS/${EJECUTABLE}`
  const f = firmaDe(app)
  if (!f.ok) return `la firma no verifica (${f.motivo})`
  if (leerPlist(app, 'CFBundleIdentifier') !== BUNDLE_ID) return 'la identidad de la app no es la de Neurona Manos'
  // Sin esta llave la app abriría el socket sin contraseña y aceptaría el ratón real (Edicion.swift).
  if (leerPlist(app, 'ArbrainEdicion') !== 'cliente') return 'la app no viene en edición cliente'
  return ''
}

/** Descarga con http/https: sigue redirecciones (GitHub manda los adjuntos a su CDN) y corta si llega de más. */
export async function descargar(url, destino, bytesEsperados, saltos = 0) {
  const { get } = await import(url.startsWith('https:') ? 'node:https' : 'node:http')
  const res = await new Promise((ok, mal) => {
    // agent: false = conexión nueva. El supervisor acaba de bajar el programa del mismo sitio; reusar ese socket
    // ociosa daba «socket hang up» si el servidor ya lo había cerrado (prueba A7, 2-dic).
    const req = get(url, { headers: { 'User-Agent': 'neurona' }, timeout: 60_000, agent: false }, ok)
    req.on('timeout', () => req.destroy(new Error('la descarga no respondió en 60 s')))
    req.on('error', mal)
  })
  if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && saltos < 5) {
    res.resume()
    return descargar(new URL(res.headers.location, url).toString(), destino, bytesEsperados, saltos + 1)
  }
  if (res.statusCode !== 200) { res.resume(); throw new Error(`la descarga respondió ${res.statusCode}`) }
  const { pipeline } = await import('node:stream/promises')
  const { Transform } = await import('node:stream')
  let llevo = 0
  const contar = new Transform({
    transform(parte, _c, listo) {
      llevo += parte.length
      if (llevo > bytesEsperados) return listo(new Error('llegó más de lo que dice la etiqueta firmada'))
      listo(null, parte)
    },
  })
  await pipeline(res, contar, createWriteStream(destino))
}

function leerMarca(home) {
  try { return JSON.parse(readFileSync(rutaMarca(home), 'utf8')) } catch { return null }
}

/**
 * Deja `~/Applications/Neurona Manos.app` igual a la de la etiqueta firmada `v<version>`. Nunca lanza.
 * Devuelve `{ estado, motivo?, app }` con estado: `al-dia` (no tocó nada), `instalada`, `no` (no instaló; `motivo`
 * dice por qué, en palabras para la persona).
 */
export async function asegurarManos({
  repo, version, home = homedir(), ancla = anclaPorDefecto(home), avisar = () => {},
  base = process.env.NEURONA_MANOS_BASE?.trim() || '', plat = plataforma(), git = gitEn, idioma = 'es',
} = {}) {
  const app = rutaApp(home)
  // 26.12.17: lo que se ve en la pantalla de carga, en su idioma (`idioma` = el de la persona, 'es' o 'en').
  const t = (es, en) => (idioma === 'en' ? en : es)
  const no = (motivo) => { avisar(`Neurona Manos: ${motivo}`); return { estado: 'no', motivo, app } }
  try {
    if (!PLATAFORMAS.includes(plat)) return no(`por ahora solo hay manos para Mac con Apple Silicon (este equipo es ${plat}).`)
    const arbrain = hayArbrain(home, { git })
    // 26.12.17: sin el nombre de otro producto en lo que ve la persona (las rutas sí, para que sepa cuál es).
    if (arbrain.length) return no(t(`no instalo Neurona donde ya hay otra app de cerebro artificial (${arbrain.join(', ')}). Las dos no conviven en la misma cuenta de la Mac.`, `I won't install Neurona where there's already another artificial-brain app (${arbrain.join(', ')}). The two can't share the same Mac account.`))
    if (!/^\d+\.\d+\.\d+$/.test(String(version))) return no('no sé qué versión de Neurona es esta copia (falta el archivo VERSION).')
    const etiqueta = `v${version}`
    if (!existsSync(ancla)) return no(`falta el sello de confianza de Neurona (${ancla}); sin él no compruebo la versión firmada.`)
    const firmada = etiquetaVerificada(repo, etiqueta, ancla)
    if (!firmada.mensaje) return no(`no pude comprobar la versión firmada: ${firmada.motivo}.`)
    const huella = huellasManos(firmada.mensaje)[plat]
    if (!huella) return no(`${etiqueta} no trae manos para ${plat}.`)

    // Ya está la de esta huella y nadie la tocó: no se reemplaza (así macOS no vuelve a pedir los permisos).
    const marca = leerMarca(home)
    if (marca?.sha256 === huella.sha256 && existsSync(app)) {
      const f = firmaDe(app)
      if (f.ok && f.cdhash === marca.cdhash) return { estado: 'al-dia', app, clave: huella.clave }
      avisar(t(`Neurona Manos: la app instalada no es la que bajé (${f.ok ? 'cambió su cdhash' : f.motivo}); la vuelvo a poner.`, `Neurona Manos: the installed app isn't the one I downloaded; putting it back.`))
    }

    const carpeta = dirname(app)
    mkdirSync(carpeta, { recursive: true })
    const parcial = join(carpeta, `.neurona-manos-${process.pid}.zip`)
    const tmp = join(carpeta, `.neurona-manos-${process.pid}`)
    const origen = (base || `https://github.com/${REPO_NEURONA}/releases/download/${etiqueta}`).replace(/\/+$/, '')
    const tam = huella.bytes < 1e6 ? `${Math.round(huella.bytes / 1e3)} KB` : `${Math.round(huella.bytes / 1e6)} MB`
    avisar(t(`Neurona Manos: bajando la app ya compilada (${tam})…`, `Neurona Manos: downloading the ready-made app (${tam})…`))
    try {
      try { await descargar(`${origen}/${nombreArchivo(huella.clave, plat)}`, parcial, huella.bytes) } catch (e) { return no(`no pude bajarla (${e?.message ?? e}).`) }
      const sha = await sha256Archivo(parcial)
      const bytes = statSync(parcial).size
      if (sha !== huella.sha256 || bytes !== huella.bytes) {
        return no(`lo que bajó no coincide con la huella firmada de ${etiqueta} (esperaba ${huella.sha256.slice(0, 12)}…, ${huella.bytes} bytes; llegó ${sha.slice(0, 12)}…, ${bytes} bytes). No la instalé: puede estar alterada o incompleta. Tu Mac quedó como estaba.`)
      }
      rmSync(tmp, { recursive: true, force: true })
      mkdirSync(tmp, { recursive: true })
      const x = spawnSync('ditto', ['-x', '-k', parcial, tmp], { encoding: 'utf8' })
      if (x.status !== 0) return no(`no pude abrir el archivo (${(x.stderr || '').trim().slice(0, 200)}).`)
      const dentro = readdirSync(tmp).filter((n) => !n.startsWith('.'))
      if (dentro.length !== 1 || dentro[0] !== `${NOMBRE_APP}.app`) return no(`el archivo no trae solo «${NOMBRE_APP}.app» (trae: ${dentro.join(', ') || 'nada'}).`)
      const nueva = join(tmp, dentro[0])
      const motivo = revisarApp(nueva)
      if (motivo) return no(`no la instalé: ${motivo}.`)
      const { cdhash } = firmaDe(nueva)
      // Reemplazo en dos renombres en la misma carpeta: nunca queda una app a medias en el lugar fijo.
      const vieja = `${tmp}-vieja`
      if (existsSync(app)) renameSync(app, vieja)
      renameSync(nueva, app)
      rmSync(vieja, { recursive: true, force: true })
      mkdirSync(dirNeurona(home), { recursive: true, mode: 0o700 })
      writeFileSync(rutaMarca(home), JSON.stringify({ clave: huella.clave, sha256: huella.sha256, bytes: huella.bytes, cdhash, etiqueta, instalada: new Date().toISOString() }, null, 1) + '\n')
      avisar(t(`Neurona Manos lista en ${app} (huella ${huella.sha256.slice(0, 12)}…, firmada en ${etiqueta}).`, `Neurona Manos ready in ${app} (fingerprint ${huella.sha256.slice(0, 12)}…, signed in ${etiqueta}).`))
      return { estado: 'instalada', app, clave: huella.clave }
    } finally {
      rmSync(parcial, { force: true })
      rmSync(tmp, { recursive: true, force: true })
    }
  } catch (e) {
    return no(`algo falló al preparar las manos (${e?.message ?? e}).`)
  }
}

// ── Para soporte: `node neurona/manos.mjs estado` · `node neurona/manos.mjs instalar [--version X.Y.Z]`
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const orden = process.argv[2] || 'estado'
  const i = process.argv.indexOf('--version')
  const version = i > 0 ? process.argv[i + 1] : (() => { try { return readFileSync(join(repo, 'VERSION'), 'utf8').trim() } catch { return '' } })()
  if (orden === 'estado') {
    const app = rutaApp()
    const f = existsSync(app) ? firmaDe(app) : null
    console.log(JSON.stringify({ app, existe: !!f, firma: f, marca: leerMarca(), arbrain: hayArbrain() }, null, 1))
  } else if (orden === 'instalar') {
    const r = await asegurarManos({ repo, version, avisar: (m) => console.log(m) })
    process.exit(r.estado === 'no' ? 1 : 0)
  } else {
    console.error('uso: node neurona/manos.mjs estado | instalar [--version X.Y.Z]')
    process.exit(64)
  }
}
