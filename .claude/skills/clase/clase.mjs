#!/usr/bin/env node
/**
 * Las clases de la comunidad, dentro de la Neurona (skill «clase»). Sin dependencias; solo lee y escribe en la copia
 * del dueño y nunca manda nada fuera de su Mac.
 *
 *   node .claude/skills/clase/clase.mjs ver        [--idioma es|en]   qué clases terminó, cuáles faltan y la siguiente
 *   node .claude/skills/clase/clase.mjs ficha N    [--idioma es|en]   qué abre, qué se comprueba y el enlace de la lección
 *   node .claude/skills/clase/clase.mjs comprobar N [--idioma es|en]  corre lo que se comprueba solo y lista lo demás
 *   node .claude/skills/clase/clase.mjs marcar N   [--idioma es|en]   la anota como terminada (solo si ya pasó todo)
 *   node .claude/skills/clase/clase.mjs desmarcar N
 *   node .claude/skills/clase/clase.mjs enlace N   [--idioma es|en]   el enlace de la lección N (o del curso)
 *
 * Imprime líneas CLAVE=valor. El avance vive en <neurona>/.claude/memory/clases.json (capa del dueño: viaja con sus
 * respaldos, ninguna actualización lo pisa).
 *
 * Rutas (todas se pueden fijar por entorno, para las pruebas):
 *   NEURONA_RAIZ   la copia del dueño. Por defecto, tres carpetas arriba de esta skill (<raiz>/.claude/skills/clase).
 *   NEURONA_DATOS  la carpeta de datos de la app. Por defecto la primera que exista de CANDIDATOS_DATOS.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))

export const raiz = (env = process.env) => resolve(env.NEURONA_RAIZ?.trim() || join(AQUI, '..', '..', '..'))

/** Las carpetas de datos posibles, de la más nueva a la de fábrica. La primera que exista gana. */
export const CANDIDATOS_DATOS = (home = homedir()) => [
  join(home, 'Library', 'Application Support', 'ai.neuronalabs.servidor'),
  join(home, 'Library', 'Application Support', 'ai.arbrain.servidor'),
]

export function datos(env = process.env, home = homedir()) {
  if (env.NEURONA_DATOS?.trim()) return resolve(env.NEURONA_DATOS.trim())
  if (env.ARBRAIN_SERVIDOR_DATOS?.trim()) return resolve(env.ARBRAIN_SERVIDOR_DATOS.trim())
  return CANDIDATOS_DATOS(home).find((d) => existsSync(d)) ?? null
}

export function leerTabla(archivo = join(AQUI, 'clases.json')) {
  const t = JSON.parse(readFileSync(archivo, 'utf8'))
  const ns = t.clases.map((c) => c.n)
  if (ns.some((n, i) => n !== i + 1)) throw new Error('clases.json: las clases deben ir 1, 2, 3… sin huecos')
  return t
}

export const idiomaDe = (x) => (x === 'en' ? 'en' : 'es')

/**
 * La frase de «Siguiente» ya armada, con el enlace entero: Nuri la copia tal cual, sin acortar ni rehacer el enlace
 * (en inglés llegó a cortarlo y quitarle el «?lesson=…»).
 */
export function fraseSiguiente(tabla, s, idioma) {
  if (!s) return idioma === 'en' ? "That's all of them: there are no more classes for you right now." : 'Ya están todas: por ahora no te falta ninguna clase.'
  const { enlace, tipo } = enlaceDe(tabla, s.n, idioma)
  const titulo = s.titulo[idioma]
  if (idioma === 'en') {
    if (tipo === 'leccion') return `Next is class ${s.n}: ${titulo}. Here's its lesson: ${enlace}`
    if (tipo === 'leccion-es') return `Next is class ${s.n}: ${titulo}. The English lesson is coming soon; for now it's in Spanish: ${enlace}`
    return `Next is class ${s.n}: ${titulo}. Its lesson isn't published yet; you'll see it in the course as soon as it is: ${enlace}`
  }
  if (tipo === 'leccion') return `La siguiente es la clase ${s.n}: ${titulo}. Aquí está su lección: ${enlace}`
  return `La siguiente es la clase ${s.n}: ${titulo}. Su lección todavía no está publicada; la verás en el curso en cuanto salga: ${enlace}`
}

