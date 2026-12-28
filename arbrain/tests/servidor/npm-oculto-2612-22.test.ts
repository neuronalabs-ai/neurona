// 26.12.22 en Windows: al compilar aquí, `npm ci` abría una ventana negra encima de Neurona; cerrarla cortaba la instalación.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('lo que servidor.mjs corre y espera (npm, next build, daemon) no abre consola en Windows', () => {
  const s = readFileSync(new URL('../../scripts/servidor.mjs', import.meta.url), 'utf8')
  const correr = s.slice(s.indexOf('function correr('), s.indexOf('function correrNpm('))
  assert.match(correr, /spawnSync\(cmd, args, \{[^}]*windowsHide: true[^}]*\}\)/)
  assert.match(s.slice(s.indexOf('function correrNpm(')).split('\n}')[0], /return correr\(/)
})
