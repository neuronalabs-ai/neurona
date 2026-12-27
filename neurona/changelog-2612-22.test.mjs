// 26.12.22: la entrada existe, va primero, dice qué hacer con los permisos de Mac y solo enseña frases que Nuri atiende.
//   node --test neurona/changelog-2612-22.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8')
const l = leer('CHANGELOG.md').split(/\r?\n/)
const ENTRADA = l.slice(l.findIndex((x) => x.startsWith('## v26.12.22 ')), l.findIndex((x) => x.startsWith('## v26.12.21 '))).join('\n')
const plano = (t) => t.replace(/\s+/g, ' ')

test('la .22 va arriba de la .21 y trae sus dos partes', () => {
  assert.match(ENTRADA, /^## v26\.12\.22 · [^\n]+\n\n\*\*Qué trae\*\*\n[\s\S]+?\*\*Qué tienes que hacer tú\*\*/)
  assert.doesNotMatch(ENTRADA, /## v26\.12\.21 /)
})

test('avisa de los permisos de Mac y del respaldo', () => {
  assert.match(plano(ENTRADA), /Accesibilidad y Grabación de pantalla/)
  assert.match(plano(ENTRADA), /guarda un respaldo/)
})

test('«con qué modelos» abre el manual de motores', () => {
  assert.match(ENTRADA, /¿con qué modelos puedo pensar\?/)
  assert.match(leer('.claude/hooks/intent-context.py'), /'que modelos'[\s\S]+?proveedores\.md/)
})

test('la entrada no nombra marcas ajenas ni rutas internas', () => {
  assert.doesNotMatch(ENTRADA, /arbrain|\.claude|Levy|Daniel|Codex/i)
})
