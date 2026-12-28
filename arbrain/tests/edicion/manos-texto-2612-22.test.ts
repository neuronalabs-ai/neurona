// 26.12.22 en Windows: en una instalación nueva las manos vienen encendidas (decisión del dueño, 14 dic 2026) y Ajustes
// decía «Viene apagado» en cuanto la persona salía de Autónomo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { explicacionComputerUse } from '../../src/features/permisos/lib/disponibilidad'

const leer = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')

test('Ajustes no dice que las manos vienen apagadas, en ningún sistema ni modo, y la frase existe en inglés', () => {
  for (const p of ['darwin', 'win32', 'linux']) for (const autonomo of [true, false]) assert.doesNotMatch(explicacionComputerUse(p, autonomo), /viene apagado/i, `${p} ${autonomo}`)
  const e = explicacionComputerUse('win32')
  assert.match(e, /Viene encendido con el modo Autónomo/)
  assert.match(e, /se apaga cada vez que cierras Arbrain/)
  const en = JSON.parse(leer('server/src/i18n/en.json')) as Record<string, string>
  const frase = Object.keys(en).find((k) => k.startsWith('Viene encendido con el modo Autónomo'))
  assert.ok(frase && e.includes(frase))
  assert.match(en[frase], /^It comes on with Autonomous mode/)
})

test('las habilidades que lee Nuri dicen lo mismo: vienen encendidas con Autónomo', () => {
  for (const r of ['artificial-brain/references/app/SKILL.md', 'artificial-brain/references/tecnica.md', 'voz-en-vivo/SKILL.md']) {
    assert.doesNotMatch(leer(`../.claude/skills/${r}`), /(apagado|nacen apagadas) en cada apertura/, r)
  }
})
