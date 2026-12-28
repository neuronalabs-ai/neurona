// 26.12.23: la entrada existe, va primero, cuenta lo de borrar y lo del navegador en Windows, y dice hasta dónde llega el
// freno sin prometer de más; el manual que Nuri abre trae los mismos límites.
//   node --test neurona/changelog-2612-23.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8')
const l = leer('CHANGELOG.md').split(/\r?\n/)
const desde = l.findIndex((x) => x.startsWith('## v26.12.23 ')), hasta = l.findIndex((x) => x.startsWith('## v26.12.22 '))
const ENTRADA = desde < 0 ? '' : l.slice(desde, hasta).join('\n')
const plano = (t) => t.replace(/\s+/g, ' ')

test('la .23 va arriba de la .22 y trae sus dos partes', () => {
  assert.ok(desde > 0 && desde < hasta)
  assert.match(ENTRADA, /^## v26\.12\.23 · [^\n]+\n\n\*\*Qué trae\*\*\n[\s\S]+?\*\*Qué tienes que hacer tú\*\*/)
})

test('dice el error, qué cambia al borrar y que lo pedido se sigue enviando', () => {
  assert.match(plano(ENTRADA), /fuera de tus carpetas/)
  assert.match(plano(ENTRADA), /Fue un error nuestro/)
  assert.match(plano(ENTRADA), /lo que le pides enviar sale directo/)
})

test('dice los límites y no promete que nunca se borra', () => {
  for (const x of [/programa guardado en un archivo/, /escribir encima/, /mover/, /respaldo/]) assert.match(plano(ENTRADA), x)
  assert.doesNotMatch(ENTRADA, /imposible|garantiza|nunca borra|al cien por ciento|100 ?%/i)
})

test('avisa que en Windows el navegador aparte pide entrar una vez', () => {
  assert.match(plano(ENTRADA), /Windows[^*]*ventana aparte/)
  assert.match(plano(ENTRADA.split('**Qué tienes que hacer tú**')[1] ?? ''), /Windows[^*]*entra[^*]*una vez/)
})

test('el manual trae los mismos límites, para que Nuri no prometa de más', () => {
  const m = plano(leer('arbrain/cerebro/manuales/tu-neurona.md').split('## Hasta dónde cuida el borrado')[1]?.split('\n## ')[0] ?? '')
  for (const x of [/programa guardado en un archivo/, /otro nombre/, /cifrad|codificad/, /encima/, /mover/, /otra vía/]) assert.match(m, x)
})

test('la entrada habla como dueño de negocio: sin comandos, marcas ajenas ni rutas internas', () => {
  assert.doesNotMatch(ENTRADA, /arbrain|\.claude|Levy|Daniel|Codex|PowerShell|Remove-Item|Bash|Python|Node|script|`/i)
})