/** El enlace que se le da al dueño: la lección si ya está publicada en su idioma; si no, el curso. */
export function enlaceDe(tabla, n, idioma) {
  const c = tabla.clases[n - 1]
  const com = tabla.comunidad
  if (c.publicada?.[idioma] && com[`leccion_${idioma}`]) return { enlace: com[`leccion_${idioma}`].replace('{10+n}', String(10 + n)), tipo: 'leccion' }
  if (c.publicada?.es && com.leccion_es) return { enlace: com.leccion_es.replace('{10+n}', String(10 + n)), tipo: 'leccion-es' }
  if (com[`curso_${idioma}`]) return { enlace: com[`curso_${idioma}`], tipo: 'curso' }
  return { enlace: com.curso_es, tipo: 'curso-es' }
}

// ── Avance ──

export const rutaAvance = (r) => join(r, '.claude', 'memory', 'clases.json')

export function leerAvance(r) {
  try {
    const a = JSON.parse(readFileSync(rutaAvance(r), 'utf8'))
    return { version: 1, hechas: a && typeof a.hechas === 'object' && a.hechas ? a.hechas : {} }
  } catch { return { version: 1, hechas: {} } }
}

export function guardarAvance(r, avance) {
  const destino = rutaAvance(r)
  mkdirSync(dirname(destino), { recursive: true })
  const tmp = `${destino}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(avance, null, 1)}\n`)
  renameSync(tmp, destino)
}

/**
 * El avance que cuenta para elegir la siguiente: lo marcado y, además, cada clase con `hecha_si` cuya comprobación
 * automática ya pasa (la 1: si Nuri corre en una copia instalada, instalar ya pasó aunque nadie la marcó). No se
 * guarda: el archivo de avance solo tiene lo que se marcó.
 */
export function avanceReal(tabla, avance, comprobar) {
  const hechas = { ...avance.hechas }
  for (const c of tabla.clases) {
    if (!c.hecha_si || hechas[String(c.n)]) continue
    if (comprobar(c.hecha_si).estado === 'ok') hechas[String(c.n)] = 'comprobada'
  }
  return { ...avance, hechas }
}

/** Se puede tomar: lista o beta (26.12.11: beta = se guía entera, avisando que es beta). Solo «pronto» no. */
export const tomable = (c) => c.estado === 'lista' || c.estado === 'beta'

/** La siguiente: la primera no opcional sin terminar y tomable; si no hay, la primera opcional tomable sin terminar. */
export function siguiente(tabla, avance) {
  // «sugerir: false» (desinstalar) nunca se ofrece como la siguiente.
  const falta = (c) => !avance.hechas[String(c.n)] && c.sugerir !== false
  return tabla.clases.find((c) => falta(c) && !c.opcional && tomable(c))
    ?? tabla.clases.find((c) => falta(c) && c.opcional && tomable(c))
    ?? null
}

// ── Comprobaciones automáticas ──
// Cada una devuelve { estado: 'ok' | 'falta' | 'no_se_pudo', detalle }. Nunca leen llaves ni la carpeta de
// configuración de la app (ahí viven llaves y contraseñas): de esa carpeta solo se mira si un archivo existe.

