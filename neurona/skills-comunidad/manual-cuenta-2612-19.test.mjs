// 26.12.19: la clase 3 ya no lleva sus pasos en la ficha: abre el manual «Tu cuenta de Claude».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { OBRA, SKILL } from './comun.mjs'

const manual = readFileSync(join(OBRA, 'arbrain/cerebro/manuales/tu-cuenta-de-claude.md'), 'utf8')
const plano = manual.replace(/\s+/g, ' ')

test('la clase 3 abre el manual «Tu cuenta de Claude» y ya no trae pasos en la ficha', () => {
  const tres = JSON.parse(readFileSync(SKILL('clase', 'clases.json'), 'utf8')).clases.find((c) => c.n === 3)
  assert.deepEqual(tres.abre, ['manual tu-cuenta-de-claude.md'])
  assert.equal(tres.pasos, undefined)
  assert.match(readFileSync(join(OBRA, 'arbrain/cerebro/manuales/README.md'), 'utf8'), /\[Tu cuenta de Claude\]\(tu-cuenta-de-claude\.md\)/)
})

test('el manual dice el plan, el límite y cómo volver a entrar, con los botones en los dos idiomas', () => {
  for (const t of ['## Qué plan usa', '## Si llega al límite de su plan', '## Cómo volver a entrar', '«Mi Claude Code» (My Claude Code)',
    '«En uso» (In use)', '«Probar conexión» (Test connection)', '«Iniciar sesión con Claude» (Sign in with Claude)', 'No cobra de más', 'Son 3 pasos'])
    assert.ok(plano.includes(t), t)
  // Los botones que nombra son los de la app.
  const panel = readFileSync(join(OBRA, 'arbrain/src/features/primer-arranque/components/PanelLlaves.tsx'), 'utf8')
  for (const b of ['En uso', 'Iniciar sesión con Claude', 'Conexión lista']) assert.ok(panel.includes(b), `la app ya no dice «${b}»`)
})

test('el manual no trae ninguna palabra prohibida', () => {
  // Marcas ajenas, promesas de seguridad que no se pueden sostener, rutas, plazos y precios de cuenta propia.
  const PROHIBIDAS = [/arbrain/i, /levy/i, /\bdaniel\b/i, /saas ?factory/i, new RegExp('dan' + 'ia', 'i'), /encriptad/i, /cifrad/i, /llavero/i, /bóveda/i,
    /nadie más tiene acceso/i, /queda protegid/i, /nada sale/i, /todo queda en local/i, /~\//, /\.json/, /\btoken/i,
    /\d+\s*(horas?|minutos?|min|segundos?)\b/i, /pocas horas/i, /\$\s?\d|\d+\s?(usd|mxn|dólares|pesos)/i]
  for (const p of PROHIBIDAS) assert.doesNotMatch(manual, p)
})
