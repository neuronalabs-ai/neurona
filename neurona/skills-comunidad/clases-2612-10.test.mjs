// 26.12.10: los tres arreglos chicos de Nuri con las clases y el diagnóstico, y el retrato de plantilla.
//   1. Al cerrar una clase, la siguiente es la que de verdad toca: la 1 (instalar) cuenta como hecha si la copia ya está
//      instalada, y nunca sale una «pronto» ni desinstalar.
//   2. La frase de la siguiente viene armada con el enlace entero, en español y en inglés (en inglés se cortó el
//      «?lesson=…»).
//   3. El diagnóstico no muestra el nombre interno del programa ni rutas personales; lo útil sigue ahí.
//   4. El retrato de la plantilla, sin tocar, no pasa la comprobación.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { casa, correr, escribir, OBRA, SKILL, sh } from './comun.mjs'
import { avanceReal, comprobarRetrato, enlaceDe, fraseSiguiente, leerTabla, lineasPropias, siguiente } from '../../.claude/skills/clase/clase.mjs'
import { comoSeMuestra } from '../../.claude/skills/diagnostico/armar.mjs'

const CLASE = SKILL('clase', 'clase.mjs')
const ARMAR = SKILL('diagnostico', 'armar.mjs')
const PLANTILLA = join(OBRA, 'arbrain', 'cerebro', 'semilla', '.claude', 'memory', 'RETRATO.md')

/** Una casa con la copia «instalada» (VERSION y git en mi-arbrain), como la deja el instalador. */
function casaInstalada() {
  const c = casa()
  escribir(join(c.raiz, 'VERSION'), '26.12.10\n')
  sh('git', ['init', '-q', '-b', 'mi-arbrain'], c.raiz)
  return c
}

test('1 · la 1 cuenta como hecha solo si la copia está instalada; la tabla lo dice con hecha_si', () => {
  const t = leerTabla()
  assert.equal(t.clases[0].hecha_si, 'neurona-instalada')
  assert.deepEqual(t.clases.filter((c) => c.hecha_si).map((c) => c.n), [1])
  const ok = () => ({ estado: 'ok' }); const no = () => ({ estado: 'falta' })
  assert.equal(siguiente(t, avanceReal(t, { hechas: {} }, ok)).n, 2)
  assert.equal(siguiente(t, avanceReal(t, { hechas: {} }, no)).n, 1)
  // Con la 2 y la 3 hechas y la copia instalada: la 4 (salta la 1; desde 26.12.11 la 4 es lista).
  assert.equal(siguiente(t, avanceReal(t, { hechas: { 2: 'x', 3: 'x' } }, ok)).n, 4)
  // No se inventa nada en el avance guardado.
  const av = { hechas: { 2: 'x' } }; avanceReal(t, av, ok); assert.deepEqual(av.hechas, { 2: 'x' })
})

test('1 · cerrar la clase 10 con la copia instalada ya no sugiere la 1 (ni en español ni en inglés)', () => {
  const c = casaInstalada()
  // Como la casa de prueba de 26.12.9: hechas las base listas menos la 1 (que nadie marca: la hizo Claude Code).
  escribir(join(c.raiz, '.claude/memory/clases.json'), JSON.stringify({ version: 1, hechas: { 2: 'x', 3: 'x', 4: 'x', 5: 'x', 6: 'x', 7: 'x', 8: 'x', 9: 'x' } }))
  let r = correr(CLASE, ['marcar', '10'], c)
  assert.equal(r.k.ESTADO, 'OK')
  assert.equal(r.k.SIGUIENTE, '-')
  assert.doesNotMatch(r.out, /Instala tu Neurona/)
  assert.match(r.k.FRASE_SIGUIENTE, /no te falta ninguna clase/)
  r = correr(CLASE, ['desmarcar', '10'], c)
  r = correr(CLASE, ['marcar', '3', '--idioma', 'en'], c)
  assert.match(r.k.SIGUIENTE, /^10\|If something fails/)
  assert.doesNotMatch(r.out, /Install your Neurona/)
  // «qué me falta»: la 1 sale entre las hechas; la siguiente, la 10.
  r = correr(CLASE, ['ver'], c)
  assert.match(r.k.HECHAS, /^1,/)
  assert.equal(r.k.SIGUIENTE, '10')
  // La ficha tampoco ofrece la siguiente por número (la 11 es desinstalar).
  r = correr(CLASE, ['ficha', '10'], c)
  assert.equal(r.k.SIGUIENTE, '-')
  r = correr(CLASE, ['ficha', '3'], c)
  assert.match(r.k.SIGUIENTE, /^10\|/)
})

