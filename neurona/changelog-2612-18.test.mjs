// 26.12.18: el CHANGELOG no traía la .16 ni la .17, y al actualizar (`actualizar.mjs › novedades`) se enseñaba como
// novedad lo de la .15. Cada versión del mes tiene su entrada, en orden, y lo nuevo desde la .16 o la .17 es solo lo suyo.
//   node --test neurona/changelog-2612-18.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const CAMBIOS = readFileSync(join(RAIZ, 'CHANGELOG.md'), 'utf8')
const VERSION = readFileSync(join(RAIZ, 'VERSION'), 'utf8').trim()
const entradas = [...CAMBIOS.matchAll(/^## v26\.12\.(\d+) /gm)].map((m) => Number(m[1]))

/** Lo mismo que `novedades()` de actualizar.mjs: del principio hasta la entrada de la versión instalada. */
const novedades = (actual) => {
  const l = CAMBIOS.split(/\r?\n/)
  const fin = l.findIndex((x) => x.startsWith(`## v${actual} `))
  return l.slice(0, fin > 0 ? fin : 80).join('\n')
}

test('una entrada por versión del mes, en orden y sin huecos, hasta la que se publica', () => {
  const n = Math.max(...entradas)
  assert.deepEqual(entradas.slice(0, n), Array.from({ length: n }, (_, k) => n - k))
  assert.ok(n >= Number(VERSION.split('.')[2]), `VERSION ${VERSION} sin entrada`)
  assert.ok(n >= 18)
  for (const v of [16, 17, 18]) assert.match(CAMBIOS, new RegExp(`## v26\\.12\\.${v} · [^\\n]+\\n\\n\\*\\*Qué trae\\*\\*\\n[\\s\\S]+?\\*\\*Qué tienes que hacer tú\\*\\*`), `v26.12.${v}`)
})

test('al actualizar desde la .16 o la .17 solo se enseña lo nuevo', () => {
  const desde17 = novedades('26.12.17')
  assert.match(desde17, /## v26\.12\.18 /)
  assert.doesNotMatch(desde17, /## v26\.12\.1[0-7] /)
  const desde16 = novedades('26.12.16')
  assert.match(desde16, /## v26\.12\.17 /)
  assert.doesNotMatch(desde16, /## v26\.12\.1[0-6] /)
})