const LINEA_GUIA = /^\s*(#|>|_\(|_Pendiente|<!--|$)/

/**
 * Las líneas del retrato escritas por alguien. Fuera: comentarios, encabezados, citas de guía (>) y las cursivas de
 * guía de la plantilla («_(…)_» y «_Pendiente…_», que ocupan varias líneas: por eso se quitan antes de partir).
 */
export function lineasPropias(texto) {
  return String(texto)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/_\([\s\S]*?\)_/g, '')
    .replace(/_Pendiente\.[\s\S]*?_(?=\s|$)/g, '')
    .split(/\r?\n/)
    .filter((l) => !LINEA_GUIA.test(l))
}

/** La guía de la semilla («> Para Nuri…», la marca de la primera línea y la cursiva «_Pendiente…_»): se quita al aprobarlo. */
export const GUIA_SEMILLA = /^<!-- arbrain:retrato |^>\s*Para (Nuri|Levy)\b|^_(Pendiente|Borrador del)\b/m

export function comprobarRetrato(r) {
  const f = join(r, '.claude', 'memory', 'RETRATO.md')
  if (!existsSync(f)) return { estado: 'falta', detalle: 'no hay retrato' }
  const texto = readFileSync(f, 'utf8')
  const propias = lineasPropias(texto).length
  // 26.12.16 (ronda de lecciones 1): el retrato aprobado conservaba la guía de la semilla, con su ruta de `arbrain/`.
  if (propias >= 3 && GUIA_SEMILLA.test(texto)) return { estado: 'falta', detalle: `${propias} líneas suyas, pero falta quitar la guía de la semilla (la marca de arriba, «_Pendiente…_» y el bloque «> Para Nuri»)` }
  if (propias >= 3) return { estado: 'ok', detalle: `${propias} líneas suyas` }
  return { estado: 'falta', detalle: `el retrato sigue casi vacío (${propias} líneas suyas)` }
}

export function comprobarTour(d) {
  if (!d) return { estado: 'no_se_pudo', detalle: 'no encontré la carpeta de datos de la app' }
  const f = join(d, 'web', 'primer-arranque.json')
  let e
  try { e = JSON.parse(readFileSync(f, 'utf8')) } catch { return { estado: 'no_se_pudo', detalle: 'no pude leer el estado de la bienvenida' } }
  const t = e?.tour
  if (t === undefined && e?.completado) return { estado: 'ok', detalle: 'ya usaba la app antes del recorrido' }
  if (t && Array.isArray(t.vistos) && t.vistos.length > 0 && !t.curso) return { estado: 'ok', detalle: `recorrido terminado (${t.vistos.length} capítulos)` }
  if (t?.curso) return { estado: 'falta', detalle: `recorrido a medias (${t.curso.hechos?.length ?? 0} de ${(t.curso.hechos?.length ?? 0) + (t.curso.pendientes?.length ?? 0)})` }
  return { estado: 'falta', detalle: 'el recorrido no ha empezado' }
}

export function comprobarNeuronaInstalada(r) {
  const version = ['VERSION'].map((f) => join(r, f)).find(existsSync)
  if (!version && !existsSync(join(r, 'CAPAS.json'))) return { estado: 'falta', detalle: 'no encuentro la copia de la Neurona' }
  const g = spawnSync('git', ['-C', r, 'branch', '--show-current'], { encoding: 'utf8' })
  const rama = g.status === 0 ? g.stdout.trim() : ''
  const v = version ? readFileSync(version, 'utf8').trim() : JSON.parse(readFileSync(join(r, 'CAPAS.json'), 'utf8')).version
  return { estado: 'ok', detalle: `versión ${v}${rama ? `, rama ${rama}` : ''}` }
}

export function comprobarManosApp(home = homedir()) {
  const app = join(home, 'Applications', 'Neurona Manos.app')
  return existsSync(app) ? { estado: 'ok', detalle: 'la app de manos está instalada' } : { estado: 'falta', detalle: 'no está la app «Neurona Manos»' }
}

