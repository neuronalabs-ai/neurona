// 26.12.13 (decisión de producto, 3-dic 16:10): en la bienvenida, los permisos de «Neurona Voz» se leen y se piden uno por
// uno (con la frase de Nuri antes), sin tocar el binario: `--perms` y `--request` por `open`, con `--stdout` a un archivo.
//   node --test neurona/voz/motor-permisos-2612-13.test.mjs
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { crearVozMotor, leerSalidaPermisos } from './motor.mjs'

function modulo() {
  const dir = mkdtempSync(join(tmpdir(), 'voz-modulo-'))
  mkdirSync(join(dir, 'nucleo')); mkdirSync(join(dir, 'NeuronaVoz.app'))
  writeFileSync(join(dir, 'nucleo', 'arrancar.mjs'), '')
  return dir
}
const motor = (extra) => crearVozMotor({
  dirConfig: mkdtempSync(join(tmpdir(), 'voz-config-')), plataforma: 'darwin', node: () => process.execPath, llave: () => '',
  puertoWeb: () => 1, token: () => 'a'.repeat(64), env: { NEURONA_VOZ_DIR: extra.dir }, home: tmpdir(), lanzar: () => { throw new Error('no debía lanzar el núcleo') }, ...extra,
})

test('leerSalidaPermisos: la línea `perms` de la mini-app (la real, leída con open --stdout en esta Mac)', () => {
  assert.deepEqual(leerSalidaPermisos('{"speech":"granted","mic":"unknown","speechNeeded":false,"screen":"unknown","type":"perms"}\n'), { mic: 'unknown', speech: 'granted', speechNeeded: false })
  assert.deepEqual(leerSalidaPermisos('ruido\n{"type":"perms","mic":"granted","speech":"denied","speechNeeded":true}'), { mic: 'granted', speech: 'denied', speechNeeded: true })
  assert.equal(leerSalidaPermisos(''), null)
})

test('permisos-estado y pedir-permiso: leen y piden UNO a nombre de la mini-app, sin encender la voz', async () => {
  const dir = modulo(), pedidos = []
  const m = motor({ dir, leerPermisosMac: async (app) => (assert.equal(app, join(dir, 'NeuronaVoz.app')), { mic: 'unknown', speech: 'granted', speechNeeded: false }), pedirUnPermisoMac: (app, que) => pedidos.push([app, que]) })
  const [st, e] = await m.atenderControl({ metodo: 'POST', ruta: '/voz/permisos-estado', cuerpo: {} })
  assert.equal(st, 200); assert.equal(e.mic, 'unknown')
  const [st2, j] = await m.atenderControl({ metodo: 'POST', ruta: '/voz/pedir-permiso', cuerpo: { que: 'mic' } })
  assert.equal(st2, 200); assert.equal(j.pedido, true)
  assert.deepEqual(pedidos, [[join(dir, 'NeuronaVoz.app'), 'mic']])
  const [st3] = await m.atenderControl({ metodo: 'POST', ruta: '/voz/pedir-permiso', cuerpo: { que: 'camara' } })
  assert.equal(st3, 400)
  assert.equal(m.estado().encendida, false)
})
