#!/usr/bin/env node
/**
 * Guion de la prueba de Neurona Manos en una cuenta de macOS limpia (criterio de terminado de Fable 2-dic, §4).
 * También sirve como diagnóstico de soporte: no imprime ni manda llaves ni la contraseña del canal.
 *
 *   node neurona/prueba-manos.mjs estado            punto 1: lugar fijo, huella de la etiqueta, firma estricta, sin swift
 *   node neurona/prueba-manos.mjs salud             punto 2: «Accesibilidad OK · Grabación de pantalla OK» (pregunta a la app)
 *   node neurona/prueba-manos.mjs textedit "<frase>" punto 3: lee el documento de TextEdit (sin pasar por las manos)
 *   node neurona/prueba-manos.mjs foto              punto 4, antes de actualizar: guarda cdhash e inodo
 *   node neurona/prueba-manos.mjs comparar          punto 4, después: misma app y salud OK/OK sin abrir Ajustes
 *   node neurona/prueba-manos.mjs canal             punto 5: sin contraseña se rechaza; `via: hid` se rechaza
 *
 * Usa la carpeta de datos del modo servidor (`~/Library/Application Support/ai.arbrain.servidor`, nombre interno de la
 * fuente) o `--datos <carpeta>`.
 */
import { execFile, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createConnection } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { anclaPorDefecto, firmaDe, huellasManos, rutaApp, rutaMarca } from './manos.mjs'
import { etiquetaVerificada } from '../arbrain/scripts/servidor/programa.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined }
const DATOS = arg('--datos') || join(homedir(), 'Library', 'Application Support', 'ai.arbrain.servidor')
const CONFIG = join(DATOS, 'daemon', 'config')
const SOCKET = (() => { const r = join(CONFIG, 'manos.sock'); return Buffer.byteLength(r) <= 100 ? r : join(tmpdir(), 'arbrain-manos-cliente.sock') })()
const TOKEN = join(CONFIG, 'manos', 'casa.token')
const FOTO = join(tmpdir(), 'neurona-prueba-manos-foto.json')

const bien = (m) => console.log(`  OK    ${m}`)
let fallas = 0
const mal = (m) => { fallas++; console.log(`  FALLA ${m}`) }

function hablar(lineas, ms = 8000) {
  return new Promise((ok) => {
    const s = createConnection(SOCKET); let buf = ''; const resp = []
    s.setEncoding('utf8')
    s.on('connect', () => { for (const l of lineas) s.write(JSON.stringify(l) + '\n') })
    s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { try { resp.push(JSON.parse(buf.slice(0, i))) } catch {} buf = buf.slice(i + 1) } if (resp.length >= lineas.length) s.end() })
    s.on('close', () => ok({ resp, cerrada: true }))
    s.on('error', (e) => ok({ resp, error: e.message }))
    setTimeout(() => { s.destroy(); ok({ resp }) }, ms)
  })
}

/** Abre la app como la abre el cerebro (casa.ts › argumentosOpen) si no está escuchando. */
async function asegurarAbierta() {
  if (existsSync(SOCKET) && !(await hablar([{ id: 0, op: 'ping' }], 1500)).error) return
  if (!existsSync(TOKEN)) { mkdirSync(dirname(TOKEN), { recursive: true, mode: 0o700 }); writeFileSync(TOKEN, `${(await import('node:crypto')).randomBytes(32).toString('hex')}\n`, { mode: 0o600 }) }
  await new Promise((ok) => execFile('open', ['-g', '--env', `MANOS_CASA_SOCKET=${SOCKET}`, '--env', `MANOS_CASA_TOKEN_ARCHIVO=${TOKEN}`, '--env', 'MANOS_SALIR_INACTIVA_S=300', rutaApp()], () => ok()))
  for (let i = 0; i < 100 && !existsSync(SOCKET); i++) await new Promise((r) => setTimeout(r, 50))
}

const token = () => readFileSync(TOKEN, 'utf8').trim()

async function salud() {
  await asegurarAbierta()
  const { resp } = await hablar([{ id: 1, op: 'hola', token: token(), quien: 'prueba' }, { id: 2, op: 'salud' }])
  return resp.find((r) => r.id === 2)?.r
}