/**
 * Clase 6 (hallazgo 13, 3-dic): Nuri ya no le pregunta a la persona si tenía manos encendidas antes de actualizar. Lo
 * sabe sola: la marca de la app de manos (`~/.config/neurona/manos.json`, la escribe `neurona/manos.mjs`) dice con qué
 * versión se puso la app. Si es de una versión anterior, la actualización no la tocó: mismo archivo, misma firma, y macOS
 * conserva Accesibilidad y Grabación de pantalla. Si es de esta versión, la app cambió: al encender manos y ojos, macOS
 * vuelve a pedir los dos permisos. Informativa: solo falta si la app que hay no es la que se instaló.
 */
export function comprobarManosTrasActualizar(r, home = homedir(), firma = cdhashDe) {
  const app = join(home, 'Applications', 'Neurona Manos.app')
  let marca = null
  try { marca = JSON.parse(readFileSync(join(home, '.config', 'neurona', 'manos.json'), 'utf8')) } catch { /* sin marca */ }
  if (!existsSync(app)) return { estado: 'ok', detalle: 'no hay app de manos en esta computadora: la actualización no tenía permisos que conservar' }
  if (!marca?.etiqueta) return { estado: 'no_se_pudo', detalle: 'no encontré la marca de la app de manos' }
  if (marca.cdhash) {
    const real = firma(app)
    if (real && real !== marca.cdhash) return { estado: 'falta', detalle: 'la app de manos no es la que se instaló: repite la actualización para ponerla bien' }
  }
  let version = ''
  try { version = readFileSync(join(r, 'VERSION'), 'utf8').trim() } catch { /* sin versión */ }
  if (version && marca.etiqueta !== `v${version}`) return { estado: 'ok', detalle: `la app de manos no cambió (es la de la ${marca.etiqueta}): macOS conserva sus permisos y no hay que abrir Ajustes del Sistema` }
  return { estado: 'ok', detalle: `la app de manos es nueva en la ${marca.etiqueta}: al encender manos y ojos, macOS pedirá otra vez Accesibilidad y Grabación de pantalla (es normal)` }
}

/** cdhash de una app firmada, o null si no se puede leer (no es Mac, sin codesign). */
export function cdhashDe(app) {
  const s = spawnSync('codesign', ['-dvvv', app], { encoding: 'utf8', timeout: 20_000 })
  return /^CDHash=([0-9a-f]+)$/m.exec(`${s.stdout ?? ''}${s.stderr ?? ''}`)?.[1] ?? null
}

export function comprobarTopeRutinas(d) {
  if (!d) return { estado: 'no_se_pudo', detalle: 'no encontré la carpeta de datos de la app' }
  try {
    statSync(join(d, 'daemon', 'config', 'nube-llave.json'))
    return { estado: 'ok', detalle: 'existe la marca de tope' }
  } catch (e) {
    if (e?.code === 'ENOENT') return { estado: 'falta', detalle: 'no existe la marca de tope' }
    return { estado: 'no_se_pudo', detalle: 'no tengo permiso de mirar esa carpeta (es normal): pregúntale si ve el tope en Ajustes' }
  }
}

export function comprobarRespaldo(r, env = process.env) {
  const script = join(AQUI, '..', 'respaldo-github', 'respaldo.mjs')
  if (!existsSync(script)) return { estado: 'no_se_pudo', detalle: 'falta la skill respaldo-github' }
  const s = spawnSync(process.execPath, [script, 'verificar'], { encoding: 'utf8', env: { ...env, NEURONA_RAIZ: r }, timeout: 120_000 })
  const est = /^ESTADO=(\S+)/m.exec(s.stdout ?? '')?.[1]
  if (est === 'OK') return { estado: 'ok', detalle: 'respaldo privado de hoy, sin llaves, y un archivo recuperado' }
  const motivo = /^MOTIVO=(.*)$/m.exec(s.stdout ?? '')?.[1] ?? 'sin motivo'
  return { estado: 'falta', detalle: `respaldo: ${est ?? 'sin respuesta'} (${motivo})` }
}

