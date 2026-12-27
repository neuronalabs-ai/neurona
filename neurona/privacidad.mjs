#!/usr/bin/env node
/**
 * Candado de privacidad de los compilados (2 dic 2026): abre cada adjunto de una versión (.tar.gz, .zip) y frena si
 * encuentra rutas o datos de quien la armó. Lo usan `compilados.mjs › revisarSalida`, `empaquetar-manos.mjs`,
 * `empaquetar-voz.mjs` y `prueba-compilados.sh`.
 *
 * Qué frena (en el contenido de cada archivo y en su nombre):
 *   - `/Users/<nombre>` salvo los nombres de USUARIOS_DE_TERCEROS (rutas de ejemplo o de la CI de dependencias ajenas);
 *   - el usuario de esta Mac, su carpeta personal, su carpeta temporal (`/var/folders/<xx>/<id>`), el nombre del equipo
 *     y el nombre y correo de git de quien arma;
 *   - los renglones del archivo PRIVADO de datos personales: NEURONA_DATOS_PERSONALES o
 *     ~/.config/neurona/datos-personales.txt (uno por renglón, `#` = comentario). Vive FUERA del repo: el repo es
 *     público y la lista misma sería una filtración.
 * Busca texto UTF-8/ASCII sin distinguir mayúsculas en lo ASCII (las letras con acento cuentan tal cual), como quedan
 * las rutas en binarios de Rust y Swift y en el JS.
 *
 *   node neurona/privacidad.mjs <adjunto|carpeta>...    imprime los hallazgos; sale con 1 si hay alguno
 */
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync } from 'node:fs'
import { homedir, hostname, tmpdir, userInfo } from 'node:os'
import { basename, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Nombres tras `/Users/` que traen dependencias de terceros (visto 2-dic en programa, voz y la ventana): ejemplos en
 * documentación (foo, me, maciej, mjr, nrajlich, stephen), la CI de GitHub (runner) y la de Node.js (admin).
 * 26.12.22: `you.SOFTWARE` sale en el binario oficial de Claude Code (SDK 0.3.354): es la ruta de ejemplo de su ayuda
 * para WSL, que termina en «you», pegada al texto siguiente del binario («SOFTWARE\Microsoft…»).
 * Si una dependencia nueva trae otro, el candado frena y se decide a mano si se suma aquí.
 */
export const USUARIOS_DE_TERCEROS = ['Shared', 'admin', 'foo', 'maciej', 'me', 'mjr', 'nrajlich', 'runner', 'stephen', 'user', 'username', 'you.SOFTWARE']

const RUTA_USERS = /\/Users\/([A-Za-z0-9][A-Za-z0-9._-]*)/g
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const leer = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }

/** Archivo privado de datos personales (fuera del repo). */
export const archivoPrivado = () => process.env.NEURONA_DATOS_PERSONALES?.trim() || join(homedir(), '.config', 'neurona', 'datos-personales.txt')

/** Lo que identifica a quien arma, en esta máquina. Devuelve [{ que, texto }] (el texto nunca se guarda en el repo). */
export function prohibidosDeEstaMaquina({ archivo = archivoPrivado() } = {}) {
  const lista = []
  const poner = (que, texto) => {
    const t = String(texto ?? '').trim()
    if (t.length < 4 || USUARIOS_DE_TERCEROS.includes(t)) return
    if (!lista.some((p) => p.texto.toLowerCase() === t.toLowerCase())) lista.push({ que, texto: t })
  }
  poner('usuario de esta Mac', userInfo().username)
  poner('carpeta personal', homedir())
  for (const t of [tmpdir(), (() => { try { return realpathSync(tmpdir()) } catch { return '' } })()]) {
    const m = /\/var\/folders\/[^/]+\/([^/]+)/.exec(t)
    if (m) poner('carpeta temporal de esta Mac', m[1])
  }
  poner('nombre del equipo', hostname().replace(/\.local$/, ''))
  if (process.platform === 'darwin') poner('nombre del equipo', leer('scutil', ['--get', 'ComputerName']))
  poner('nombre de git', leer('git', ['config', '--global', 'user.name']))
  poner('correo de git', leer('git', ['config', '--global', 'user.email']))
  if (existsSync(archivo)) {
    for (const l of readFileSync(archivo, 'utf8').split(/\r?\n/)) if (l.trim() && !l.trim().startsWith('#')) poner('dato personal (lista privada)', l)
  }
  return lista
}

