// 26.12.19 (P183): en inglés Nuri es «she/her» en toda la interfaz. La bienvenida de la .18 decía «how often he asks
// you», «let him use your screen», «he stops and asks for your click» y «his own instructions»: salían fijos del
// catálogo de inglés (no los inventaba el modelo).
//   node --test neurona/nuri-ella-2612-19.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const EN = JSON.parse(readFileSync(join(RAIZ, 'arbrain/server/src/i18n/en.json'), 'utf8'))
const MASCULINO = /\b(he|him|his|himself)\b/i

test('el catálogo de inglés no trae ningún pronombre masculino', () => {
  const malos = Object.entries(EN).filter(([, v]) => MASCULINO.test(v)).map(([k, v]) => `${k} → ${v}`)
  assert.deepEqual(malos, [])
})

test('los cuatro textos de la bienvenida dicen «she/her»', () => {
  const casos = {
    'Tú eliges cuánto te pregunta: desde un clic para todo hasta el modo Autónomo con una red mínima. Para cambiarlo o pausar todo, toca el botón del modelo, abajo junto a donde escribes.': /^You choose how often she asks you:/,
    'Que también use tu pantalla (manos y ojos)': /^Also let her use your screen/,
    'Antes de enviar, pagar, borrar o publicar se detiene y te pide tu clic. No lo uses con tu banco, pagos, impuestos ni cripto.': /she stops and asks for your click/,
  }
  for (const [es, re] of Object.entries(casos)) assert.match(EN[es] ?? '', re, es)
  const carpeta = Object.entries(EN).find(([k]) => k.startsWith('Trabaja solo dentro de tu cerebro y de tus carpetas agregadas'))
  assert.match(carpeta[1], /adjusts her own instructions and skills/)
})

test('los textos en inglés de la bienvenida que no pasan por el catálogo tampoco', () => {
  for (const r of ['arbrain/src/features/primer-arranque/textos/tour-guion-en.ts', '.claude/skills/tour-bienvenida/guion.en.md']) {
    assert.doesNotMatch(readFileSync(join(RAIZ, r), 'utf8'), MASCULINO, r)
  }
})