export function comprobarDiagnostico(home = homedir(), ahora = Date.now()) {
  const f = join(home, '.config', 'neurona', 'diagnostico-ultimo.json')
  let u
  try { u = JSON.parse(readFileSync(f, 'utf8')) } catch { return { estado: 'falta', detalle: 'todavía no se arma ningún diagnóstico' } }
  if (u.estado !== 'LISTO' || u.revisor !== 0) return { estado: 'falta', detalle: `el último diagnóstico quedó ${u.estado}` }
  if (ahora - Date.parse(u.fecha) > 24 * 3600 * 1000) return { estado: 'falta', detalle: 'el último diagnóstico tiene más de un día' }
  if (!existsSync(u.archivo)) return { estado: 'falta', detalle: 'el archivo del diagnóstico ya no está' }
  return { estado: 'ok', detalle: 'diagnóstico de hoy armado, revisor de llaves en cero' }
}

export function comprobarAuto(id, { r, d, home = homedir(), env = process.env }) {
  switch (id) {
    case 'retrato': return comprobarRetrato(r)
    case 'tour': return comprobarTour(d)
    case 'neurona-instalada': return comprobarNeuronaInstalada(r)
    case 'manos-app': return comprobarManosApp(home)
    case 'manos-tras-actualizar': return comprobarManosTrasActualizar(r, home)
    case 'tope-rutinas': return comprobarTopeRutinas(d)
    case 'respaldo': return comprobarRespaldo(r, env)
    case 'diagnostico': return comprobarDiagnostico(home)
    default: return { estado: 'no_se_pudo', detalle: `comprobación desconocida: ${id}` }
  }
}

// ── Línea de órdenes ──

function args(argv) {
  const pos = []; let idioma = 'es'
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--idioma') idioma = idiomaDe(argv[++i])
    else pos.push(argv[i])
  }
  return { orden: pos[0], n: pos[1] ? Number(pos[1]) : null, idioma }
}

function claseO(tabla, n) {
  if (!Number.isInteger(n) || n < 1 || n > tabla.clases.length) {
    console.log(`ESTADO=NO_EXISTE\nMOTIVO=Hay clases de la 1 a la ${tabla.clases.length}`)
    process.exit(2)
  }
  return tabla.clases[n - 1]
}

