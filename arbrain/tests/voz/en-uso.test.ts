// Con la voz en vivo («Oye Nuri») con el micrófono, las voces propias de la app («Oye Levy» y el en vivo de Live) se
// apagan para no pelear por él (src/lib/voz/en-uso.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { vozEnVivoTieneMicrofono } from '../../src/lib/voz/en-uso'

test('la voz en vivo tiene el micrófono si corre, o si está prendida con llave y módulo', () => {
  assert.equal(vozEnVivoTieneMicrofono(null), false)
  assert.equal(vozEnVivoTieneMicrofono({}), false, 'sin motor (navegador): apagada')
  assert.equal(vozEnVivoTieneMicrofono({ encendida: false, llave: true, modulo: true }), false, 'apagada de fábrica')
  assert.equal(vozEnVivoTieneMicrofono({ encendida: true, llave: false, modulo: true }), false, 'sin llave no corre')
  assert.equal(vozEnVivoTieneMicrofono({ encendida: true, llave: true, modulo: false }), false, 'sin módulo no corre')
  assert.equal(vozEnVivoTieneMicrofono({ encendida: true, llave: true, modulo: true }), true)
  assert.equal(vozEnVivoTieneMicrofono({ corriendo: true }), true)
})
