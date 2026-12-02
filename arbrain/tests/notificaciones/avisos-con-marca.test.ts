// Capa de entrega: lo que sale al teléfono lleva los nombres de `mi-marca/marca.json`, no los de fábrica. Sin red.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crearLimitador, entregar, enviarPrueba, payloadConMarca, payloadPrueba, type AlmacenPush } from '../../src/features/notifications/lib/pushServidor'
import { avisoRespuestaLarga } from '../../src/features/notifications/lib/avisosAlumno'

const NOMBRES_DE_FABRICA = /Arbrain|Levy|Trinity|Sensei/
const sub = { id: 's1', endpoint: 'https://web.push.apple.com/falso', p256dh: 'p', auth: 'a' }

function almacen() {
  const registros: { title: string }[] = []
  const a: AlmacenPush = {
    guardar: async () => {}, borrar: async () => {}, deUsuario: async () => [sub], borrarIds: async () => {},
    registrar: async (i) => { registros.push(...i) },
  }
  return { a, registros }
}

test('aviso al teléfono: nombre propio del asistente y del sistema, y el logo del dueño como icono', async () => {
  const { a, registros } = almacen()
  const enviados: Record<string, unknown>[] = []
  const aviso = avisoRespuestaLarga({ sessionId: 'c1', turnId: 't1', assistantMessage: '', terminalStatus: 'completed' })
  const payload = JSON.stringify({ ...aviso, icon: '/icon-192.png' })
  await entregar({
    usuario: 'u', subs: [sub], payload, jobId: 'aviso:respuesta', titulo: aviso.title, almacen: a,
    enviar: async (_s, p) => { enviados.push(JSON.parse(p)) },
    marca: { nombre: 'Casa Coral', asistente: 'Luna', logo: '/api/mi-marca/logo?v=7' },
  })
  assert.equal(enviados.length, 1)
  assert.equal(enviados[0].title, 'Luna terminó tu respuesta')
  assert.equal(enviados[0].icon, '/api/mi-marca/logo?v=7')
  assert.equal(enviados[0].url, aviso.url)
  assert.equal(enviados[0].tag, aviso.tag)
  assert.equal(registros[0].title, 'Luna terminó tu respuesta')
})

test('aviso al teléfono: un cerebro recién nacido («tu cerebro», «tu asistente») no repite el posesivo', () => {
  const m = { nombre: 'tu cerebro', asistente: 'tu asistente', logo: null }
  const p = JSON.parse(payloadConMarca(JSON.stringify(payloadPrueba('Fulana Pérez', new Date(0), true)), m))
  assert.equal(p.title, 'Tu cerebro')
  assert.equal(p.body, 'Fulana, así te van a llegar los avisos de tu asistente.')
  assert.equal(p.icon, '/icon-192.png')
  const q = JSON.parse(payloadConMarca(JSON.stringify({ title: 'Levy espera tu decisión', body: 'Trinity y Sensei ya terminaron. Decide en Arbrain.', icon: '/icon-192.png' }), m))
  assert.equal(q.title, 'Tu asistente espera tu decisión')
  assert.doesNotMatch(`${q.title} ${q.body}`, NOMBRES_DE_FABRICA)
})

test('aviso al teléfono: sin marca.json los otros dos agentes salen por su oficio y lo demás no se toca', () => {
  const p = JSON.parse(payloadConMarca(JSON.stringify({ title: 'Trinity terminó', body: 'Sensei revisó tu servidor.', url: '/chat', tag: 't', icon: '/icon-192.png' }), { nombre: null, logo: null }))
  assert.deepEqual(p, { title: 'Soporte terminó', body: 'Técnico revisó tu servidor.', url: '/chat', tag: 't', icon: '/icon-192.png' })
})

test('«Enviarme una prueba»: el nombre del cerebro no se usa para saludar a la persona; su nombre propio sí', async () => {
  const m = { nombre: 'tu cerebro', asistente: 'tu asistente', logo: null }
  const prueba = async (nombre: string | null) => {
    const enviados: Record<string, unknown>[] = []
    const r = await enviarPrueba({
      usuario: 'u', nombre, cliente: true, vapidLista: true, almacen: almacen().a, limitador: crearLimitador(0), marca: m,
      enviar: async (_s, p) => { enviados.push(JSON.parse(p)) },
    })
    assert.equal(r.status, 200)
    return enviados[0]
  }
  const conElDelCerebro = await prueba('tu cerebro')
  assert.equal(conElDelCerebro.title, 'Tu cerebro')
  assert.equal(conElDelCerebro.body, 'Así te van a llegar los avisos de tu asistente.')
  assert.equal((await prueba('Fulana Pérez')).body, 'Fulana, así te van a llegar los avisos de tu asistente.')
  assert.equal((await prueba(null)).body, 'Así te van a llegar los avisos de tu asistente.')
})
