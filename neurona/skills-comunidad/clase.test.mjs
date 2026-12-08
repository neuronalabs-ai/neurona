import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { casa, correr, escribir, SKILL } from './comun.mjs'
import { enlaceDe, leerTabla, siguiente } from '../../.claude/skills/clase/clase.mjs'

const CLASE = SKILL('clase', 'clase.mjs')

test('la tabla tiene 11 clases, en orden, con títulos en los dos idiomas y sin nombres ajenos a la marca', () => {
  const t = leerTabla()
  assert.equal(t.clases.length, 11)
  for (const c of t.clases) {
    assert.ok(c.titulo.es && c.titulo.en, `clase ${c.n} sin título en algún idioma`)
    assert.ok(['lista', 'beta', 'pronto'].includes(c.estado))
    for (const k of c.comprobaciones) if (k.tipo !== 'auto') assert.ok(k.es && k.en || k.tipo === 'skill' && k.id, `clase ${c.n}: comprobación sin texto en los dos idiomas`)
  }
  assert.deepEqual(t.clases.filter((c) => c.opcional).map((c) => c.n), [9, 10, 11]) // 10 opcional desde el 2-dic
  const visible = JSON.stringify(t.clases.map((c) => [c.titulo, c.comprobaciones, c.nota]))
  assert.doesNotMatch(visible, /arbrain|levy|daniel/i)
})

test('enlaces: cada clase a su lección en el idioma del dueño; sin lección publicada, al curso', () => {
  const t = leerTabla()
  assert.equal(enlaceDe(t, 1, 'es').enlace, 'https://comunidad.neuronalabs.ai/classroom/6e657572-6f6e-4a00-8000-0000000b0001?lesson=6e657572-6f6e-4a00-8000-0000000b0011')
  assert.equal(enlaceDe(t, 10, 'en').enlace, 'https://comunidad.neuronalabs.ai/classroom/6e657572-6f6e-4a00-8000-0000000e0001?lesson=6e657572-6f6e-4a00-8000-0000000e0020')
  assert.equal(enlaceDe(t, 11, 'es').tipo, 'leccion')
  const t2 = structuredClone(t)
  t2.clases[2].publicada = { es: false, en: false }
  assert.equal(enlaceDe(t2, 3, 'en').tipo, 'curso')
  t2.clases[3].publicada = { es: true, en: false }; t2.comunidad.curso_en = null
  assert.equal(enlaceDe(t2, 4, 'en').tipo, 'leccion-es')
})

test('la siguiente: primero las base tomables (lista o beta); luego las opcionales; nunca las «pronto» ni desinstalar', () => {
  const t = leerTabla()
  assert.equal(siguiente(t, { hechas: {} }).n, 1)
  assert.equal(siguiente(t, { hechas: { 1: 'x', 2: 'x' } }).n, 3)
  // 26.12.11: 4 y 5 listas, 7 y 9 beta: todas se pueden tomar y salen en orden.
  assert.equal(siguiente(t, { hechas: { 1: 'x', 2: 'x', 3: 'x' } }).n, 4)
  assert.equal(siguiente(t, { hechas: { 1: 'x', 2: 'x', 3: 'x', 4: 'x', 5: 'x', 6: 'x' } }).n, 7)
  assert.equal(siguiente(t, { hechas: { 1: 'x', 2: 'x', 3: 'x', 4: 'x', 5: 'x', 6: 'x', 7: 'x', 8: 'x' } }).n, 9)
  assert.equal(siguiente(t, { hechas: { 1: 'x', 2: 'x', 3: 'x', 4: 'x', 5: 'x', 6: 'x', 7: 'x', 8: 'x', 9: 'x' } }).n, 10)
  assert.equal(siguiente(t, { hechas: { 1: 'x', 2: 'x', 3: 'x', 4: 'x', 5: 'x', 6: 'x', 7: 'x', 8: 'x', 9: 'x', 10: 'x' } }), null)
  // Una «pronto» se salta.
  const t2 = structuredClone(t)
  t2.clases.find((c) => c.n === 7).estado = 'pronto'
  assert.equal(siguiente(t2, { hechas: { 1: 'x', 2: 'x', 3: 'x', 4: 'x', 5: 'x', 6: 'x' } }).n, 8)
})

