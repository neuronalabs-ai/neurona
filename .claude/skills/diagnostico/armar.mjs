#!/usr/bin/env node
/**
 * Arma el diagnóstico de la Neurona para pedir ayuda en la comunidad (skill «diagnostico»). Sin dependencias.
 * Solo lee y escribe en la Mac del dueño: NO manda nada. El dueño lo abre, lo lee y lo publica él si quiere.
 *
 *   node .claude/skills/diagnostico/armar.mjs [--idioma es|en] [--lineas 40]
 *
 * Qué junta (lista fija): fecha, macOS y chip, versión y rama de la Neurona, cuántos cambios sin guardar (solo el
 * número), cómo terminó la última actualización (estado, versión, fecha), si están las apps de manos y voz, y las
 * últimas líneas de los registros técnicos de la app.
 * Qué NUNCA junta: conversaciones, memoria, retrato, archivos del dueño, correos, agenda, la carpeta de configuración
 * de la app (ahí viven llaves y contraseñas) ni capturas de pantalla.
 *
 * Cómo se muestra: sin el nombre interno del programa ni rutas personales. Las carpetas de la Neurona, de la app y del
 * actualizador salen con un nombre corto ([tu Neurona], [datos de la app], [actualizador]); la carpeta personal, «~»;
 * y el nombre interno, «Neurona» (también dentro de los registros). Lo que dice cada línea no cambia.
 *
 * Después pasa todo por el revisor de llaves: quita cada línea que parezca llave y tapa correos, teléfonos y el
 * nombre de usuario. Luego lo vuelve a revisar entero: si queda UNA sola cosa, no guarda nada (ESTADO=BLOQUEADO).
 *
 * Imprime: ESTADO=LISTO|BLOQUEADO, ARCHIVO, LINEAS_QUITADAS, TIPOS_QUITADOS, REVISOR (lo que encontró la segunda
 * revisión: tiene que ser 0). Deja en ~/.config/neurona/diagnostico-ultimo.json solo fecha, estado y ruta.
 *
 * Rutas por entorno (pruebas): NEURONA_RAIZ, NEURONA_DATOS, NEURONA_SALIDA (carpeta donde se guarda; por defecto
 * ~/Downloads).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, openSync, readSync, closeSync } from 'node:fs'
import { homedir, release } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buscarLlaves, limpiar } from './revisor.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))

export const raiz = (env = process.env) => resolve(env.NEURONA_RAIZ?.trim() || join(AQUI, '..', '..', '..'))

export function datos(env = process.env, home = homedir()) {
  if (env.NEURONA_DATOS?.trim()) return resolve(env.NEURONA_DATOS.trim())
  if (env.ARBRAIN_SERVIDOR_DATOS?.trim()) return resolve(env.ARBRAIN_SERVIDOR_DATOS.trim())
  return [join(home, 'Library', 'Application Support', 'ai.neuronalabs.servidor'),
    join(home, 'Library', 'Application Support', 'ai.arbrain.servidor')].find((d) => existsSync(d)) ?? null
}

/** La carpeta de estado del actualizador (la de fábrica, o la de la marca si ya se renombró). */
export const dirEstado = (home = homedir()) => [join(home, '.neurona'), join(home, '.arbrain')].find((d) => existsSync(join(d, 'actualizacion.json'))) ?? join(home, '.arbrain')

/** Nombres cortos para las carpetas que salen en los registros. */
const CARPETAS = {
  es: { raiz: '[tu Neurona]', datos: '[datos de la app]', estado: '[actualizador]' },
  en: { raiz: '[your Neurona]', datos: '[app data]', estado: '[updater]' },
}

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Cómo se muestra el diagnóstico: sin el nombre interno del programa ni rutas personales. Cambia solo nombres; cada
 * línea sigue diciendo lo mismo. Pura.
 *   rutas: { r, d, estado, home } (las que existan). Gana la más larga (la de datos vive dentro de la carpeta personal).
 */
