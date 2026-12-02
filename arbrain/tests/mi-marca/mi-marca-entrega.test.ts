// Capa de entrega: el nombre del sistema y el del asistente como ajuste de `<cerebro>/mi-marca/marca.json`
// (lib/mi-marca-texto.ts, lib/mi-marca-titulo.ts, lib/mi-marca.ts y /api/mi-marca/manifest). Carpetas temporales.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { conAsistente, conMarca, conNombres, esTextoLegal } from '../../src/lib/mi-marca-texto'
import { tituloConMarca } from '../../src/lib/mi-marca-titulo'
import { leerMiMarca } from '../../src/lib/mi-marca'
import { apiPermitidaEnCliente } from '../../src/lib/edicion'
import { decidirCliente } from '../../src/lib/proxy-cliente'

const N = 'Neurona'
const F = 'tu cerebro'

function cerebro(archivos: Record<string, string | Buffer> = {}) {
  const home = mkdtempSync(join(tmpdir(), 'mi-marca-entrega-'))
  mkdirSync(join(home, 'mi-marca'), { recursive: true })
  for (const [rel, c] of Object.entries(archivos)) writeFileSync(join(home, 'mi-marca', rel), c)
  return home
}

async function conCliente<T>(home: string, f: () => Promise<T>): Promise<T> {
  const antes = { e: process.env.ARBRAIN_EDICION, h: process.env.ARBRAIN_HOME }
  process.env.ARBRAIN_EDICION = 'cliente'
  process.env.ARBRAIN_HOME = home
  try { return await f() } finally {
    if (antes.e === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = antes.e
    if (antes.h === undefined) delete process.env.ARBRAIN_HOME; else process.env.ARBRAIN_HOME = antes.h
  }
}

test('nombre propio: cambia el nombre en los textos y ajusta los artículos', () => {
  assert.equal(conMarca('Bienvenido a Arbrain', N), 'Bienvenido a Neurona')
  assert.equal(conMarca('¿Dónde vive tu Arbrain?', N), '¿Dónde vive tu Neurona?')
  assert.equal(conMarca('Arbrain tuvo un problema.', N), 'Neurona tuvo un problema.')
  assert.equal(conMarca('No existe · Arbrain', N), 'No existe · Neurona')
  assert.equal(conMarca('apaga el Arbrain que corre', N), 'apaga Neurona que corre')
  assert.equal(conMarca('la versión del Arbrain', N), 'la versión de Neurona')
  assert.equal(conMarca('ve al Arbrain', N), 've a Neurona')
  assert.equal(conMarca('sigue un Arbrain viejo', N), 'sigue una copia de Neurona viejo')
})

test('frase («tu cerebro»): mayúscula al inicio de la oración y sin repetir el posesivo', () => {
  assert.equal(conMarca('Bienvenido a Arbrain', F), 'Bienvenido a tu cerebro')
  assert.equal(conMarca('¿Dónde vive tu Arbrain?', F), '¿Dónde vive tu cerebro?')
  assert.equal(conMarca('Tu Arbrain', F), 'Tu cerebro')
  assert.equal(conMarca('Así queda mi Arbrain', F), 'Así queda mi cerebro')
  assert.equal(conMarca('Arbrain tuvo un problema. Arbrain ya volvió.', F), 'Tu cerebro tuvo un problema. Tu cerebro ya volvió.')
  assert.equal(conMarca('No existe · Arbrain', F), 'No existe · Tu cerebro')
  assert.equal(conMarca('¿Arbrain no abre?', F), '¿Tu cerebro no abre?')
  assert.equal(conMarca('Si Arbrain no abre, reinicia', F), 'Si tu cerebro no abre, reinicia')
  assert.equal(conMarca('apaga el Arbrain que corre', F), 'apaga tu cerebro que corre')
  assert.equal(conMarca('El Arbrain se actualizó', F), 'Tu cerebro se actualizó')
  assert.equal(conMarca('la versión del Arbrain', F), 'la versión de tu cerebro')
  assert.equal(conMarca('ve al Arbrain', F), 've a tu cerebro')
})

test('no toca lo que dejaría de ser cierto, ni crece si el nombre trae la palabra', () => {
  for (const nombre of [N, F]) {
    for (const t of ['~/Arbrain/entregas/a.pdf', '/Applications/Arbrain.app', 'Arbrain.app', 'abre tu carpeta Arbrain', 'el Acompañamiento Arbrain', 'https://arbrain.ai', 'ArbrainMark', 'sin la palabra']) {
      assert.equal(conMarca(t, nombre), t)
    }
  }
  assert.equal(conMarca('Bienvenido a Arbrain', 'Arbrain Pro'), 'Bienvenido a Arbrain')
  assert.equal(conAsistente('Habla con Levy', 'Levy 2'), 'Habla con Levy')
})

test('asistente: nombre propio tal cual; «tu asistente» como frase', () => {
  assert.equal(conAsistente('Hablar con Levy', 'Luna'), 'Hablar con Luna')
  assert.equal(conAsistente('Levy terminó tu respuesta', 'Luna'), 'Luna terminó tu respuesta')
  assert.equal(conAsistente('Hablar con Levy', 'tu asistente'), 'Hablar con tu asistente')
  assert.equal(conAsistente('Levy terminó tu respuesta', 'tu asistente'), 'Tu asistente terminó tu respuesta')
  assert.equal(conAsistente('tu Levy, tu día y tu plan', 'tu asistente'), 'tu asistente, tu día y tu plan')
  assert.equal(conAsistente('Listo. Levy sigue a la mano', 'tu asistente'), 'Listo. Tu asistente sigue a la mano')
  for (const t of ['/levy.png', 'LevyFace', 'data-levy-face', 'Levy.app']) assert.equal(conAsistente(t, 'Luna'), t)
  assert.equal(conNombres('Levy vive en tu Arbrain', { nombre: F, asistente: 'tu asistente' }), 'Tu asistente vive en tu cerebro')
  assert.equal(conNombres('Levy vive en tu Arbrain', { nombre: null, asistente: null }), 'Levy vive en tu Arbrain')
  assert.equal(conNombres('Levy vive en tu Arbrain', { nombre: N }), 'Levy vive en tu Neurona')
})

test('título de la ventana: nombre propio, frase y asistente', () => {
  assert.equal(tituloConMarca('Panel · Arbrain', 'Acme'), 'Panel · Acme')
  assert.equal(tituloConMarca('Tu Arbrain', 'Acme'), 'Acme')
  assert.equal(tituloConMarca('Tu Arbrain', F), 'Tu cerebro')
  assert.equal(tituloConMarca('Arbrain', F), 'Tu cerebro')
  assert.equal(tituloConMarca('Panel · Arbrain', F), 'Panel · Tu cerebro')
  assert.equal(tituloConMarca('Levy · Arbrain', F, 'tu asistente'), 'Tu asistente · Tu cerebro')
  assert.equal(tituloConMarca('Levy · Arbrain', null, 'Luna'), 'Luna · Arbrain')
  assert.equal(tituloConMarca('Panel · Arbrain', null), 'Panel · Arbrain')
})

test('el texto legal se reconoce entero y un trozo corto no', () => {
  const legales = 'Arbrain, Levy y sus logotipos son signos distintivos de Fulano.\nOtra línea.'
  assert.equal(esTextoLegal(' Arbrain, Levy y sus logotipos son signos distintivos de Fulano. ', legales), true)
  assert.equal(esTextoLegal('Arbrain', legales), false)
  assert.equal(esTextoLegal('Bienvenido a Arbrain', legales), false)
})

test('marca.json: el asistente y su foto solo vienen si existen', async () => {
  const lleno = join(cerebro({ 'marca.json': '{ "nombre": "tu cerebro", "asistente": " tu asistente " }', 'asistente.png': Buffer.from([0x89, 0x50]) }), 'mi-marca')
  assert.deepEqual(await leerMiMarca(lleno), { nombre: 'tu cerebro', logo: null, asistente: 'tu asistente', avatar: 'data:image/png;base64,iVA=' })
  assert.deepEqual(await leerMiMarca(join(cerebro({ 'marca.json': '{}' }), 'mi-marca')), { nombre: null, logo: null })
  assert.deepEqual(await leerMiMarca(join(cerebro({ 'marca.json': 'null' }), 'mi-marca')), { nombre: null, logo: null })
  assert.deepEqual(await leerMiMarca(join(cerebro({ 'marca.json': '{ "asistente": "<b>x" }' }), 'mi-marca')), { nombre: null, logo: null })
  const grande = join(cerebro({ 'asistente.png': Buffer.alloc(512 * 1024 + 1) }), 'mi-marca')
  assert.equal((await leerMiMarca(grande)).avatar, undefined)
})

test('manifiesto del teléfono: nombre, asistente y logo del dueño; sin marca, el del autor', async () => {
  assert.equal(apiPermitidaEnCliente('/api/mi-marca/manifest'), true)
  assert.deepEqual(decidirCliente('/api/mi-marca/manifest', false, true), { tipo: 'pasa' })
  const { GET } = await import('../../src/app/api/mi-marca/manifest/route')
  const frase = cerebro({ 'marca.json': '{ "nombre": "tu cerebro", "asistente": "tu asistente" }' })
  const a = await conCliente(frase, async () => (await GET()).json())
  assert.equal(a.name, 'Tu cerebro')
  assert.equal(a.short_name, 'Tu cerebro')
  assert.equal(JSON.stringify(a).includes('Arbrain'), false)
  assert.equal(JSON.stringify(a).includes('Levy'), false)
  assert.equal(a.shortcuts[0].name, 'Hablar con tu asistente')
  assert.equal(a.start_url, '/chat')
  assert.equal(a.icons.length, 3)
  const propio = cerebro({ 'marca.json': '{ "nombre": "Casa Coral", "asistente": "Coral" }', 'logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>' })
  const b = await conCliente(propio, async () => (await GET()).json())
  assert.equal(b.name, 'Casa Coral')
  assert.equal(b.shortcuts[0].name, 'Hablar con Coral')
  assert.equal(b.icons.length, 1)
  assert.match(b.icons[0].src, /^\/api\/mi-marca\/logo\?v=\d+$/)
  assert.equal(b.icons[0].sizes, 'any')
  assert.equal(b.icons[0].type, 'image/svg+xml')
  const c = await conCliente(cerebro(), async () => { const r = await GET(); return { tipo: r.headers.get('content-type'), m: await r.json() } })
  assert.equal(c.tipo, 'application/manifest+json')
  assert.equal(c.m.name, 'Tu Arbrain')
  assert.equal(c.m.icons.length, 3)
})
