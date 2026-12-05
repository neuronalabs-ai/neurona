/**
 * 26.12.17 (ronda 11): una casa en inglés que ya existía conserva «Mi plan · mes, semana y día» y «Calendario de 12
 * semanas» en español. Al arrancar se renombran; el contenido solo se redibuja en inglés si sigue siendo el de la siembra.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { porTraducir, sigueSembrada, textosDeElementos } from '../../scripts/servidor/lienzos-idioma.mjs'

const DIR = join(import.meta.dirname, '..', '..', 'scripts', 'servidor', 'lienzos')
const lienzos = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')))
const plan = lienzos.find((l) => l.regionId === 'mi-plan')
const doce = lienzos.find((l) => l.regionId === 'doce-semanas')

/** Lo que deja el compilador: una caja por nodo con sus textos ligados y las aristas con su etiqueta. */
const pintar = (spec: { nodes: Array<Record<string, unknown>>; edges?: Array<Record<string, unknown>> }) => [
  ...spec.nodes.map((n) => ({ id: `r:${n.id}`, type: 'shape', text: [n.title, n.caption, ...((n.items as string[]) ?? [])]
    .filter(Boolean).map((t) => ({ kind: 'item', text: t, lines: [t] })) })),
  ...(spec.edges ?? []).filter((e) => e.label).map((e, i) => ({ id: `c${i}`, type: 'connector', label: e.label })),
]

test('las dos páginas de inicio traen su nombre y su contenido en inglés', () => {
  assert.equal(plan.en.nombre, 'My plan · month, week and day')
  assert.equal(doce.en.nombre, '12-week calendar')
  assert.ok(plan.en.spec?.nodes?.length && doce.en.spec?.nodes?.length)
})

test('porTraducir: solo las páginas con el nombre español, sin su gemela inglesa y una sola vez', () => {
  const paginas = [{ id: 'a', nombre: plan.nombre }, { id: 'b', nombre: doce.nombre }, { id: 'c', nombre: 'Clientes' }]
  // En el orden de los archivos de la siembra (calendario-12-semanas.json, mi-plan.json).
  assert.deepEqual(porTraducir({ paginas, lienzos }).map((x) => [x.paginaId, x.a]), [['b', '12-week calendar'], ['a', 'My plan · month, week and day']])
  assert.deepEqual(porTraducir({ paginas, lienzos, traducidos: ['mi-plan', 'doce-semanas'] }), [])
  // Una casa nueva en inglés (ya nacen en inglés) o una página que la persona borró: nada que hacer.
  assert.deepEqual(porTraducir({ paginas: [{ id: 'x', nombre: plan.en.nombre }, { id: 'y', nombre: doce.en.nombre }], lienzos }), [])
  assert.deepEqual(porTraducir({ paginas: [{ id: 'c', nombre: 'Clientes' }], lienzos }), [])
  // Si ya hay una con el nombre inglés, la española no se renombra encima (quedarían dos iguales).
  assert.deepEqual(porTraducir({ paginas: [{ id: 'a', nombre: plan.nombre }, { id: 'z', nombre: plan.en.nombre }], lienzos }), [])
})

test('sigueSembrada: lo recién sembrado sí; con su plan o algo escrito a mano, no (no se toca lo suyo)', () => {
  for (const l of [plan, doce]) {
    const sembrada = pintar(l.spec)
    assert.ok(textosDeElementos(sembrada).length > 3)
    assert.equal(sigueSembrada(sembrada, l.spec), true, l.nombre)
    assert.equal(sigueSembrada([...sembrada, { id: 'mano', type: 'text', text: 'Llamar a Ortiz el jueves' }], l.spec), false)
    const conPlan = pintar({ ...l.spec, nodes: l.spec.nodes.map((n: Record<string, unknown>, i: number) => (i === 0 ? { ...n, title: 'Meta de diciembre: 40 alumnos' } : n)) })
    assert.equal(sigueSembrada(conPlan, l.spec), false)
  }
  assert.equal(sigueSembrada([], plan.spec), true)
})

test('el servidor renombra con el mismo contenido y baseVersion, y anota la traducción para no repetirla', () => {
  const s = readFileSync(join(import.meta.dirname, '..', '..', 'scripts', 'servidor.mjs'), 'utf8')
  const f = s.slice(s.indexOf('async function sembrarLienzos'), s.indexOf('async function empaquetar'))
  assert.match(f, /porTraducir\(\{ paginas, lienzos, traducidos \}\)/)
  assert.match(f, /metodo: 'PUT'[\s\S]{0,200}elements: pag\.elements[\s\S]{0,120}nombre: x\.a, baseVersion: pag\.version/)
  assert.match(f, /if \(sigueSembrada\(pag\.elements \?\? \[\], l\.spec\)\)/)
  assert.match(f, /traducidos\.length \? \{ traducidos \}/)
})
