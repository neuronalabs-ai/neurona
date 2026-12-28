// 26.12.22 en Windows de verdad (y en Mac): cada mensaje de la persona se guardaba dos veces y salía repetido al reabrir.
// Dos guardados por turno son normales (al enviar y al terminar); en Postgres el índice único (turnId, role) descarta el
// segundo y la base local no lo tenía. Lo ya guardado doble se ve una vez y no se borra.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { almacenMemoria, clienteLocal } from '../../src/lib/base-local/consulta'

type Msj = { id: string; content: string; metadata: Record<string, unknown> | null }
const nuevo = (inicial = {}) => { const a = almacenMemoria(inicial); return { a, db: clienteLocal(a) } }
const fila = (turnId: string | null, role = 'user', extra = {}) => ({ session_id: 's', role, content: 'hola', ...(turnId ? { metadata: { turnId } } : {}), ...extra })

test('el mismo turno guardado al enviar y al terminar queda una vez: el segundo es 23505, como en Postgres', async () => {
  const { a, db } = nuevo()
  assert.equal((await db.from('chat_messages').insert(fila('t1'))).error, null)
  assert.equal((await db.from('chat_messages').insert(fila('t1'))).error?.code, '23505')
  assert.equal((await db.from('chat_messages').insert(fila('t1', 'assistant'))).error, null)
  assert.equal(a.tablas.chat_messages.length, 2)
})

test('dos mensajes iguales escritos de verdad (otro turno) no se unen; sin turno tampoco', async () => {
  const { db } = nuevo()
  for (const t of ['t1', 't2', null, null]) assert.equal((await db.from('chat_messages').insert(fila(t))).error, null)
  assert.equal(((await db.from('chat_messages').select('*').eq('session_id', 's')).data as unknown[]).length, 4)
  // El mismo turno en otra conversación tampoco es repetido.
  assert.equal((await db.from('chat_messages').insert(fila('t1', 'user', { session_id: 'otra' }))).error, null)
})

const doble = () => ({ chat_messages: [
  { ...fila('t1'), id: 'u1', created_at: '2026-12-27T10:00:01.000Z' },
  { ...fila('t1'), id: 'u1b', created_at: '2026-12-27T10:00:00.500Z' },
  { ...fila('t1', 'assistant'), id: 'a1', created_at: '2026-12-27T10:00:09.000Z' },
  { ...fila('t2'), id: 'u2', created_at: '2026-12-27T10:01:00.000Z' },
  { ...fila('t2'), id: 'u2b', created_at: '2026-12-27T10:01:00.100Z' },
] })

test('lo que ya estaba guardado doble se lee una vez, también al paginar y al contar, y no se borra', async () => {
  const { a, db } = nuevo(doble())
  const ids = (r: { data: unknown }) => (r.data as Msj[]).map((m) => m.id)
  assert.deepEqual(ids(await db.from('chat_messages').select('*').eq('session_id', 's').order('created_at', { ascending: true })), ['u1', 'a1', 'u2'])
  assert.deepEqual(ids(await db.from('chat_messages').select('*').eq('session_id', 's').order('created_at', { ascending: false }).limit(3)), ['u2', 'a1', 'u1'])
  // La página anterior no trae el doble de un mensaje que ya se vio.
  assert.deepEqual(ids(await db.from('chat_messages').select('*').eq('session_id', 's').lt('created_at', '2026-12-27T10:00:01.000Z')), [])
  assert.equal((await db.from('chat_messages').select('*', { count: 'exact', head: true }).eq('session_id', 's')).count, 3)
  assert.equal(a.tablas.chat_messages.length, 5)
  // Un enlace guardado al doble (por id) lo sigue encontrando.
  assert.deepEqual(ids(await db.from('chat_messages').select('id').eq('id', 'u1b')), ['u1b'])
})

test('deshacer un turno guardado doble se lleva las dos filas', async () => {
  const { a, db } = nuevo(doble())
  await db.from('chat_messages').delete().eq('session_id', 's').eq('metadata->>turnId', 't1')
  assert.deepEqual(a.tablas.chat_messages.map((f) => f.id), ['u2', 'u2b'])
})
