// 26.12.17 (ronda 9, intento 1): el ayudante del lienzo llegaba con el pase de agente y la ruta lo rechazaba (401,
// «unauthorized»): `authenticateDraw3` solo aceptaba el token del daemon, que los agentes de la edición cliente ya no
// tienen. Ahora acepta también el pase (32+ caracteres), igual que el proxy (`bearerDelDaemon`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { authenticateDraw3, paseDeAgente } from '../../src/lib/draw3-auth'
import { bearerDelDaemon } from '../../src/lib/proxy-cliente'

const PASE = 'a'.repeat(64)

test('lienzo: el pase de agente vale en la ruta igual que en el proxy', () => {
  assert.equal(paseDeAgente(`Bearer ${PASE}`, PASE), true)
  assert.equal(bearerDelDaemon('/api/canvas/pages', `Bearer ${PASE}`, '', PASE), true)
  assert.equal(paseDeAgente(`Bearer ${'b'.repeat(64)}`, PASE), false, 'otro pase no')
  assert.equal(paseDeAgente(PASE, PASE), false, 'sin «Bearer » no')
  assert.equal(paseDeAgente(null, PASE), false)
  assert.equal(paseDeAgente('Bearer ', ''), false, 'sin pase en el entorno no vale el vacío')
  assert.equal(paseDeAgente(`Bearer ${'c'.repeat(10)}`, 'c'.repeat(10)), false, 'un pase corto no cuenta')
})

test('lienzo: authenticateDraw3 deja entrar al ayudante con el pase del entorno', async () => {
  const antes = process.env.ARBRAIN_PASE_AGENTE
  process.env.ARBRAIN_PASE_AGENTE = PASE
  try {
    const pedir = (auth: string) => new Request('http://127.0.0.1:4312/api/canvas/pages', { headers: { authorization: auth, host: '127.0.0.1:4312' } })
    assert.equal(await authenticateDraw3(pedir(`Bearer ${PASE}`)), true)
  } finally {
    if (antes === undefined) delete process.env.ARBRAIN_PASE_AGENTE
    else process.env.ARBRAIN_PASE_AGENTE = antes
  }
})
