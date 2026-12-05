// 26.12.17 (ronda 9 de clientes de prueba, intento 3): Ana borró una carpeta del Escritorio y Nuri le dijo que en la
// Papelera eligiera «Restaurar», un botón que su Mac no tiene (en español es «Devolver»; en inglés, «Put Back»). El
// contrato ya no deja nombrar menús ni botones de su Mac que no estén en los manuales, y el manual trae el de la Papelera.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')

test('el contrato: ningún menú ni botón de su Mac que no esté en los manuales', () => {
  assert.match(sinSaltos(raiz('CLAUDE.md')), /ningún menú ni botón de otro sitio \(claude\.ai, Google, su Mac\) que no esté ahí/)
})

test('el manual: la Papelera con su botón real, sin «Restaurar»', () => {
  const m = sinSaltos(raiz('arbrain/cerebro/manuales/tu-neurona.md'))
  assert.match(m, /Papelera del Dock; si está, clic derecho › «Devolver» \(«Put Back»\)/)
  assert.doesNotMatch(m, /«Restaurar»/)
})
