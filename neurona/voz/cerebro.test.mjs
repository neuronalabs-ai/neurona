// Pruebas del cliente de los cuatro botones (node --test cerebro.test.mjs). Sin red: la puerta es un fetch falso.
// La prueba contra la puerta real (núcleo de /api/voz con un daemon falso) está en arbrain/tests/voz/puerta.test.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearCerebro, relato, HERRAMIENTAS, LARGO_HABLABLE } from './cerebro.mjs'

const TOKEN = 't'.repeat(40)
function puertaFalsa(respuestas) {
  const llamadas = []
  const fetch = async (url, init) => {
    llamadas.push({ url, init })
    if (init.headers.Authorization !== `Bearer ${TOKEN}`) return new Response(JSON.stringify({ error: 'No autorizado.' }), { status: 401 })
    const ruta = new URL(url).pathname.replace('/api/voz/', '')
    const r = typeof respuestas[ruta] === 'function' ? respuestas[ruta](init) : respuestas[ruta]
    return new Response(JSON.stringify(r ?? {}), { status: r?.__status ?? 200 })
  }
  return { fetch, llamadas }
}

test('solo cuatro botones, y ninguno contesta ni aprueba', () => {
  assert.deepEqual(HERRAMIENTAS.map((h) => h.name), ['consultar', 'encargar', 'estado', 'ficha'])
})

test('consultar espera hasta terminar; si tarda más que el tope, regresa el folio', async () => {
  let vueltas = 0
  const p = puertaFalsa({ recado: { folio: 'V-1' }, estado: () => (++vueltas < 3 ? { folio: 'V-1', status: 'running' } : { folio: 'V-1', status: 'completed', texto: 'Listo.' }) })
  const c = crearCerebro({ url: 'http://127.0.0.1:4399', token: TOKEN, fetch: p.fetch, intervaloMs: 1 })
  assert.equal(await c.consultar('¿qué hora es?'), 'Listo.')
  assert.deepEqual(JSON.parse(p.llamadas[0].init.body), { texto: '¿qué hora es?', rapido: true })
  const lenta = crearCerebro({ url: 'http://127.0.0.1:4399', token: TOKEN, fetch: puertaFalsa({ recado: { folio: 'V-2' }, estado: { status: 'running' } }).fetch, intervaloMs: 1, topeConsultaMs: 20 })
  assert.match(await lenta.consultar('algo largo'), /Folio V-2/)
})

test('esperando un clic: lo dice y no aprueba', () => {
  assert.match(relato({ folio: 'V-3', status: 'waiting', preguntas: ['¿Lo mando?'] }), /confirmación en pantalla.*¿Lo mando\?.*no puedo aprobarlo/)
})

test('errores siempre hablables: credencial mala, cerebro apagado, botón desconocido', async () => {
  const mala = crearCerebro({ url: 'http://127.0.0.1:4399', token: 'x'.repeat(40), fetch: puertaFalsa({}).fetch })
  assert.match(await mala.encargar('hola'), /no reconoce mi credencial/)
  const apagado = crearCerebro({ url: 'http://127.0.0.1:1', token: TOKEN, fetch: async () => { throw new Error('ECONNREFUSED') } })
  assert.match(await apagado.ficha(), /no responde/)
  const c = crearCerebro({ url: 'http://127.0.0.1:4399', token: TOKEN, fetch: puertaFalsa({}).fetch })
  assert.match(await c.ejecutar('borrar', {}), /Solo puedo/)
})

test('solo habla con esta computadora y con credencial', () => {
  assert.throws(() => crearCerebro({ url: 'http://otra-maquina.ejemplo:4399', token: TOKEN }), /solo vive en esta computadora/)
  assert.throws(() => crearCerebro({ url: 'http://127.0.0.1:4399', token: 'corta' }), /Falta la credencial/)
})

test('respuesta larga: la voz la resume; corta: tal cual', () => {
  assert.equal(relato({ folio: 'V-4', status: 'completed', texto: 'Listo.' }), 'Listo.')
  const larga = 'x'.repeat(LARGO_HABLABLE + 1)
  const r = relato({ folio: 'V-5', status: 'completed', texto: larga })
  assert.match(r, /^\(Respuesta larga de tu cerebro: dila resumida/)
  assert.ok(r.endsWith(larga))
})

test('los botones mandan todo al cerebro y no limitan a la agenda', () => {
  const d = Object.fromEntries(HERRAMIENTAS.map((h) => [h.name, h.description]))
  assert.match(d.consultar, /TODO lo que no sea saludar/)
  assert.match(d.encargar, /segundo plano/)
  assert.match(d.ficha, /^Solo la agenda/)
})

test('consultar en fila detrás de otro recado: lo dice así', async () => {
  const p = puertaFalsa({ recado: { folio: 'V-6' }, estado: { folio: 'V-6', status: 'queued' } })
  const c = crearCerebro({ url: 'http://127.0.0.1:4399', token: TOKEN, fetch: p.fetch, intervaloMs: 1, topeConsultaMs: 20 })
  assert.match(await c.consultar('¿y mis pendientes?'), /quedó en fila.*Folio V-6/)
})

test('encargar regresa el folio y dice que queda en segundo plano', async () => {
  const c = crearCerebro({ url: 'http://127.0.0.1:4399', token: TOKEN, fetch: puertaFalsa({ recado: { folio: 'V-9' } }).fetch })
  assert.match(await c.encargar('prepara una presentación'), /segundo plano.*V-9/)
})