export function comoSeMuestra(texto, rutas, idioma = 'es') {
  const nombres = CARPETAS[idioma] ?? CARPETAS.es
  const pares = [[rutas.r, nombres.raiz], [rutas.d, nombres.datos], [rutas.estado, nombres.estado], [rutas.home, '~']]
    .filter(([ruta]) => ruta && ruta.length > 1)
    .flatMap(([ruta, nombre]) => {
      // La misma carpeta puede salir como /private/tmp/… o /tmp/… (macOS): las dos formas.
      const formas = [ruta, ruta.replace(/^\/private\//, '/')]
      return [...new Set(formas)].map((f) => [f.replace(/\/+$/, ''), nombre])
    })
    .sort((a, b) => b[0].length - a[0].length)
  let t = String(texto)
  for (const [ruta, nombre] of pares) t = t.replace(new RegExp(`${escapar(ruta)}(?=/|\\b|$)`, 'g'), nombre)
  return t
    .replace(/\/Users\/[^/\s"']+/g, '~')
    .replace(/ARBRAIN/g, 'NEURONA').replace(/Arbrain/g, 'Neurona').replace(/arbrain/gi, 'neurona')
}

const T = {
  es: { titulo: 'Diagnóstico de Neurona', aviso: 'Lo armó tu Neurona en tu Mac. No trae conversaciones, memoria, archivos ni llaves. Léelo antes de mandarlo.', sistema: 'Sistema', neurona: 'Neurona', actualizacion: 'Última actualización', apps: 'Apps', registros: 'Registros (últimas líneas)', nada: '(nada)', noHay: 'no está', si: 'sí', no: 'no', quitadas: 'Líneas quitadas por parecer llaves' },
  en: { titulo: 'Neurona diagnostic', aviso: 'Your Neurona built this on your Mac. It has no conversations, memory, files or keys. Read it before sending it.', sistema: 'System', neurona: 'Neurona', actualizacion: 'Last update', apps: 'Apps', registros: 'Logs (last lines)', nada: '(nothing)', noHay: 'missing', si: 'yes', no: 'no', quitadas: 'Lines removed because they looked like keys' },
}

const corre = (cmd, args, opts = {}) => {
  const s = spawnSync(cmd, args, { encoding: 'utf8', timeout: 10_000, ...opts })
  return s.status === 0 ? s.stdout.trim() : ''
}

/** Las últimas n líneas de un archivo, leyendo solo su final (los registros pueden pesar mucho). */
export function cola(archivo, n) {
  let fd
  try {
    const tam = statSync(archivo).size
    const leer = Math.min(tam, 256 * 1024)
    const buf = Buffer.alloc(leer)
    fd = openSync(archivo, 'r')
    readSync(fd, buf, 0, leer, tam - leer)
    const lineas = buf.toString('utf8').split('\n')
    if (leer < tam) lineas.shift()
    while (lineas.length && lineas.at(-1) === '') lineas.pop()
    return lineas.slice(-n).map((l) => (l.length > 400 ? `${l.slice(0, 400)}…` : l))
  } catch { return null } finally { if (fd !== undefined) closeSync(fd) }
}

/** De errores-pantalla.jsonl solo salen mensaje, ruta, build y el inicio del stack: nada más del objeto. */
export function erroresPantalla(archivo, n) {
  const ls = cola(archivo, n)
  if (!ls) return null
  return ls.map((l) => {
    try {
      const o = JSON.parse(l)
      return JSON.stringify({ fecha: o.fecha ?? o.ts, mensaje: String(o.mensaje ?? o.message ?? '').slice(0, 200), ruta: o.ruta ?? o.path, build: o.build, stack: String(o.stack ?? '').slice(0, 300) })
    } catch { return '(línea ilegible)' }
  })
}

export function juntar({ r, d, home, idioma, n }) {
  const t = T[idioma]
  const b = []
  const sec = (s) => b.push('', `## ${s}`)
  b.push(`# ${t.titulo}`, t.aviso, '', `fecha: ${new Date().toISOString()}`)

  sec(t.sistema)
  b.push(`macOS: ${corre('sw_vers', ['-productVersion']) || `(${release()})`}`)
  b.push(`chip: ${corre('uname', ['-m']) || process.arch}`)
  b.push(`node: ${process.version}`)

  sec(t.neurona)
  const ver = existsSync(join(r, 'VERSION')) ? readFileSync(join(r, 'VERSION'), 'utf8').trim()
    : existsSync(join(r, 'CAPAS.json')) ? JSON.parse(readFileSync(join(r, 'CAPAS.json'), 'utf8')).version : t.noHay
  b.push(`versión: ${ver}`)
  b.push(`rama: ${corre('git', ['-C', r, 'branch', '--show-current']) || t.noHay}`)
  b.push(`commit: ${corre('git', ['-C', r, 'rev-parse', '--short', 'HEAD']) || t.noHay}`)
  const sucios = corre('git', ['-C', r, 'status', '--porcelain'])
  b.push(`cambios sin guardar: ${sucios ? sucios.split('\n').length : 0}`)
  b.push(`etiqueta: ${corre('git', ['-C', r, 'describe', '--tags', '--abbrev=0']) || t.noHay}`)

  sec(t.actualizacion)
  try {
    const a = JSON.parse(readFileSync(join(dirEstado(home), 'actualizacion.json'), 'utf8'))
    b.push(`estado: ${a.estado ?? '-'}`, `versión: ${a.version ?? '-'}`, `app: ${a.app ?? '-'}`, `fecha: ${a.fecha ?? '-'}`)
  } catch { b.push(t.nada) }

  sec(t.apps)
  for (const app of ['Neurona Manos', 'Neurona Voz']) {
    const ruta = join(home, 'Applications', `${app}.app`)
    const v = existsSync(ruta) ? (corre('plutil', ['-extract', 'CFBundleShortVersionString', 'raw', join(ruta, 'Contents', 'Info.plist')]) || t.si) : t.noHay
    b.push(`${app}: ${v}`)
  }

  sec(t.registros)
  // Cada fuente con un nombre corto y neutro (el encabezado no muestra rutas internas de la app).
  const fuentes = []
  if (d) {
    for (const f of ['servidor.log', 'daemon.log', 'web.log']) fuentes.push([`app/${f}`, () => cola(join(d, 'logs', f), n)])
    fuentes.push(['app/escritorio-ipc.log', () => cola(join(d, 'web', 'logs', 'desktop-ipc.log'), 20)])
    fuentes.push(['app/errores-pantalla.jsonl', () => erroresPantalla(join(d, 'web', 'logs', 'errores-pantalla.jsonl'), 5)])
  }
  fuentes.push(['actualizador/arranque.log', () => cola(join(dirEstado(home), 'arranque.log'), 20)])
  for (const [nombre, leer] of fuentes) {
    const ls = leer()
    if (!ls) continue
    b.push('', `### ${nombre}`, ...(ls.length ? ls : [t.nada]))
  }
  if (!d) b.push(`(${t.noHay}: carpeta de datos de la app)`)
  return b.join('\n') + '\n'
}

/** El último candado: el texto que se guarda no puede tener nada que parezca llave. Pura. */
export const veredicto = (texto) => (buscarLlaves(texto).length === 0 ? 'LISTO' : 'BLOQUEADO')

export function main(argv = process.argv.slice(2), env = process.env) {
  const idioma = argv.includes('--idioma') && argv[argv.indexOf('--idioma') + 1] === 'en' ? 'en' : 'es'
  const n = argv.includes('--lineas') ? Math.max(5, Math.min(200, Number(argv[argv.indexOf('--lineas') + 1]) || 40)) : 40
  const home = homedir()
  const r = raiz(env); const d = datos(env, home)
  const crudo = comoSeMuestra(juntar({ r, d, home, idioma, n }), { r, d, estado: dirEstado(home), home }, idioma)
  const { texto, quitadas } = limpiar(crudo)
  const tipos = [...new Set(quitadas.map((q) => q.tipo))]
  const final = quitadas.length ? `${texto}\n## ${T[idioma].quitadas}: ${quitadas.length} (${tipos.join(', ')})\n` : texto
  const revisor = buscarLlaves(final).length
  const estado = veredicto(final)
  const sello = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
  const carpeta = resolve(env.NEURONA_SALIDA?.trim() || join(home, 'Downloads'))
  const archivo = join(carpeta, `diagnostico-neurona-${sello}.txt`)
  if (estado === 'LISTO') {
    mkdirSync(carpeta, { recursive: true })
    writeFileSync(archivo, final, { mode: 0o600 })
  }
  const dirUltimo = join(home, '.config', 'neurona')
  mkdirSync(dirUltimo, { recursive: true })
  writeFileSync(join(dirUltimo, 'diagnostico-ultimo.json'), `${JSON.stringify({ fecha: new Date().toISOString(), estado, revisor, quitadas: quitadas.length, archivo: estado === 'LISTO' ? archivo : null }, null, 1)}\n`)
  console.log([`ESTADO=${estado}`, `ARCHIVO=${estado === 'LISTO' ? archivo : '-'}`, `LINEAS_QUITADAS=${quitadas.length}`,
    `TIPOS_QUITADOS=${tipos.join(',') || '-'}`, `REVISOR=${revisor}`, `LINEAS=${final.split('\n').length}`].join('\n'))
  return estado === 'LISTO' ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main()
