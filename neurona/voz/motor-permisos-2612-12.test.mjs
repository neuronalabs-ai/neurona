// 26.12.12 (decisión de producto, 3-dic): la bienvenida pide los permisos de la voz sin llave y sin encenderla.
//   node --test neurona/voz/motor-permisos-2612-12.test.mjs
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { crearVozMotor } from './motor.mjs'

function modulo() {
  const dir = mkdtempSync(join(tmpdir(), 'voz-modulo-'))
  mkdirSync(join(dir, 'nucleo')); mkdirSync(join(dir, 'NeuronaVoz.app'))
  writeFileSync(join(dir, 'nucleo', 'arrancar.mjs'), '')
  return dir
}

test('pedir-permisos: la mini-app los pide a su nombre, sin llave, sin encender la voz y sin lanzar el núcleo', async () => {
  const pedidos = [], lanzados = []
  const dir = modulo()
  const motor = crearVozMotor({
    dirConfig: mkdtempSync(join(tmpdir(), 'voz-config-')), plataforma: 'darwin', node: () => process.execPath, llave: () => '',
    puertoWeb: () => 1, token: () => 'a'.repeat(64), env: { NEURONA_VOZ_DIR: dir }, home: tmpdir(),
    lanzar: (...a) => { lanzados.push(a) }, pedirPermisosMac: (app) => pedidos.push(app),
  })
  const [st, j] = await motor.atenderControl({ metodo: 'POST', ruta: '/voz/pedir-permisos', cuerpo: {} })
  assert.equal(st, 200)
  assert.equal(j.pedido, true)
  assert.deepEqual(pedidos, [join(dir, 'NeuronaVoz.app')])
  assert.equal(lanzados.length, 0)
  assert.equal(motor.estado().encendida, false)
})

test('pedir-permisos: sin módulo o fuera de Mac lo dice y no pide nada', async () => {
  for (const [plataforma, env] of [['darwin', { NEURONA_VOZ_DIR: join(tmpdir(), 'no-existe-voz-2612') }], ['win32', { NEURONA_VOZ_DIR: modulo() }]]) {
    const pedidos = []
    const motor = crearVozMotor({ dirConfig: mkdtempSync(join(tmpdir(), 'voz-config-')), plataforma, node: () => '', llave: () => '', puertoWeb: () => 1, token: () => 'a'.repeat(64), env, home: tmpdir(), pedirPermisosMac: (a) => pedidos.push(a) })
    const [st] = await motor.atenderControl({ metodo: 'POST', ruta: '/voz/pedir-permisos', cuerpo: {} })
    assert.equal(st, 409)
    assert.equal(pedidos.length, 0)
  }
})
