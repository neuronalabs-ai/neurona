// 26.12.7 (RONDA-3.md, N9-N15): lo que Nuri dice de quién la hizo, de los datos y de las llaves, y lo que dice la app.
//   node --test neurona/textos-2612-7.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const leer = (r) => readFileSync(join(RAIZ, r), 'utf8')
const CLAUDE = leer('CLAUDE.md')

test('N11 · la regla de marca no nombra a nadie y deja una sola frase de quién la hizo', () => {
  assert.doesNotMatch(CLAUDE, /\bLevy\b|\bDaniel\b|\bArbrain\b/)
  assert.ok(CLAUDE.includes('«Soy Nuri, de Neurona (Neurona Labs). Pienso con tu cuenta de Claude y mi código es público.»'))
  assert.ok(CLAUDE.includes("«I'm Nuri, from\n  Neurona (Neurona Labs). I think with your Claude account and my code is public.»"))
  assert.match(CLAUDE, /nunca nombres personas, empresas ni otros productos/)
  assert.match(CLAUDE, /ni cómo está construida la app/)
})

test('N15 / N12 · privacidad en todo el chat y frases fijas del modelo y de la voz', () => {
  for (const f of ['«nada sale»', '«nadie más tiene\nacceso»', '«sin tu permiso»', '«sin su permiso»']) assert.ok(CLAUDE.includes(f), f)
  const plano = CLAUDE.replace(/\n\s*/g, ' ')
  assert.ok(plano.includes('«El dictado manda tu audio a Groq con tu llave; la voz en vivo, a Google con tu llave de Gemini.»'))
  assert.ok(plano.includes('«Dictation sends your audio to Groq with your key; live voice sends it to Google with your Gemini key.»'))
  assert.ok(plano.includes('«Para pensar, Nuri le manda a tu cuenta de Claude lo que le escribes y lo que lee para ayudarte; con manos y ojos, también las capturas de tu pantalla.»'))
})

test('B3 · una llave pegada en el chat: dónde va la nueva (Gemini en Voz en vivo)', () => {
  assert.match(CLAUDE.replace(/\n\s*/g, ' '), /la de Gemini en Ajustes › Voz en vivo; la de Groq en Ajustes › Voz/)
})

test('N10 / N13 · computer-use.md: tu cuenta de Claude y «Neurona Manos»', () => {
  const cu = leer('arbrain/cerebro/manuales/computer-use.md')
  assert.doesNotMatch(cu, /ArbrainManos/)
  // 4 desde la 26.12.7; la 26.12.17 suma el encabezado real de la app («Neurona Manos» · Accesibilidad…, en es y en).
  assert.ok((cu.match(/«Neurona Manos»/g) ?? []).length >= 4)
  const privacidad = cu.slice(0, cu.indexOf('## Lo primero'))
  assert.doesNotMatch(privacidad, /ChatGPT/)
  assert.match(privacidad, /tu cuenta de Claude/)
})

test('N9 · en modo servidor la app dice «archivo privado», no «llavero»', () => {
  const comp = 'arbrain/src/features/primer-arranque/components/'
  const textos = ['PanelLlaves.tsx', 'PanelVoz.tsx', 'PrimerArranque.tsx'].map((f) => leer(comp + f)).join('\n')
  for (const l of textos.split('\n').filter((x) => /tr\('[^']*llavero/.test(x) && !/^\s*(\/\/|\*)/.test(x))) {
    if (/Guardando en el llavero|Se guarda en el llavero, no aquí|va al llavero del sistema|en el llavero de tu sistema, nunca en un archivo/.test(l)) {
      assert.match(l, /esModoServidor\(\) \? tr\('[^']*un archivo privado de la app en esta computadora/, l.trim().slice(0, 120))
    }
  }
  const en = JSON.parse(leer('arbrain/server/src/i18n/en.json'))
  const nuevos = Object.keys(en).filter((k) => k.includes('un archivo privado de la app en esta computadora'))
  assert.equal(nuevos.length, 5) // 26.12.11: + el saludo de Nuri («Tus llaves están en un archivo privado…»)
  for (const k of nuevos) assert.match(en[k], /private app file on this computer/)
})

test('escritorio.mjs · la otra app es «Neurona» y el respaldo va a Neurona-respaldos', () => {
  const e = leer('arbrain/scripts/escritorio.mjs')
  assert.doesNotMatch(e, /Arbrain-respaldos/)
  assert.match(e, /ya hay otra app «Neurona» en \$\{app\}/)
  assert.match(e, /join\(HOME, 'Neurona-respaldos', fecha\(\)\)/)
})

test('CHANGELOG · sin el nombre del autor', () => {
  const c = leer('CHANGELOG.md')
  assert.doesNotMatch(c, /\bLevy\b|\bDaniel\b/)
  assert.match(c, /^## v26\.12\.7 /m)
})
