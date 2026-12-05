// 26.12.11 (prueba en una cuenta limpia, 3-dic): Nuri ya no niega lo que la app tiene.
//   1. Las clases 4 (Manos y ojos) y 5 (Dale voz) están listas; la 7 y la 9 se pueden tomar en beta. Ninguna «pronto».
//   2. CLAUDE.md y la skill de voz no dicen «llega pronto» de algo que está en Ajustes;
//      … y la clase 5: con manos, Nuri pulsa los tres botones de la llave sin leerla; si no, guía a la persona en tres clics.
//   3. «Compruébame la clase N» comprueba (no vuelve a dar la clase) y la 2 no vuelve a preguntar el nombre.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { casa, correr, OBRA, SKILL } from './comun.mjs'
import { leerTabla, tomable } from '../../.claude/skills/clase/clase.mjs'

const CLASE = SKILL('clase', 'clase.mjs')
const leer = (r) => readFileSync(`${OBRA}/${r}`, 'utf8')

test('1 · 4 y 5 listas, 7 y 9 beta, ninguna «pronto»; todas se pueden tomar', () => {
  const t = leerTabla()
  const estado = Object.fromEntries(t.clases.map((c) => [c.n, c.estado]))
  assert.equal(estado[4], 'lista'); assert.equal(estado[5], 'lista')
  assert.equal(estado[7], 'beta'); assert.equal(estado[9], 'beta')
  assert.deepEqual(t.clases.filter((c) => c.estado === 'pronto'), [])
  assert.ok(t.clases.every(tomable))
  assert.ok(t.estados.beta)
})

test('1 · «clase 4» y «clase 5» arrancan (ESTADO=lista); «clase 7» dice beta', () => {
  const c = casa()
  for (const [n, e] of [[4, 'lista'], [5, 'lista'], [7, 'beta'], [9, 'beta']]) {
    const r = correr(CLASE, ['ficha', String(n)], c)
    assert.equal(r.k.ESTADO, e, `clase ${n}`)
  }
  const r = correr(CLASE, ['ficha', '5', '--idioma', 'en'], c)
  assert.match(r.k.ABRE, /voz-en-vivo/)
})

test('2 · nada le dice a Nuri que la voz o las manos «llegan pronto»', () => {
  const voz = leer('.claude/skills/voz-en-vivo/SKILL.md')
  assert.doesNotMatch(voz, /di «La voz en vivo\s+llega pronto|`pronto`|coming soon/)
  assert.match(voz, /Nunca digas que la voz en\s+vivo «llega pronto»/)
  const claude = leer('CLAUDE.md')
  assert.doesNotMatch(claude, /- Pronto: /)
  assert.match(claude, /Nunca digas que algo «llega pronto» o «no existe» si la app lo tiene/)
  assert.match(claude.replace(/\s+/g, ' '), /consigue mi llave de Gemini y déjala en Ajustes», es la skill `voz-en-vivo`/)
  // Plan A: Nuri pulsa los tres botones con sus manos, sin leer la llave; plan B: guía a la persona en esos tres clics.
  assert.match(voz, /\*\*Plan A, con tus manos:\*\*/); assert.match(voz, /\*\*Plan B:\*\*/)
  for (const b of ['Clic 1, «Create API key»', 'Clic 2, «Copiar»', 'Clic 3, «Pegar la llave copiada»']) assert.ok(voz.includes(b), b)
  // 26.12.17 (ronda 11): se comprueba en la tarjeta «Llave de Gemini» («Guardada»), no en la línea de estado (con la
  // voz apagada dice «Está apagada.» haya llave o no).
  assert.match(voz, /la tarjeta «Llave de Gemini» dice ahora «Guardada» \(Saved\)/)
  assert.match(voz, /No lo juzgues por la línea de estado/)
  assert.match(voz, /\*\*No\*\* la tecleas con `actuar escribir`/)
  const ej = leer('.claude/skills/clase/EJEMPLOS.md')
  assert.doesNotMatch(ej, /Llegan? pronto/)
})

test('3 · «compruébame la clase N» corre comprobar, no la ficha; la 2 no vuelve a preguntar el nombre', () => {
  const skill = leer('.claude/skills/clase/SKILL.md')
  assert.match(skill, /## «Compruébame la clase N»/)
  assert.match(skill, /\*\*no la des desde el paso 1\*\*\. Corre\s+`comprobar N`/)
  assert.match(skill, /En la 2, si ya sabes su nombre/)
  assert.match(leer('CLAUDE.md'), /cómo se llama \(si ya lo dio en la bienvenida, úsalo y no lo preguntes\)/)
})