const ordenes = {
  async estado() {
    const app = rutaApp()
    existsSync(app) ? bien(`existe ${app}`) : mal(`no existe ${app}`)
    const f = existsSync(app) ? firmaDe(app) : { ok: false, motivo: 'no hay app' }
    f.ok ? bien(`codesign --verify --strict pasa (cdhash ${f.cdhash}, ${f.id})`) : mal(`codesign: ${f.motivo}`)
    let marca = null
    try { marca = JSON.parse(readFileSync(rutaMarca(), 'utf8')) } catch { mal(`no hay ${rutaMarca()}`) }
    const version = readFileSync(join(REPO, 'VERSION'), 'utf8').trim()
    const firmada = existsSync(anclaPorDefecto()) ? etiquetaVerificada(REPO, `v${version}`, anclaPorDefecto()) : { motivo: `falta el sello de confianza ${anclaPorDefecto()}` }
    const linea = firmada.mensaje ? huellasManos(firmada.mensaje)['darwin-arm64'] : null
    if (!linea) mal(`la etiqueta v${version} no verifica o no trae manos (${firmada.motivo ?? 'sin línea manos'})`)
    else if (marca?.sha256 === linea.sha256 && marca?.cdhash === f.cdhash) bien(`huella del archivo bajado = etiqueta firmada v${version}: ${linea.sha256}`)
    else mal(`huella instalada ${marca?.sha256 ?? '?'} ≠ etiqueta ${linea.sha256}`)
    const xs = spawnSync('xcode-select', ['-p'], { encoding: 'utf8' })
    console.log(`  INFO  herramientas de compilación en esta Mac: ${xs.status === 0 ? xs.stdout.trim() : 'no instaladas (swift no pudo correr aquí)'}`)
    console.log('  INFO  el instalador (neurona/manos.mjs) no llama a swift: solo git, codesign, ditto y PlistBuddy')
  },
  async salud() {
    const r = await salud()
    if (!r) return mal('Neurona Manos no respondió')
    const t = `Accesibilidad ${r.accesibilidad ? 'OK' : 'FALTA'} · Grabación de pantalla ${r.grabacion_pantalla ? 'OK' : 'FALTA'}`
    r.ok ? bien(t) : mal(t)
    console.log(`  INFO  app ${r.identidad} en ${r.ruta}`)
  },
  async textedit() {
    const frase = process.argv[3]
    if (!frase || frase.startsWith('--')) return mal('uso: textedit "<la frase que le pediste escribir>"')
    // Lectura independiente de las manos: AppleScript le pregunta a TextEdit (la primera vez macOS pide permiso a la Terminal).
    const r = spawnSync('osascript', ['-e', 'tell application "TextEdit" to get text of every document'], { encoding: 'utf8' })
    if (r.status !== 0) return mal(`no pude leer TextEdit: ${r.stderr.trim()}`)
    r.stdout.includes(frase) ? bien(`TextEdit contiene «${frase}» (leído de la ventana, no del «hecho» de la app)`) : mal(`TextEdit no contiene «${frase}». Dice: «${r.stdout.trim().slice(0, 200)}»`)
  },
  async foto() {
    const app = rutaApp(), exe = join(app, 'Contents', 'MacOS', 'NeuronaManos')
    const f = firmaDe(app)
    writeFileSync(FOTO, JSON.stringify({ cdhash: f.cdhash, ino: statSync(exe).ino, mtime: statSync(exe).mtimeMs }) + '\n')
    bien(`foto guardada (cdhash ${f.cdhash}). Ahora: «actualiza mi Neurona» y luego \`comparar\`, SIN abrir Ajustes del Sistema.`)
  },
  async comparar() {
    const antes = JSON.parse(readFileSync(FOTO, 'utf8'))
    const exe = join(rutaApp(), 'Contents', 'MacOS', 'NeuronaManos')
    const f = firmaDe(rutaApp())
    f.cdhash === antes.cdhash ? bien(`misma huella de la app (cdhash ${f.cdhash})`) : mal(`la app cambió: ${antes.cdhash} → ${f.cdhash}`)
    statSync(exe).ino === antes.ino ? bien('el archivo no se reemplazó') : mal('el archivo se reemplazó')
    await ordenes.salud()
  },
  async canal() {
    await asegurarAbierta()
    const a = await hablar([{ id: 1, op: 'apps' }])
    a.resp[0]?.ok === false && /no autorizado/.test(a.resp[0].error) ? bien('sin contraseña: rechazada y cerrada') : mal(`sin contraseña: ${JSON.stringify(a)}`)
    const b = await hablar([{ id: 1, op: 'hola', token: 'f'.repeat(64) }, { id: 2, op: 'apps' }])
    b.resp[0]?.ok === false && b.resp.length === 1 ? bien('contraseña equivocada: rechazada y cerrada') : mal(`contraseña equivocada: ${JSON.stringify(b)}`)
    const c = await hablar([{ id: 1, op: 'hola', token: token(), quien: 'prueba' }, { id: 2, op: 'actuar', app: 'Finder', accion: 'click', via: 'hid' }])
    const r2 = c.resp.find((r) => r.id === 2)
    r2?.ok === false && /via: hid no existe/.test(r2.error) ? bien('via: hid rechazado con la contraseña buena') : mal(`via: hid: ${JSON.stringify(c)}`)
  },
}

const orden = process.argv[2]
if (!ordenes[orden]) { console.error('uso: node neurona/prueba-manos.mjs estado|salud|textedit "<frase>"|foto|comparar|canal [--datos <carpeta>]'); process.exit(64) }
console.log(`Neurona Manos · ${orden}`)
await ordenes[orden]()
process.exit(fallas ? 1 : 0)
