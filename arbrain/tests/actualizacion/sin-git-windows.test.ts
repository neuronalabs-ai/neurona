// 26.12.22 en Windows de verdad: sin Git, «actualiza Neurona» contestaba «no encuentro git (spawnSync git ENOENT)» y ahí
// se quedaba la persona. Ahora dice qué falta y el paso exacto, en su idioma; y si Git se acaba de instalar, lo encuentra
// aunque el proceso haya heredado el PATH de antes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ARBRAIN = resolve(import.meta.dirname, '..', '..')
const SCRIPT = pathToFileURL(resolve(ARBRAIN, 'scripts', 'actualizar.mjs')).href

/** Corre `git` del actualizador en un proceso sin Git en el PATH, como si fuera ese sistema. */
const sinGit = (plataforma: string, idioma: string) => {
  const codigo = `const m = await import(${JSON.stringify(SCRIPT)}); try { m.git(['--version'], { plataforma: ${JSON.stringify(plataforma)} }) } catch (e) { console.log(JSON.stringify({ estado: e.estado, mensaje: e.message, claves: e.claves })) }`
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', codigo], { encoding: 'utf8', env: { ...process.env, PATH: '/no-existe', ARBRAIN_IDIOMA: idioma } })
  assert.ok(r.stdout.trim(), r.stderr)
  return JSON.parse(r.stdout) as { estado: string; mensaje: string; claves: Record<string, string> }
}

test('Windows sin Git: dice qué falta y qué hacer, en español y en inglés, sin el error crudo', () => {
  const es = sinGit('win32', 'es')
  assert.equal(es.estado, 'ENTORNO')
  assert.equal(es.claves.MOTIVO, 'falta-git')
  assert.match(es.mensaje, /le falta Git/)
  assert.match(es.mensaje, /Instalar-Neurona\.exe de https:\/\/neuronalabs\.ai\/descargar/)
  assert.match(es.mensaje, /«actualiza Neurona»/)
  const en = sinGit('win32', 'en')
  assert.match(en.mensaje, /Git is missing/)
  assert.match(en.mensaje, /https:\/\/neuronalabs\.ai\/descargar/)
  assert.match(en.mensaje, /«update Neurona»/)
  for (const m of [es.mensaje, en.mensaje]) assert.doesNotMatch(m, /ENOENT|spawnSync|\n/)
})

test('Windows sin Git: dice qué pasa si la persona no es administradora', () => {
  assert.match(sinGit('win32', 'es').mensaje, /contraseña[^.]*administra/)
  assert.match(sinGit('win32', 'en').mensaje, /password[^.]*manages/)
})

test('en Mac y Linux el aviso no manda al instalador de Windows', () => {
  assert.doesNotMatch(sinGit('darwin', 'es').mensaje, /\.exe/)
})

test('Git recién instalado: se agrega su carpeta al PATH heredado, al final y solo en Windows', async () => {
  const { conGitWindows } = await import(SCRIPT)
  const env = { Path: 'C:\\Windows', LOCALAPPDATA: 'C:\\Users\\Fulano de Tal\\AppData\\Local' }
  const cmd = 'C:\\Users\\Fulano de Tal\\AppData\\Local\\Programs\\Git\\cmd'
  const existe = (r: string) => r.replaceAll('/', '\\') === `${cmd}\\git.exe`
  assert.equal(conGitWindows(env, 'win32', existe).Path, `C:\\Windows;${cmd}`)
  assert.deepEqual(conGitWindows(env, 'win32', () => false), env)
  assert.deepEqual(conGitWindows(env, 'darwin', existe), env)
})

test('la skill: con MOTIVO=falta-git se dan los pasos, no se manda al grupo', () => {
  assert.match(readFileSync(resolve(ARBRAIN, '..', '.claude/skills/actualizar-arbrain/SKILL.md'), 'utf8'), /MOTIVO=falta-git/)
})
