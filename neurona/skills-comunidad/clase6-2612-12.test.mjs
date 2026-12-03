// 26.12.12 (prueba de cliente, 3-dic, hallazgos 12 y 13): la clase 6 (actualizar).
//   12. Tras actualizar, Nuri decía «Hubo un error al reiniciar» con la versión nueva corriendo: al arrancar la nueva se
//       quitaba el programa de la anterior, con el Node que corría el reinicio, y el paso de la app moría
//       («(r.stdout + r.stderr).trim is not a function»). Ahora no se quita el programa en uso, el paso de la app usa
//       un Node que existe y, si la app no se pone al día, el reinicio no cuenta como fallido.
//   13. La clase 6 ya no le pregunta a la persona si tenía manos encendidas: lo sabe por la marca de la app de manos.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { casa, escribir, OBRA } from './comun.mjs'
import { comprobarManosTrasActualizar, leerTabla } from '../../.claude/skills/clase/clase.mjs'
import { programasAnteriores } from '../../arbrain/scripts/servidor/programa.mjs'
import { nodeParaHijos } from '../../arbrain/scripts/actualizar.mjs'

const leer = (r) => readFileSync(join(OBRA, r), 'utf8')

test('12 · al arrancar la versión nueva no se quita el programa cuyo Node corre este proceso', () => {
  const dir = '/datos/programa'
  const nombres = ['v26.12.10-darwin-arm64', 'v26.12.11-darwin-arm64', 'v26.12.9-darwin-arm64', 'otra-cosa']
  const destino = `${dir}/v26.12.11-darwin-arm64`
  assert.deepEqual(programasAnteriores(nombres, dir, destino, `${dir}/v26.12.10-darwin-arm64/node/node`), ['v26.12.9-darwin-arm64'])
  assert.deepEqual(programasAnteriores(nombres, dir, destino, '/opt/homebrew/bin/node'), ['v26.12.10-darwin-arm64', 'v26.12.9-darwin-arm64'])
  // Un nombre que empieza igual no cuenta como «dentro».
  assert.deepEqual(programasAnteriores(['v26.12.1-darwin-arm64'], dir, destino, `${dir}/v26.12.10-darwin-arm64/node/node`), ['v26.12.1-darwin-arm64'])
})

test('12 · el paso de la app usa un Node que existe', () => {
  const existe = (p) => p === '/datos/programa/v26.12.12-darwin-arm64/node/node'
  assert.equal(nodeParaHijos('26.12.12', { actual: '/viejo/node', dirProgramas: '/datos/programa', existe, plat: 'darwin-arm64' }), '/datos/programa/v26.12.12-darwin-arm64/node/node')
  assert.equal(nodeParaHijos('26.12.12', { actual: '/viejo/node', dirProgramas: '/datos/programa', existe: () => false, plat: 'darwin-arm64' }), 'node')
  assert.equal(nodeParaHijos('26.12.12', { actual: '/vivo/node', existe: (p) => p === '/vivo/node' }), '/vivo/node')
})

test('12 · el reinicio: la app que no se pone al día no marca fallo; la skill lo dice llano', () => {
  const a = leer('arbrain/scripts/actualizar.mjs')
  assert.doesNotMatch(a, /\(r\.stdout \+ r\.stderr\)\.trim/)
  assert.match(a, /app = 'no-se-pudo'/)
  assert.match(a, /APP: 'no-se-pudo', MOTIVO_APP/)
  const s = leer('.claude/skills/actualizar-arbrain/SKILL.md')
  assert.match(s, /`APP=no-se-pudo`/)
  assert.match(s, /No\s+digas «hubo un error al reiniciar» ni «no he comprobado»/)
})

test('13 · la clase 6 ya no pregunta por las manos: es una comprobación automática', () => {
  const c6 = leerTabla().clases.find((c) => c.n === 6)
  assert.ok(c6.comprobaciones.some((k) => k.tipo === 'auto' && k.id === 'manos-tras-actualizar'))
  assert.ok(!c6.comprobaciones.some((k) => k.tipo === 'pregunta'))
  assert.doesNotMatch(JSON.stringify(c6), /tenías manos|already had computer use/)
})

test('13 · manos-tras-actualizar: sin app, app de antes, app nueva y app cambiada', () => {
  const c = casa()
  escribir(join(c.raiz, 'VERSION'), '26.12.12\n')
  const firma = (cd) => () => cd
  assert.equal(comprobarManosTrasActualizar(c.raiz, c.home, firma('x')).estado, 'ok')
  escribir(join(c.home, 'Applications', 'Neurona Manos.app', 'Contents', 'Info.plist'), '<plist/>')
  assert.equal(comprobarManosTrasActualizar(c.raiz, c.home, firma('x')).estado, 'no_se_pudo')
  const marca = (etiqueta) => escribir(join(c.home, '.config', 'neurona', 'manos.json'), JSON.stringify({ etiqueta, cdhash: 'abc' }))
  marca('v26.12.10')
  const antes = comprobarManosTrasActualizar(c.raiz, c.home, firma('abc'))
  assert.equal(antes.estado, 'ok'); assert.match(antes.detalle, /no cambió.*conserva sus permisos/)
  marca('v26.12.12')
  const nueva = comprobarManosTrasActualizar(c.raiz, c.home, firma('abc'))
  assert.equal(nueva.estado, 'ok'); assert.match(nueva.detalle, /pedirá otra vez/)
  assert.equal(comprobarManosTrasActualizar(c.raiz, c.home, firma('otra')).estado, 'falta')
})
