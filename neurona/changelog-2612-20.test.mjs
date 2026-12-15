// 26.12.20 (antes .19; la .19 salió con la voz el 10-dic): la entrada de esta versión existe, va primero y nombra solo frases que Nuri de verdad atiende
// (las mismas que traen sus skills). Al actualizar desde la .19 se enseña solo lo de la .20.
//   node --test neurona/changelog-2612-20.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8')
const CAMBIOS = leer('CHANGELOG.md')
const l = CAMBIOS.split(/\r?\n/)
const fin = l.findIndex((x) => x.startsWith('## v26.12.19 '))
const ENTRADA = l.slice(l.findIndex((x) => x.startsWith('## v26.12.20 ')), fin).join('\n')

test('la .20 es la primera entrada y trae sus dos partes', () => {
  // 26.12.21: la .21 va arriba; la .20 sigue completa y justo debajo.
  assert.equal(CAMBIOS.match(/^## v26\.12\.(\d+) /m)[1], '21')
  assert.match(ENTRADA, /## v26\.12\.20 · [^\n]+\n\n\*\*Qué trae\*\*\n[\s\S]+?\*\*Qué tienes que hacer tú\*\*/)
  assert.doesNotMatch(ENTRADA, /## v26\.12\.1\d /)
})

test('cada frase que la entrada le enseña a decir está en la skill que la atiende', () => {
  const sinSaltos = (t) => t.replace(/\s+/g, ' ')
  const clase = sinSaltos(leer('.claude/skills/clase/SKILL.md')), diag = sinSaltos(leer('.claude/skills/diagnostico/SKILL.md'))
  const entrada = sinSaltos(ENTRADA)
  for (const [frase, skill] of [['¿cuál es mi paso de hoy?', clase], ['Nuri, ayúdame con la lección', clase], ['Nuri, ayúdame a reportar este error', diag]]) {
    assert.ok(entrada.toLowerCase().includes(frase.toLowerCase()), `la entrada no trae «${frase}»`)
    assert.ok(skill.toLowerCase().includes(frase.toLowerCase()), `ninguna skill atiende «${frase}»`)
  }
  assert.match(diag, /«Soporte Neurona»/)
  assert.match(leer('arbrain/cerebro/manuales/tu-cuenta-de-claude.md'), /\S/)
})

test('la entrada no nombra marcas ajenas ni rutas internas', () => {
  assert.doesNotMatch(ENTRADA, /arbrain|\.claude|clases\.json|Gemini|Anthropic|Daniel/i)
})
