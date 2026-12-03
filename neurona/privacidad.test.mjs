import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { buscar, revisarAdjunto, revisarCarpeta } from './privacidad.mjs'

// La ruta se arma por partes: el candado del repo público frena cualquier «/Users/<letra>» escrito tal cual.
const U = '/Us' + 'ers/'
const P = [{ que: 'dato personal (lista privada)', texto: 'Ñandú Ejemplar' }, { que: 'usuario de esta Mac', texto: 'cuentaprueba' }]

test('buscar: /Users/<nombre> frena salvo los de terceros', () => {
  assert.deepEqual(buscar(`panic at ${U}ana-ejemplo/.cargo/registry/src/x.rs`, []), [{ que: 'ruta /Users/<nombre>', muestra: `${U}ana-ejemplo` }])
  assert.deepEqual(buscar(`${U}runner/work y ${U}admin/build y ${U} y ${U}...`, []), [])
})

test('buscar: datos prohibidos sin distinguir mayúsculas (ASCII), también UTF-8 dentro de un binario', () => {
  const bin = Buffer.concat([Buffer.from([0, 1, 2]), Buffer.from('xx Ñandú EJEMPLAR yy CuentaPrueba', 'utf8'), Buffer.from([255])])
  assert.deepEqual(buscar(bin, P).map((h) => h.que).sort(), ['dato personal (lista privada)', 'usuario de esta Mac'])
  assert.deepEqual(buscar('nada que ver', P), [])
})

test('revisarCarpeta y revisarAdjunto: contenido, nombres, enlaces y .tar.gz', () => {
  const d = mkdtempSync(join(tmpdir(), 'privacidad-prueba-'))
  try {
    const c = join(d, 'app')
    mkdirSync(join(c, 'bin'), { recursive: true })
    writeFileSync(join(c, 'limpio.js'), 'console.log(1)')
    writeFileSync(join(c, 'cuentaprueba.txt'), 'nombre del archivo')
    symlinkSync(`${U}ana-ejemplo/x`, join(c, 'bin', 'enlace'))
    const h = revisarCarpeta(c, P)
    assert.ok(h.some((x) => x.archivo === 'cuentaprueba.txt' && x.que === 'usuario de esta Mac'))
    assert.ok(h.some((x) => x.archivo === join('bin', 'enlace') && x.muestra === `${U}ana-ejemplo`))
    assert.ok(!h.some((x) => x.archivo === 'limpio.js'))
    execFileSync('tar', ['-czf', join(d, 'a.tar.gz'), '-C', c, '.'])
    assert.equal(revisarAdjunto(join(d, 'a.tar.gz'), P).length, h.length)
  } finally {
    rmSync(d, { recursive: true, force: true })
  }
})
