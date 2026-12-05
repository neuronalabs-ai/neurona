// node --test neurona/diagnostico.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tapar } from './diagnostico.mjs'

test('tapa llaves, tokens, correos, teléfonos y la carpeta personal; deja huellas y commits', () => {
  // Las llaves de prueba se arman por partes: así ningún revisor de secretos las confunde con una de verdad.
  const k = (...p) => p.join('')
  const t = tapar([
    k('GEMINI_API_KEY=', 'AQ', '.Ab8RN6Lx_', '1234567890abcdefghij'), k('sk', '-ant-oat01-', 'abcdefghijklmnop'), k('gsk', '_abcdefghijklmnopqrstu'),
    k('tok', 'en: ', 'abcdefgh12345678'), k('"pass', 'word":"', 'hunter2hunter2"'), k('escribe a ana.lopez', '@', 'ejemplo.com'), 'tel +1 555 010 4567',
    '/casa/pepe/Arbrain/arbrain', 'sha 5bae749e6c843ad4aab1a207d2ed5309bb56da99dd60a930dfe6e8c2f0d25f33', 'commit 1c38455e38ed',
    k('Bearer ', 'eyJhbGciOiJIUzI1NiIs', 'InR5cCI6IkpXVCJ9xxxxxxxxxxxx'),
  ].join('\n'), '/casa/pepe')
  for (const malo of ['AQ.Ab8', 'sk-ant-oat01-abc', 'gsk_abc', 'abcdefgh12345678', 'hunter2', 'ana.lopez', '555 010', '/casa/pepe', 'eyJhbGci']) assert.ok(!t.includes(malo), `quedó «${malo}» en:\n${t}`)
  // 26.12.17 (ronda 11): la marca interna sale como Neurona (la persona pega este texto en la comunidad).
  assert.ok(t.includes('~/Neurona/neurona'))
  assert.doesNotMatch(t, /arbrain/i)
  assert.ok(t.includes('5bae749e6c843ad4aab1a207d2ed5309bb56da99dd60a930dfe6e8c2f0d25f33'))
  assert.ok(t.includes('1c38455e38ed'))
})
