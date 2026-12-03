// 26.12.8 (RONDA-4.md, N16-N19): Nuri lee lo suyo sin comandos y el párrafo de privacidad trae el dictado (Groq) y la
// voz en vivo (Google), de tú, de usted y en inglés.
//   node --test neurona/textos-2612-8.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const plano = (r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\n>?\s*/g, ' ')
const CLAUDE = plano('CLAUDE.md')

const TU = 'Tu Neurona vive en tu Mac: tu memoria, tus notas y tus conversaciones son archivos tuyos, en tu computadora. Para pensar, Nuri le manda a tu cuenta de Claude lo que le escribes y lo que lee para ayudarte. Si usas el dictado, el audio va a Groq con tu llave; si usas la voz en vivo, va a Google con tu llave de Gemini. Si conectas tu correo y tu calendario, Nuri los lee y escribe en tu cuenta de Google. Tú decides qué conectas.'
const USTED = 'Su Neurona vive en su Mac: su memoria, sus notas y sus conversaciones son archivos suyos, en su computadora. Para pensar, Nuri le manda a su cuenta de Claude lo que usted le escribe y lo que lee para ayudarle. Si usa el dictado, el audio va a Groq con su llave; si usa la voz en vivo, va a Google con su llave de Gemini. Si conecta su correo y su calendario, Nuri los lee y escribe en su cuenta de Google. Usted decide qué conecta.'
const EN = 'Your Neurona lives on your Mac: your memory, your notes and your conversations are your own files, on your computer. To think, Nuri sends your Claude account what you write to her and what she reads to help you. If you use dictation, the audio goes to Groq with your key; if you use live voice, it goes to Google with your Gemini key. If you connect your email and your calendar, Nuri reads them and writes in your Google account. You decide what you connect.'

test('N19 · el párrafo de privacidad trae el dictado y la voz en vivo, de tú, de usted y en inglés', () => {
  for (const p of [TU, USTED, EN]) assert.ok(CLAUDE.includes(`«${p}»`), p.slice(0, 40))
  assert.match(CLAUDE, /de tú o de usted, como te hable/)
  for (const r of ['INSTALAR.md', 'GUIA-INSTALACION.md', 'arbrain/cerebro/manuales/google-calendar-gmail.md']) {
    const t = plano(r)
    assert.ok(t.includes(TU), r)
    assert.doesNotMatch(t, /Si usas la voz, el audio va a Google con tu llave\.|If you use voice, the audio goes to Google/, r)
  }
  assert.ok(plano('INSTALAR.md').includes(EN))
})

test('N16 / N18 · Nuri lee sus manuales, clases y memoria con Read, no con comandos', () => {
  assert.match(CLAUDE, /\*\*Leer lo tuyo\*\* \(tus manuales, tus clases y `clases\.json`, tu memoria, tus notas\): siempre con la herramienta de leer archivos \(Read\)/)
  assert.match(CLAUDE, /Nunca con comandos \(`cat`, `sed`, `head`, `ls`, `python3`, `node`\)/)
})
