// 26.12.17 (ronda 9 de clientes de prueba, observaciones): en una casa en inglés las dos páginas que Neurona siembra en
// el lienzo salían en español; Nuri le dijo «Tranquilo» a Ana sin saber su género; y a la clienta que escribió de usted
// («Antes de contarle nada…») le dio el párrafo de privacidad de tú en su primer mensaje.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')
const DIR = 'arbrain/scripts/servidor/lienzos'

test('lienzos de inicio: cada uno trae su versión en inglés, sin español ni otra marca', () => {
  const archivos = readdirSync(new URL(`../../../${DIR}`, import.meta.url)).filter((f) => f.endsWith('.json'))
  assert.equal(archivos.length, 2)
  const nombres: string[] = []
  for (const f of archivos) {
    const p = JSON.parse(raiz(`${DIR}/${f}`))
    assert.ok(p.en?.nombre && p.en?.spec, `${f} sin «en»`)
    assert.equal(p.en.spec.title, p.en.nombre)
    assert.equal(p.en.regionId, undefined, 'la región es la misma en los dos idiomas')
    const en = JSON.stringify(p.en)
    for (const es of ['Semana', 'Objetivo', 'Meta de', 'Mes ', 'Revisión', 'Dile', 'agenda"']) assert.ok(!en.includes(es), `${f}: «${es}» en inglés`)
    assert.doesNotMatch(JSON.stringify(p), /Levy|Arbrain/)
    nombres.push(p.en.nombre)
  }
  assert.deepEqual(nombres.sort(), ['12-week calendar', 'My plan · month, week and day'])
})

test('lienzos de inicio: el servidor usa la versión en inglés en una casa en inglés', () => {
  const s = raiz('arbrain/scripts/servidor.mjs')
  assert.match(s, /if \(idioma\(\) === 'en' && p\.en\) p = \{ \.\.\.p, \.\.\.p\.en \}/)
})

test('el contrato: trato de usted aunque no diga «usted», y sin género hasta que lo diga', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.match(c, /usted todo el chat desde tu primera respuesta/)
  assert.match(c, /Te habla de usted aunque no escriba «usted» si te trata así/)
  assert.match(c, /ni «Tranquilo» ni «Tranquila» \(di «No te preocupes» o «No se preocupe»\)/)
  assert.match(c, /su nombre no basta/)
  assert.match(c, /si en ese mensaje te trata de usted, .*va el de usted, aunque sea su primer mensaje/)
})
