// 26.12.5 (clientes de mentira): E6, el título que manda el servidor ya sale con la marca en la edición cliente; D1,
// ninguna pantalla en español dice «Computer use» (se llama «Manos y ojos», como en la clase 4).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { traduccionEn } from '../../src/shared/i18n/tr'

test('E6: en la edición cliente el título del servidor ya dice Neurona (sin marca del dueño); la original no cambia', async () => {
  const previo = process.env.ARBRAIN_MI_MARCA_DIR
  process.env.ARBRAIN_MI_MARCA_DIR = '/no/existe'
  try {
    const m = await import('../../src/lib/titulo-marca').catch(() => null)
    assert.ok(m, 'falta src/lib/titulo-marca.ts')
    assert.equal(await m.tituloConMarca('Arbrain', true), 'Neurona')
    assert.equal(await m.tituloConMarca('Tu Arbrain', true), 'Neurona')
    assert.equal(await m.tituloConMarca('No existe · Arbrain', true), 'No existe · Neurona')
    assert.equal(await m.tituloConMarca('Nuevo chat con Levy', true), 'Nuevo chat con Nuri')
    assert.equal(await m.tituloConMarca('Arbrain', false), 'Arbrain')
  } finally { if (previo === undefined) delete process.env.ARBRAIN_MI_MARCA_DIR; else process.env.ARBRAIN_MI_MARCA_DIR = previo }
  for (const f of ['src/app/layout.tsx', 'src/app/not-found.tsx', 'src/app/bienvenida/page.tsx', 'src/app/sin-sesion/page.tsx'])
    assert.match(readFileSync(f, 'utf8'), /tituloConMarca\(/, `${f}: su título pasa por la marca`)
})

/** Las cadenas que pintan las pantallas (tr / trMarca / trMarcas) en el código de la app y del daemon. */
function cadenas(dir: string, out: Array<{ archivo: string; texto: string }> = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) { if (!/node_modules|__tests__/.test(n)) cadenas(p, out); continue }
    if (!/\.(ts|tsx)$/.test(n) || /\.test\.tsx?$/.test(n)) continue
    const s = readFileSync(p, 'utf8')
    for (const m of s.matchAll(/\btr(?:Marca)?\(\s*'((?:[^'\\]|\\.)*)'/g)) out.push({ archivo: p, texto: m[1] })
    for (const m of s.matchAll(/\btrMarcas\(\[([^\]]*)\]/g)) for (const x of m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)) out.push({ archivo: p, texto: x[1] })
  }
  return out
}

test('D1: ninguna cadena de pantalla en español dice «Computer use»; cada «Manos y ojos» tiene su inglés', () => {
  // Fuera: los textos legales (llevan su versión y huella; cambian solo con abogado) y los alias de búsqueda de Ajustes
  // (quien escribe «computer use» en el buscador encuentra la sección).
  const todas = [...cadenas('src'), ...cadenas('server/src')]
  const quedan = todas.filter(c => /computer use/i.test(c.texto) && !/textos\/legales\.ts$/.test(c.archivo)
    && !(c.archivo.endsWith('configuracion/secciones.ts') && c.texto === 'Computer use'))
  assert.deepEqual(quedan.map(c => `${c.archivo}: ${c.texto.slice(0, 80)}`), [])
  const sinIngles = todas.filter(c => /^Manos y ojos|anos y ojos/.test(c.texto) && !traduccionEn(c.texto))
  assert.deepEqual(sinIngles.map(c => `${c.archivo}: ${c.texto.slice(0, 80)}`), [])
})
