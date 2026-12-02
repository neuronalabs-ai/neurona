// Pruebas de la voz en vivo en el motor (pieza V4): apagada de fábrica, la llave solo por la entrada, nunca al cerebro.
//   node --test neurona/voz/motor.test.mjs
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import test from 'node:test'
import { aplicarCambio, crearVozMotor, idiomaVoz, leerAjustes, LLAVE_VOZ, NOMBRE_POR_DEFECTO, sinLlavesDeVoz } from './motor.mjs'

const LLAVE = 'llave-de-prueba-que-no-es-real-0123456789'
const TOKEN = 'a'.repeat(64)
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

/** Un módulo de voz falso: anota lo que recibe (primera línea, argumentos, variables) y espera a que cierren su entrada. */
function moduloFalso() {
  const dir = mkdtempSync(join(tmpdir(), 'voz-modulo-'))
  mkdirSync(join(dir, 'nucleo'))
  mkdirSync(join(dir, 'NeuronaVoz.app'))
  writeFileSync(join(dir, 'nucleo', 'arrancar.mjs'), `
import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
const l = createInterface({ input: process.stdin })
const lineas = []
l.on('line', (x) => {
  lineas.push(x)
  const conf = JSON.parse(lineas[0])
  writeFileSync(conf.carpeta + '/recibido.json', JSON.stringify({ lineas, argv: process.argv, env: Object.keys(process.env) }))
  process.stderr.write(JSON.stringify({ tipo: 'lista' }) + '\\n')
})
l.on('close', () => process.exit(0))
`)
  return dir
}

function armar({ ajustes, llave = LLAVE, modulo = moduloFalso(), plataforma = 'darwin', lanzar } = {}) {
  const dirConfig = mkdtempSync(join(tmpdir(), 'voz-config-'))
  if (ajustes) writeFileSync(join(dirConfig, 'voz.json'), JSON.stringify(ajustes))
  const lanzados = []
  const motor = crearVozMotor({
    dirConfig, plataforma, node: () => process.execPath, llave: () => llave, puertoWeb: () => 4321, token: () => TOKEN,
    env: { ...process.env, NEURONA_VOZ_DIR: modulo }, home: tmpdir(),
    lanzar: lanzar ?? ((...a) => { lanzados.push(a); return spawn(...a) }),
  })
  return { motor, dirConfig, lanzados, modulo }
}

test('recién instalada (sin voz.json): apagada, no lanza ningún proceso', () => {
  const { motor, lanzados } = armar()
  assert.equal(motor.arrancar(), false)
  assert.equal(lanzados.length, 0)
  const e = motor.estado()
  assert.equal(e.encendida, false)
  assert.equal(e.corriendo, false)
  assert.equal(e.nombre, NOMBRE_POR_DEFECTO)
  assert.equal(e.motivo, 'Está apagada.')
})

test('encendida pero sin llave, sin módulo o fuera de Mac: tampoco lanza nada', () => {
  for (const caso of [
    { llave: '', motivo: /llave de Gemini/ },
    { modulo: join(tmpdir(), 'no-existe-voz'), motivo: /Falta el módulo/ },
    { plataforma: 'win32', motivo: /solo está en Mac/ },
  ]) {
    const { motor, lanzados } = armar({ ajustes: { encendida: true }, ...caso })
    assert.equal(motor.arrancar(), false)
    assert.equal(lanzados.length, 0)
    assert.match(motor.estado().motivo, caso.motivo)
  }
})

test('encendida: la llave y la credencial van solo por la primera línea de la entrada; apagar no deja nada vivo', async () => {
  const { motor, lanzados, dirConfig } = armar({ ajustes: { encendida: true, nombre: 'Lucero', voz: 'Kore' } })
  assert.equal(motor.arrancar(), true)
  assert.equal(lanzados.length, 1)
  const [, argv, opciones] = lanzados[0]
  assert.ok(!JSON.stringify(argv).includes(LLAVE), 'la llave no va en los argumentos')
  assert.ok(!JSON.stringify(opciones.env).includes(LLAVE), 'la llave no va en las variables')
  assert.ok(!(LLAVE_VOZ in opciones.env) && !('ARBRAIN_VOZ_TOKEN' in opciones.env))
  const recibido = join(dirConfig, 'voz-en-vivo', 'recibido.json')
  for (let i = 0; i < 100 && !existsSync(recibido); i++) await espera(50)
  const r = JSON.parse(readFileSync(recibido, 'utf8'))
  const conf = JSON.parse(r.lineas[0])
  assert.equal(conf.llave, LLAVE)
  assert.equal(conf.cerebro.token, TOKEN)
  assert.equal(conf.cerebro.url, 'http://127.0.0.1:4321')
  assert.match(conf.cerebro.modulo, /neurona\/voz\/cerebro\.mjs$/)
  assert.equal(conf.nombre, 'Lucero')
  assert.equal(conf.voz, 'Kore')
  assert.equal(conf.topeLlamadaMin, 15, 'tope propio de Gemini (M1): 15 min por llamada')
  assert.equal(conf.topeDiaMin, 60, 'y 60 al día')
  assert.equal(conf.idioma, 'es', 'sin idioma elegido: español')
  assert.equal(statSync(join(dirConfig, 'voz-en-vivo')).mode & 0o777, 0o700)
  assert.equal(motor.estado().corriendo, true)
  await motor.apagar()
  assert.equal(motor.estado().corriendo, false)
})

