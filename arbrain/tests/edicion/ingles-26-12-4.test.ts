// 26.12.4 (prueba automática del 2-dic): instalada en inglés, Settings › Live voice decía «Está apagada.» y la bienvenida
// enseñaba en español el aviso de versión, los resúmenes y los textos legales. Todo lo que esas pantallas pintan con
// tr() debe tener su inglés en el catálogo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { AVISO_VERSION, DOCUMENTOS_LEGALES } from '../../src/features/primer-arranque/textos/legales'
import { traduccionEn } from '../../src/shared/i18n/tr'

const subtitulos = (t: string) => t.split('\n').filter((l) => l.startsWith('## ')).length
const parrafos = (t: string) => t.split('\n\n').length

test('bienvenida en inglés: aviso de versión, títulos, resúmenes y los tres textos completos', () => {
  const en = traduccionEn(AVISO_VERSION)
  assert.ok(en, 'falta el inglés de AVISO_VERSION («Versión de prueba del…»)')
  assert.match(en, /^Test version /)
  for (const d of DOCUMENTOS_LEGALES) {
    for (const campo of ['titulo', 'resumen', 'cuerpo'] as const) assert.ok(traduccionEn(d[campo]), `${d.id}.${campo} sin inglés`)
    const cuerpo = traduccionEn(d.cuerpo)!
    assert.equal(subtitulos(cuerpo), subtitulos(d.cuerpo), `${d.id}: el inglés debe tener los mismos subtítulos`)
    assert.equal(parrafos(cuerpo), parrafos(d.cuerpo), `${d.id}: el inglés debe tener los mismos párrafos`)
    assert.ok(cuerpo.startsWith('## Test version\n'), `${d.id}: empieza con su aviso de versión de prueba`)
    assert.match(cuerpo, /Spanish version (governs|prevails)/, `${d.id}: dice que manda el español`)
    assert.doesNotMatch(cuerpo, /\b(Versión|nosotros|tu computadora|Neurona Labs no)\b/, `${d.id}: quedó español en el inglés`)
  }
})

test('voz en vivo en inglés: cada motivo o error fijo que manda el motor tiene su inglés («Está apagada.»)', () => {
  const motor = readFileSync(new URL('../../../neurona/voz/motor.mjs', import.meta.url), 'utf8')
  const fijos = [...motor.matchAll(/(?:return|S\.motivo =|error:|\?\?)\s*'([^']+)'/g)].map((m) => m[1]).filter((t) => /^[A-ZÁÉÍÓÚ]/.test(t))
  assert.ok(fijos.includes('Está apagada.'), 'la prueba debe ver el motivo «Está apagada.»')
  const faltan = [...new Set(fijos)].filter((t) => !traduccionEn(t))
  assert.deepEqual(faltan, [], `sin inglés: ${faltan.join(' | ')}`)
})
