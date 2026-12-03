// D3a (26.12.5, clientes de mentira): con la app en inglés, la clase 6 citaba «NO VERIFICADO» y «NO SE PUDO» porque
// actualizar.mjs y verificar.py solo los escribían en español. Ahora el rótulo sale en el idioma de la instalación.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const ARBRAIN = resolve(import.meta.dirname, '..', '..')
const correr = (cmd: string, args: string[], cwd: string, idioma: string) =>
  spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ARBRAIN_IDIOMA: idioma } })

test('actualizar.mjs: el rótulo del error sale en inglés con la instalación en inglés y en español si no', () => {
  // «aplicar» sin etiqueta se detiene antes de tocar nada (ENTORNO).
  const en = correr(process.execPath, [join(ARBRAIN, 'scripts', 'actualizar.mjs'), 'aplicar'], ARBRAIN, 'en')
  assert.match(en.stdout, /^COULD NOT: /m, en.stdout)
  assert.doesNotMatch(en.stdout, /NO SE PUDO/)
  assert.match(en.stdout, /^ESTADO=ENTORNO$/m)
  const es = correr(process.execPath, [join(ARBRAIN, 'scripts', 'actualizar.mjs'), 'aplicar'], ARBRAIN, 'es')
  assert.match(es.stdout, /^NO SE PUDO: /m, es.stdout)
})

test('verificar.py: «COULD NOT VERIFY» en inglés, «NO SE PUDO VERIFICAR» en español (fuera de una carpeta de git)', () => {
  const fuera = realpathSync(mkdtempSync(join(tmpdir(), 'verificar-idioma-')))
  const script = join(ARBRAIN, '..', '.claude', 'skills', 'actualizar-arbrain', 'verificar.py')
  const en = correr('python3', [script, '--sin-fetch'], fuera, 'en')
  assert.match(en.stdout, /^COULD NOT VERIFY: /m, en.stdout + en.stderr)
  assert.match(en.stdout, /^ESTADO=ENTORNO$/m)
  assert.match(correr('python3', [script, '--sin-fetch'], fuera, 'es').stdout, /^NO SE PUDO VERIFICAR: /m)
})
