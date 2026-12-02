// Pruebas del cliente de los cuatro botones (node --test cerebro.test.mjs). Sin red: la puerta es un fetch falso.
// La prueba contra la puerta real (núcleo de /api/voz con un daemon falso) está en arbrain/tests/voz/puerta.test.ts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearCerebro, relato, HERRAMIENTAS } from './cerebro.mjs'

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