test('1 · sin copia instalada (VERSION ni CAPAS.json) la 1 sigue siendo la primera', () => {
  const c = casa()
  const r = correr(CLASE, ['marcar', '2'], c)
  assert.match(r.k.SIGUIENTE, /^1\|Instala tu Neurona/)
})

test('2 · la frase de la siguiente trae el enlace entero de la lección, en español y en inglés', () => {
  const t = leerTabla()
  for (const n of [1, 2, 3, 6, 8, 10]) {
    const s = t.clases[n - 1]
    for (const idioma of ['es', 'en']) {
      const { enlace } = enlaceDe(t, n, idioma)
      const letra = idioma === 'es' ? 'b' : 'e'
      assert.equal(enlace, `https://comunidad.neuronalabs.ai/classroom/6e657572-6f6e-4a00-8000-0000000${letra}0001?lesson=6e657572-6f6e-4a00-8000-0000000${letra}00${10 + n}`)
      const frase = fraseSiguiente(t, s, idioma)
      assert.ok(frase.endsWith(enlace), `clase ${n} ${idioma}: «${frase}»`)
      assert.ok(frase.includes(s.titulo[idioma]))
      assert.doesNotMatch(frase, /…/)
    }
  }
  assert.match(fraseSiguiente(t, t.clases[5], 'en'), /^Next is class 6: Update your Neurona\. Here's its lesson: https:\/\/\S+\?lesson=6e657572-6f6e-4a00-8000-0000000e0016$/)
  assert.match(fraseSiguiente(t, t.clases[5], 'es'), /^La siguiente es la clase 6: Actualiza tu Neurona\. Aquí está su lección: https:\/\/\S+\?lesson=6e657572-6f6e-4a00-8000-0000000b0016$/)
  // Lección solo en español: lo dice en la frase en inglés.
  const t2 = structuredClone(t); t2.clases[5].publicada = { es: true, en: false }
  assert.match(fraseSiguiente(t2, t2.clases[5], 'en'), /in Spanish: https:\/\/\S+b0016$/)
})

test('2 · marcar en inglés da la frase con el enlace entero (la que Nuri copia tal cual)', () => {
  const c = casaInstalada()
  const r = correr(CLASE, ['marcar', '2', '--idioma', 'en'], c)
  assert.equal(r.k.FRASE_SIGUIENTE, "Next is class 3: Your Claude connected. Here's its lesson: https://comunidad.neuronalabs.ai/classroom/6e657572-6f6e-4a00-8000-0000000e0001?lesson=6e657572-6f6e-4a00-8000-0000000e0013")
  assert.equal(r.k.SIGUIENTE_ENLACE, 'https://comunidad.neuronalabs.ai/classroom/6e657572-6f6e-4a00-8000-0000000e0001?lesson=6e657572-6f6e-4a00-8000-0000000e0013')
  const es = correr(CLASE, ['marcar', '3'], c)
  assert.equal(es.k.FRASE_SIGUIENTE, 'La siguiente es la clase 4: Manos y ojos. Aquí está su lección: https://comunidad.neuronalabs.ai/classroom/6e657572-6f6e-4a00-8000-0000000b0001?lesson=6e657572-6f6e-4a00-8000-0000000b0014')
})

test('2 · la skill y sus ejemplos piden copiar la frase y el enlace enteros (sin «…» ni N+1)', () => {
  const skill = readFileSync(SKILL('clase', 'SKILL.md'), 'utf8')
  const ejemplos = readFileSync(SKILL('clase', 'EJEMPLOS.md'), 'utf8')
  assert.match(skill, /FRASE_SIGUIENTE/)
  assert.match(skill, /Nunca lo acortes/)
  assert.doesNotMatch(skill, /N\+1: TÍTULO|class N\+1/)
  for (const l of ejemplos.split('\n').filter((x) => x.includes('comunidad.neuronalabs.ai'))) assert.match(l, /(\?lesson=6e657572-6f6e-4a00-8000-00000[01]\d[be]00\d\d|\/community\?post=6e657572-6f6e-4a00-8000-0000000[be]09\d\d)$/, l) // 26.12.19: también las lecciones de los módulos B a E y la publicación de bienvenida
})

test('3 · el diagnóstico no muestra «Arbrain» ni rutas personales; lo útil sigue', () => {
  const c = casaInstalada()
  const home = c.home
  escribir(join(c.datos, 'logs/servidor.log'), [
    '2026-12-03T11:00:00Z [actualizar] Bajando Arbrain v26.12.10…',
    `2026-12-03T11:00:01Z [daemon] error en ${c.raiz}/arbrain/server/src/index.ts:42: ENOENT`,
    `2026-12-03T11:00:02Z [daemon] leyendo ${c.datos}/web/primer-arranque.json`,
    `2026-12-03T11:00:03Z [launchd] gui/501/ai.arbrain.servidor reiniciado; ${home}/Development/otra/cosa`,
  ].join('\n') + '\n')
  escribir(join(home, '.arbrain/actualizacion.json'), JSON.stringify({ estado: 'ok', version: '26.12.10', app: 'reiniciada', fecha: '2026-12-03' }))
  escribir(join(home, '.arbrain/arranque.log'), `arranque desde ${home}/.arbrain/entorno.sh\n`)
  const r = correr(ARMAR, [], c)
  assert.equal(r.k.ESTADO, 'LISTO')
  assert.equal(r.k.REVISOR, '0')
  const txt = readFileSync(r.k.ARCHIVO, 'utf8')
  assert.doesNotMatch(txt, /arbrain/i)
  assert.ok(!txt.includes(c.base), 'una ruta de la casa quedó en el diagnóstico')
  assert.doesNotMatch(txt, /\/Users\//)
  // Lo útil: la versión, la rama, cada error con su archivo y su línea, y de qué carpeta viene.
  assert.match(txt, /versión: 26\.12\.10/)
  assert.match(txt, /rama: mi-neurona/)
  assert.match(txt, /Bajando Neurona v26\.12\.10…/)
  assert.match(txt, /error en \[tu Neurona\]\/neurona\/server\/src\/index\.ts:42: ENOENT/)
  assert.match(txt, /leyendo \[datos de la app\]\/web\/primer-arranque\.json/)
  assert.match(txt, /~\/Development\/otra\/cosa/)
  assert.match(txt, /arranque desde \[actualizador\]\/entorno\.sh/)
  const en = readFileSync(correr(ARMAR, ['--idioma', 'en'], c).k.ARCHIVO, 'utf8')
  assert.match(en, /error en \[your Neurona\]\/neurona\/server/)
  assert.doesNotMatch(en, /arbrain/i)
})

test('3 · comoSeMuestra solo cambia nombres: la ruta más larga gana y /private/tmp y /tmp son la misma', () => {
  const rutas = { r: '/private/tmp/x/casa/Arbrain', d: '/private/tmp/x/casa/Library/Application Support/ai.arbrain.servidor', estado: '/private/tmp/x/casa/.arbrain', home: '/private/tmp/x/casa' }
  assert.equal(comoSeMuestra('a /tmp/x/casa/Arbrain/VERSION b', rutas), 'a [tu Neurona]/VERSION b')
  assert.equal(comoSeMuestra('/private/tmp/x/casa/Library/Application Support/ai.arbrain.servidor/logs/web.log', rutas), '[datos de la app]/logs/web.log')
  assert.equal(comoSeMuestra('/private/tmp/x/casa/Documents/a.txt', rutas), '~/Documents/a.txt')
  assert.equal(comoSeMuestra('GET /api/idioma 200 12ms · commit 4f9a2c1', rutas), 'GET /api/idioma 200 12ms · commit 4f9a2c1')
})

test('4 · el retrato de la plantilla, sin tocar, no pasa; con tres líneas suyas, sí', () => {
  const plantilla = readFileSync(PLANTILLA, 'utf8')
  assert.deepEqual(lineasPropias(plantilla), [])
  const c = casa()
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), plantilla)
  assert.equal(comprobarRetrato(c.raiz).estado, 'falta')
  // La plantilla con una sección llenada a medias (dos líneas) tampoco.
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), plantilla.replace('## Quién es\n', '## Quién es\nAna, repostera en Mérida.\nVende por pedido.\n'))
  assert.equal(comprobarRetrato(c.raiz).estado, 'falta')
  const lleno = plantilla.replace('## Quién es\n', '## Quién es\nAna, repostera en Mérida.\nVende por pedido.\nQuiere duplicar ventas en 2027.\n')
  // 26.12.16 (ronda de lecciones 1): con sus tres líneas pero la guía de la semilla todavía arriba, falta quitarla.
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), lleno)
  assert.match(comprobarRetrato(c.raiz).detalle, /falta quitar la guía de la semilla/)
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), lleno.replace(/^<!--.*-->\n/, '').replace(/^_Pendiente.*\n/m, '').replace(/^>.*\n/gm, ''))
  const r = comprobarRetrato(c.raiz)
  assert.equal(r.estado, 'ok')
  assert.match(r.detalle, /^3 líneas suyas/)
})