export function main(argv = process.argv.slice(2), env = process.env) {
  const { orden, n, idioma } = args(argv)
  const tabla = leerTabla()
  const r = raiz(env)
  const real = (av) => avanceReal(tabla, av, (id) => comprobarAuto(id, { r, d: datos(env), env }))
  const out = []
  const p = (k, v) => out.push(`${k}=${v}`)

  if (orden === 'ver') {
    const av = real(leerAvance(r))
    const hechas = tabla.clases.filter((c) => av.hechas[String(c.n)])
    const faltan = tabla.clases.filter((c) => !av.hechas[String(c.n)])
    p('HECHAS', hechas.map((c) => c.n).join(',') || '-')
    p('FALTAN', faltan.filter((c) => !c.opcional).map((c) => c.n).join(',') || '-')
    p('OPCIONALES_PENDIENTES', faltan.filter((c) => c.opcional).map((c) => c.n).join(',') || '-')
    const s = siguiente(tabla, av)
    p('SIGUIENTE', s ? s.n : '-')
    p('FRASE_SIGUIENTE', fraseSiguiente(tabla, s, idioma))
    for (const c of tabla.clases) p(`CLASE_${c.n}`, `${av.hechas[String(c.n)] ? 'hecha' : 'falta'}|${c.estado}|${c.opcional ? 'opcional' : 'base'}|${c.titulo[idioma]}`)
  } else if (orden === 'ficha') {
    const c = claseO(tabla, n)
    const av = leerAvance(r)
    // La siguiente de verdad, como si esta ya estuviera terminada: nunca una «pronto», desinstalar ni una ya hecha.
    const sig = siguiente(tabla, real({ ...av, hechas: { ...av.hechas, [String(n)]: 'esta' } }))
    p('CLASE', c.n); p('TITULO', c.titulo[idioma]); p('ESTADO', c.estado); p('OPCIONAL', c.opcional ? 'si' : 'no')
    p('HECHA', av.hechas[String(n)] ?? 'no')
    p('ABRE', c.abre.join(' · '))
    if (c.nota) p('NOTA', c.nota[idioma])
    ;(c.pasos?.[idioma] ?? []).forEach((x, i) => p(`PASO_${i + 1}`, x))
    c.comprobaciones.forEach((k, i) => p(`COMPROBAR_${i + 1}`, `${k.tipo}|${k[idioma] ?? k.id}`))
    const e = enlaceDe(tabla, n, idioma); p('ENLACE', e.enlace); p('ENLACE_TIPO', e.tipo)
    if (sig) { const es = enlaceDe(tabla, sig.n, idioma); p('SIGUIENTE', `${sig.n}|${sig.titulo[idioma]}|${sig.estado}`); p('SIGUIENTE_ENLACE', es.enlace) } else p('SIGUIENTE', '-')
    p('FRASE_SIGUIENTE', fraseSiguiente(tabla, sig, idioma))
  } else if (orden === 'comprobar') {
    const c = claseO(tabla, n)
    const d = datos(env)
    let falta = 0; let incierto = 0; let humanas = 0
    c.comprobaciones.forEach((k, i) => {
      if (k.tipo === 'auto') {
        const res = comprobarAuto(k.id, { r, d, env })
        // 26.12.16 (ronda de lecciones 1): lo que solo se hace en la app (el recorrido) no frena la clase si falta: queda
        // «pendiente en vivo» y la clase se puede anotar con lo demás.
        if (k.en_vivo && res.estado !== 'ok') { p(`EN_VIVO_${i + 1}`, `${k.id}|${res.detalle}`); return }
        if (res.estado === 'falta') falta++
        if (res.estado === 'no_se_pudo') incierto++
        p(`AUTO_${i + 1}`, `${k.id}|${res.estado}|${res.detalle}`)
      } else { humanas++; p(`CONTIGO_${i + 1}`, `${k.tipo}|${k[idioma] ?? k.id}`) }
    })
    p('ESTADO', falta ? 'FALTA' : (humanas || incierto) ? 'CONTIGO' : 'OK')
  } else if (orden === 'marcar' || orden === 'desmarcar') {
    const c = claseO(tabla, n)
    const av = leerAvance(r)
    if (orden === 'marcar') av.hechas[String(c.n)] = new Date().toISOString()
    else delete av.hechas[String(c.n)]
    guardarAvance(r, av)
    p('ESTADO', 'OK'); p('CLASE', c.n); p('HECHA', orden === 'marcar' ? 'si' : 'no')
    const s = siguiente(tabla, real(av))
    if (s) { p('SIGUIENTE', `${s.n}|${s.titulo[idioma]}`); p('SIGUIENTE_ENLACE', enlaceDe(tabla, s.n, idioma).enlace) } else p('SIGUIENTE', '-')
    if (orden === 'marcar') p('FRASE_SIGUIENTE', fraseSiguiente(tabla, s, idioma))
  } else if (orden === 'enlace') {
    const c = claseO(tabla, n)
    const e = enlaceDe(tabla, n, idioma); p('CLASE', c.n); p('TITULO', c.titulo[idioma]); p('ENLACE', e.enlace); p('ENLACE_TIPO', e.tipo)
  } else {
    out.push('Uso: clase.mjs ver | ficha N | comprobar N | marcar N | desmarcar N | enlace N  [--idioma es|en]')
    console.log(out.join('\n'))
    return 2
  }
  console.log(out.join('\n'))
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main()