test('clase 2 de punta a punta: comprobar falla con el retrato vacío, pasa lleno; marcar guarda el avance y da la siguiente', () => {
  const c = casa()
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), '<!-- arbrain:retrato pendiente -->\n# Retrato\n\n_Pendiente. Lo llena contigo._\n')
  escribir(join(c.datos, 'web/primer-arranque.json'), JSON.stringify({ completado: '2026-12-01', tour: { version: 3, vistos: ['a', 'b'], fecha: 'x', curso: null } }))

  let r = correr(CLASE, ['comprobar', '2'], c)
  assert.equal(r.k.ESTADO, 'FALTA')
  assert.match(r.k.AUTO_1, /^retrato\|falta/)
  assert.match(r.k.AUTO_2, /^tour\|ok/)
  assert.match(r.k.CONTIGO_3, /^prueba\|Pregúntame/)

  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), '# Retrato\n\n## Quién es\nAna, repostera en Mérida.\nVende pasteles por pedido.\nQuiere duplicar ventas en 2027.\n')
  r = correr(CLASE, ['comprobar', '2', '--idioma', 'en'], c)
  assert.equal(r.k.ESTADO, 'CONTIGO')
  assert.match(r.k.CONTIGO_3, /what do you know about me/)

  r = correr(CLASE, ['marcar', '2'], c)
  assert.equal(r.k.ESTADO, 'OK')
  assert.match(r.k.SIGUIENTE, /^1\|/)
  const av = JSON.parse(readFileSync(join(c.raiz, '.claude/memory/clases.json'), 'utf8'))
  assert.ok(av.hechas['2'])

  r = correr(CLASE, ['ver', '--idioma', 'en'], c)
  assert.equal(r.k.HECHAS, '2')
  assert.equal(r.k.SIGUIENTE, '1')
  assert.match(r.k.CLASE_9, /^falta\|beta\|opcional\|Backup to your GitHub/)
})

