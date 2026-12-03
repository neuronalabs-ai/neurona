import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { asegurarNombreEnMemoria, conNombre, MARCA_NOMBRE } from '../../src/features/primer-arranque/lib/nombre-memoria'

const SEMILLA = path.join(__dirname, '..', '..', 'cerebro', 'semilla', '.claude', 'memory', 'MEMORY.md')

test('el nombre de la bienvenida queda bajo «Quién es» de la memoria de la semilla, una sola vez', () => {
  const raiz = mkdtempSync(path.join(tmpdir(), 'nombre-'))
  mkdirSync(path.join(raiz, '.claude', 'memory'), { recursive: true })
  const ruta = path.join(raiz, '.claude', 'memory', 'MEMORY.md')
  copyFileSync(SEMILLA, ruta)
  assert.equal(asegurarNombreEnMemoria('Dedo', raiz), true)
  const t = readFileSync(ruta, 'utf8')
  assert.match(t, /## Quién es\n\n- Se llama Dedo \(lo dio en la bienvenida/)
  assert.equal(asegurarNombreEnMemoria('Dedo', raiz), false, 'idempotente')
  assert.equal(asegurarNombreEnMemoria('María José', raiz), true)
  const t2 = readFileSync(ruta, 'utf8')
  assert.equal(t2.split(MARCA_NOMBRE).length - 1, 1)
  assert.match(t2, /Se llama María José/)
  assert.doesNotMatch(t2, /Dedo/)
})

test('sin memoria, sin nombre o con nombre raro: no rompe nada', () => {
  assert.equal(asegurarNombreEnMemoria('Dedo', null), false)
  assert.equal(asegurarNombreEnMemoria('', mkdtempSync(path.join(tmpdir(), 'n-'))), false)
  assert.match(conNombre('# Memoria\n', 'A <b>\nB'), /Se llama A b B/)
  const raiz = mkdtempSync(path.join(tmpdir(), 'nombre-'))
  mkdirSync(path.join(raiz, '.claude', 'memory'), { recursive: true })
  writeFileSync(path.join(raiz, '.claude', 'memory', 'MEMORY.md'), '# Memoria\n')
  assert.equal(asegurarNombreEnMemoria('Dedo', raiz), true)
  assert.match(readFileSync(path.join(raiz, '.claude', 'memory', 'MEMORY.md'), 'utf8'), /## Quién es\n\n- Se llama Dedo/)
})
