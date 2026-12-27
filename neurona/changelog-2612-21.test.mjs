// 26.12.21 (v0.2.32 del autor + bienvenida de 3 pasos): la entrada existe, avisa que se vuelven a aceptar los
// textos y que manos y ojos vienen encendidos, y solo enseña frases que Nuri de verdad atiende.
//   node --test neurona/changelog-2612-21.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8')
const CAMBIOS = leer('CHANGELOG.md')
const l = CAMBIOS.split(/\r?\n/)
const ENTRADA = l.slice(l.findIndex((x) => x.startsWith('## v26.12.21 ')), l.findIndex((x) => x.startsWith('## v26.12.20 '))).join('\n')
const plano = (t) => t.replace(/\s+/g, ' ')

test('la .21 conserva sus dos partes', () => {
  assert.ok(l.findIndex((x) => x.startsWith('## v26.12.21 ')) < l.findIndex((x) => x.startsWith('## v26.12.20 ')))
  assert.match(ENTRADA, /## v26\.12\.21 · [^\n]+\n\n\*\*Qué trae\*\*\n[\s\S]+?\*\*Qué tienes que hacer tú\*\*/)
})

test('avisa que se vuelven a aceptar los textos y que empieza en Autónomo con manos y ojos encendidos', () => {
  const e = plano(ENTRADA)
  assert.match(e, /te pide aceptar otra vez los textos/)
  assert.match(e, /Autónomo y con manos y ojos encendidos/)
})

test('cada frase que enseña a decir está en la skill que la atiende', () => {
  const e = plano(ENTRADA).toLowerCase()
  for (const [frase, skill] of [['Arma mi guion de ventas', 'llamada-de-venta'], ['cierra mi mes', 'finance-os'], ['conóceme', 'memory-manager'], ['guárdalo como memoria estrella', 'memory-manager']]) {
    assert.ok(e.includes(frase.toLowerCase()), `la entrada no trae «${frase}»`)
    assert.ok(plano(leer(`.claude/skills/${skill}/SKILL.md`)).toLowerCase().includes(frase.toLowerCase()), `${skill} no atiende «${frase}»`)
  }
})

test('la entrada no nombra marcas ajenas ni rutas internas', () => {
  assert.doesNotMatch(ENTRADA, /arbrain|\.claude|Levy|Daniel|Codex/i)
})