test('ficha de una clase «beta» y de la 11 (la nota dice que no la da Nuri)', () => {
  const c = casa()
  let r = correr(CLASE, ['ficha', '7'], c)
  assert.equal(r.k.ESTADO, 'beta')
  r = correr(CLASE, ['ficha', '3', '--idioma', 'en'], c)
  // 26.12.19: la 3 ya tiene manual propio; la ficha lo nombra y ya no trae pasos.
  assert.match(r.k.ABRE, /tu-cuenta-de-claude\.md/)
  assert.equal(r.k.PASO_1, undefined)
  // 26.12.10: la siguiente de la ficha es la que de verdad toca (sin copia instalada en esta casa, la 1), no la 4 «pronto».
  assert.match(r.k.SIGUIENTE_ENLACE, /e0011$/)
  r = correr(CLASE, ['ficha', '11', '--idioma', 'en'], c)
  assert.match(r.k.NOTA, /I don't run this class/)
  // 26.12.10: la siguiente es la que falta de verdad (en esta casa sin copia instalada, la 1), no «la 12».
  assert.match(r.k.SIGUIENTE, /^1\|/)
  r = correr(CLASE, ['ficha', '12'], c)
  assert.equal(r.k.ESTADO, 'NO_EXISTE')
  assert.equal(r.status, 2)
})

test('la clase 10 se da por comprobada solo con un diagnóstico de hoy, limpio', () => {
  const c = casa()
  let r = correr(CLASE, ['comprobar', '10'], c)
  assert.match(r.k.AUTO_1, /^diagnostico\|falta/)
  const d = correr(SKILL('diagnostico', 'armar.mjs'), [], c)
  assert.equal(d.k.ESTADO, 'LISTO')
  r = correr(CLASE, ['comprobar', '10'], c)
  assert.match(r.k.AUTO_1, /^diagnostico\|ok/)
})

test('lo que sabe Nuri: la tabla de clases de CLAUDE.md dice lo mismo que clases.json, y la 8 es solo Google', () => {
  const t = leerTabla()
  const claude = readFileSync(new URL('../../CLAUDE.md', import.meta.url), 'utf8')
  const linea = (palabra) => claude.split('\n').find((l) => l.startsWith(`- ${palabra}: `)) ?? ''
  const enLinea = (l) => [...l.matchAll(/(\d+) ([^·]+?)(?= ·|\.$|$)/g)].map((m) => Number(m[1])).sort((a, b) => a - b)
  // La línea «Listas» y la de «Pronto» pueden seguir en el renglón de abajo (sangría de dos espacios).
  const bloque = (palabra) => { const ls = claude.split('\n'); const i = ls.indexOf(linea(palabra)); return i < 0 ? '' : [ls[i], ...ls.slice(i + 1).filter((l, k, arr) => arr.slice(0, k + 1).every((x) => x.startsWith('  ')))].join(' ') }
  const listas = t.clases.filter((c) => c.estado === 'lista').map((c) => c.n)
  const beta = t.clases.filter((c) => c.estado === 'beta').map((c) => c.n)
  const pronto = t.clases.filter((c) => c.estado === 'pronto').map((c) => c.n)
  assert.deepEqual(enLinea(bloque('Listas')), listas, 'CLAUDE.md › Listas')
  assert.deepEqual(enLinea(bloque('Beta')), beta, 'CLAUDE.md › Beta')
  assert.deepEqual(enLinea(bloque('Pronto')), pronto, 'CLAUDE.md › Pronto')
  for (const c of t.clases) assert.ok(bloque({ lista: 'Listas', beta: 'Beta', pronto: 'Pronto' }[c.estado]).replace(/\s+/g, ' ').includes(`${c.n} ${c.titulo.es}`), `CLAUDE.md sin el título de la clase ${c.n}`)
  const ocho = t.clases.find((c) => c.n === 8)
  assert.doesNotMatch(JSON.stringify([ocho.abre, ocho.temas]), /icloud/i)
})

test('lo que sabe Nuri: contrato de 26.12.5 (privacidad, modos reales, quitar Neurona) y nada retirado', () => {
  const claude = readFileSync(new URL('../../CLAUDE.md', import.meta.url), 'utf8').replace(/\s+/g, ' ')
  assert.ok(claude.includes('«Tu Neurona vive en tu Mac: tu memoria, tus notas y tus conversaciones son archivos tuyos, en tu computadora. Para pensar, Nuri le manda a tu cuenta de Claude lo que le escribes y lo que lee para ayudarte. Si usas el dictado, el audio va a Groq con tu llave; si usas la voz en vivo, va a Google con tu llave de Gemini. Si conectas tu correo y tu calendario, Nuri los lee y escribe en tu cuenta de Google. Tú decides qué conectas.»'), 'párrafo de privacidad del contrato')
  for (const m of ['«Preguntar siempre»', '«Automático en mi carpeta»', '«Autónomo»']) assert.ok(claude.includes(m), m)
  for (const prohibido of [/Sin preguntar»/, /Quitar también el freno/, /Nada sale de ella/, /Todo queda en local/, /bash ~\/Arbrain/, /como-trabaja-levy/, /viven en el llavero del sistema, nunca/]) assert.doesNotMatch(claude, prohibido)
  assert.match(claude, /Desinstala Neurona siguiendo https:\/\/github\.com\/neuronalabs-ai\/neurona\/blob\/main\/INSTALAR\.md/)
})