test('Ajustes: encender desde el control guarda voz.json privado y arranca; apagar lo detiene', async () => {
  const { motor, dirConfig, lanzados } = armar()
  let [st, j] = await motor.atenderControl({ metodo: 'POST', ruta: '/voz/ajustes', cuerpo: { encendida: true } })
  assert.equal(st, 200)
  assert.equal(j.encendida, true)
  assert.equal(j.corriendo, true)
  assert.equal(statSync(join(dirConfig, 'voz.json')).mode & 0o777, 0o600)
  assert.equal(lanzados.length, 1)
  ;[st, j] = await motor.atenderControl({ metodo: 'POST', ruta: '/voz/ajustes', cuerpo: { encendida: false } })
  assert.equal(st, 200)
  assert.equal(j.corriendo, false)
  assert.equal(leerAjustes(join(dirConfig, 'voz.json')).encendida, false)
  ;[st] = await motor.atenderControl({ metodo: 'POST', ruta: '/voz/ajustes', cuerpo: { nombre: 'x y' } })
  assert.equal(st, 400)
  ;[st] = await motor.atenderControl({ metodo: 'POST', ruta: '/voz/llamar', cuerpo: {} })
  assert.equal(st, 409, 'sin voz corriendo no hay llamada')
})

test('la llave de Gemini nunca viaja al cerebro', () => {
  const o = sinLlavesDeVoz({ ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g', GROQ_API_KEY: 'q' })
  assert.deepEqual(Object.keys(o).sort(), ['ANTHROPIC_API_KEY', 'GROQ_API_KEY'])
})

test('aplicarCambio valida interruptor, nombre y voz', () => {
  const base = { encendida: false, nombre: 'Neurona', voz: '' }
  assert.equal(aplicarCambio(base, { encendida: 'sí' }).error !== undefined, true)
  assert.equal(aplicarCambio(base, { nombre: 'Ña' }).error !== undefined, true)
  // La misma regla que el oído del módulo (WakeWord.setName: 4 a 20 letras): «Ana» se rechazaría allá en silencio.
  assert.equal(aplicarCambio(base, { nombre: 'Ana' }).error !== undefined, true)
  assert.deepEqual(aplicarCambio(base, { nombre: 'Nuri' }).ajustes.nombre, 'Nuri')
  assert.equal(aplicarCambio(base, { voz: 'Otra' }).error !== undefined, true)
  assert.deepEqual(aplicarCambio(base, { encendida: true, nombre: 'Lucero', voz: 'Puck' }).ajustes, { encendida: true, nombre: 'Lucero', voz: 'Puck' })
})

test('idioma de la voz: el que eligió la persona en Ajustes (idioma.json), o el marcador, o español', () => {
  const dir = mkdtempSync(join(tmpdir(), 'voz-idioma-'))
  const sinMarcador = join(dir, 'no-hay-IDIOMA')
  assert.equal(idiomaVoz(dir, {}, sinMarcador), 'es')
  writeFileSync(join(dir, 'IDIOMA'), '# idioma\nen\n')
  assert.equal(idiomaVoz(dir, {}, join(dir, 'IDIOMA')), 'en', 'la copia en inglés trae arbrain/IDIOMA = en')
  writeFileSync(join(dir, 'idioma.json'), JSON.stringify({ idioma: 'es' }))
  assert.equal(idiomaVoz(dir, {}, join(dir, 'IDIOMA')), 'es', 'Ajustes gana al marcador')
  writeFileSync(join(dir, 'idioma.json'), JSON.stringify({ idioma: 'en' }))
  assert.equal(idiomaVoz(dir, {}, sinMarcador), 'en')
  assert.equal(idiomaVoz(dir, { ARBRAIN_IDIOMA: 'es' }, sinMarcador), 'es', 'ARBRAIN_IDIOMA manda (pruebas)')
})

test('el motor pasa el idioma de la persona y guarda el último aviso del módulo (tope M1)', async () => {
  const modulo = moduloFalso()
  writeFileSync(join(modulo, 'nucleo', 'arrancar.mjs'), `
import { writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
const l = createInterface({ input: process.stdin })
l.once('line', (x) => {
  const conf = JSON.parse(x)
  writeFileSync(conf.carpeta + '/recibido.json', x)
  process.stderr.write(JSON.stringify({ t: '2026-12-02T20:00:00.000Z', tipo: 'aviso', razon: 'tope_dia' }) + '\\n')
})
l.on('close', () => process.exit(0))
`)
  const { motor, dirConfig } = armar({ ajustes: { encendida: true }, modulo })
  writeFileSync(join(dirConfig, 'idioma.json'), JSON.stringify({ idioma: 'en' }))
  assert.equal(motor.arrancar(), true)
  const recibido = join(dirConfig, 'voz-en-vivo', 'recibido.json')
  for (let i = 0; i < 100 && !motor.estado().aviso; i++) await espera(20)
  assert.equal(JSON.parse(readFileSync(recibido, 'utf8')).idioma, 'en')
  assert.deepEqual(motor.estado().aviso, { razon: 'tope_dia', t: '2026-12-02T20:00:00.000Z' })
  assert.deepEqual(motor.estado().topes, { llamadaMin: 15, diaMin: 60 })
  await motor.apagar()
})