/** Hallazgos en un texto o Buffer. Puro. Devuelve [{ que, muestra }] sin repetir. */
export function buscar(contenido, prohibidos) {
  // latin1: un byte = un carácter, así el UTF-8 de los binarios se compara byte a byte con el UTF-8 de cada dato.
  const t = Buffer.isBuffer(contenido) ? contenido.toString('latin1') : Buffer.from(String(contenido), 'utf8').toString('latin1')
  const hallazgos = new Map()
  for (const m of t.matchAll(RUTA_USERS)) {
    if (!USUARIOS_DE_TERCEROS.includes(m[1])) hallazgos.set(`/Users/${m[1]}`, { que: 'ruta /Users/<nombre>', muestra: Buffer.from(`/Users/${m[1]}`, 'latin1').toString('utf8') })
  }
  for (const p of prohibidos) {
    const re = new RegExp(escapar(Buffer.from(p.texto, 'utf8').toString('latin1')), 'i')
    if (re.test(t)) hallazgos.set(`p:${p.que}:${p.texto}`, { que: p.que, muestra: p.texto })
  }
  return [...hallazgos.values()]
}

/** Revisa una carpeta entera (contenido, nombres y destinos de enlaces). Devuelve [{ archivo, que, muestra }]. */
export function revisarCarpeta(dir, prohibidos = prohibidosDeEstaMaquina(), base = dir) {
  const malos = []
  const anotar = (ruta, lista) => { for (const h of lista) malos.push({ archivo: relative(base, ruta), ...h }) }
  for (const n of readdirSync(dir)) {
    const ruta = join(dir, n)
    const st = lstatSync(ruta)
    anotar(ruta, buscar(relative(base, ruta), prohibidos))
    if (st.isSymbolicLink()) anotar(ruta, buscar(readlinkSync(ruta), prohibidos))
    else if (st.isDirectory()) malos.push(...revisarCarpeta(ruta, prohibidos, base))
    else if (st.isFile()) anotar(ruta, buscar(readFileSync(ruta), prohibidos))
  }
  return malos
}

/** Abre un adjunto (.tar.gz con tar, .zip con ditto) en una carpeta temporal y lo revisa entero. */
export function revisarAdjunto(ruta, prohibidos = prohibidosDeEstaMaquina()) {
  if (lstatSync(ruta).isDirectory()) return revisarCarpeta(ruta, prohibidos)
  const n = basename(ruta)
  const dentro = mkdtempSync(join(tmpdir(), 'neurona-privacidad-'))
  try {
    if (n.endsWith('.tar.gz') || n.endsWith('.tgz')) execFileSync('tar', ['-xzf', ruta, '-C', dentro])
    else if (n.endsWith('.zip')) execFileSync('ditto', ['-x', '-k', ruta, dentro])
    else return buscar(readFileSync(ruta), prohibidos).map((h) => ({ archivo: n, ...h }))
    return revisarCarpeta(dentro, prohibidos)
  } finally {
    rmSync(dentro, { recursive: true, force: true })
  }
}

/** Renglones legibles de los hallazgos de un adjunto (como mucho `tope`). */
export function describir(adjunto, hallazgos, tope = 8) {
  const l = hallazgos.slice(0, tope).map((h) => `${adjunto}: ${h.archivo} trae ${h.que} («${h.muestra}»)`)
  if (hallazgos.length > tope) l.push(`${adjunto}: … y ${hallazgos.length - tope} hallazgos más`)
  return l
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rutas = process.argv.slice(2)
  if (!rutas.length) { console.error('uso: node neurona/privacidad.mjs <adjunto|carpeta>...'); process.exit(2) }
  const prohibidos = prohibidosDeEstaMaquina()
  console.log(`[privacidad] ${prohibidos.length} datos de esta máquina + /Users/<nombre>; lista privada: ${existsSync(archivoPrivado()) ? 'sí' : 'NO (sin datos personales extra)'}`)
  let total = 0
  for (const r of rutas) {
    const h = revisarAdjunto(resolve(r), prohibidos)
    total += h.length
    if (h.length) for (const l of describir(basename(r), h, 20)) console.log(`FILTRA ${l}`)
    else console.log(`LIMPIO ${basename(r)}`)
  }
  process.exit(total ? 1 : 0)
}
