// P199 (26.12.19): el soporte tiene dirección exacta. La skill «diagnostico», «manda-diagnostico» y clases.json apuntan
// a la publicación fija «Soporte Neurona»; «Nuri, ayúdame a reportar este error» arma las cuatro líneas de esa
// publicación, sin llaves; y el primer encuentro nombra la comunidad.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { casa, correr, escribir, FALSA, OBRA, SKILL } from './comun.mjs'
import { buscarLlaves } from '../../.claude/skills/diagnostico/revisor.mjs'
import { armarReporte } from '../../.claude/skills/diagnostico/reporte.mjs'

const REPORTE = SKILL('diagnostico', 'reporte.mjs')
const tabla = JSON.parse(readFileSync(SKILL('clase', 'clases.json'), 'utf8'))
const POST = { es: '0000000b0901', en: '0000000e0901' }
const enlace = (i) => `https://comunidad.neuronalabs.ai/community?post=6e657572-6f6e-4a00-8000-${POST[i]}`
const bloque = (out) => /--- REPORTE ---\n([\s\S]*?)\n--- FIN ---/.exec(out)?.[1]

test('clases.json da la dirección de «Soporte Neurona» por idioma y las cuatro líneas del reporte', () => {
  for (const i of ['es', 'en']) {
    assert.equal(tabla.comunidad[`soporte_${i}`], enlace(i))
    assert.equal(tabla.reporte.plantilla[i].length, 4)
    for (const l of tabla.reporte.plantilla[i]) assert.match(l, /: …$/)
  }
  assert.equal(tabla.comunidad.soporte, undefined, 'ya no hay un «soporte» sin idioma apuntando a la portada')
})

test('las skills de soporte nombran la publicación con su enlace entero y ya no dicen «cuando exista»', () => {
  const dir = join(OBRA, '.claude', 'skills')
  for (const s of ['diagnostico', 'manda-diagnostico', 'clase']) {
    for (const f of readdirSync(join(dir, s)).filter((x) => /\.(md|json|mjs)$/.test(x))) {
      const t = readFileSync(join(dir, s, f), 'utf8')
      assert.doesNotMatch(t, /cuando exista|todavía no existe|once it exists/i, `${s}/${f}`)
    }
  }
  for (const s of ['diagnostico', 'manda-diagnostico']) {
    const t = readFileSync(join(dir, s, 'SKILL.md'), 'utf8')
    assert.match(t, /Soporte Neurona/, s)
    for (const i of ['es', 'en']) assert.ok(t.includes(enlace(i)), `${s}: falta el enlace ${i}`)
  }
  const d = readFileSync(join(dir, 'diagnostico', 'SKILL.md'), 'utf8')
  assert.match(d.split('\n---')[0], /ayúdame a reportar este error/)
  assert.match(d.split('\n---')[0], /help me report this error/)
  assert.match(d, /reporte\.mjs --idioma es --queria/)
  assert.match(readFileSync(join(OBRA, 'CLAUDE.md'), 'utf8'), /\| Algo falla \([^|]*ayúdame a reportar este error[^|]*\| `diagnostico`/)
})

test('el reporte sale con el formato de la publicación, la versión de la Neurona y el enlace, en los dos idiomas', () => {
  const c = casa()
  escribir(join(c.raiz, 'VERSION'), '26.12.19\n')
  const es = correr(REPORTE, ['--idioma', 'es', '--queria', 'mandar un correo desde el chat', '--paso', 'dice «no se pudo enviar»', '--desde', 'desde ayer'], c)
  assert.equal(es.status, 0)
  assert.equal(es.k.ESTADO, 'LISTO'); assert.equal(es.k.ENLACE, enlace('es')); assert.equal(es.k.LINEAS_TAPADAS, '0')
  assert.equal(bloque(es.out), 'Quería: mandar un correo desde el chat\nPasó: dice «no se pudo enviar»\nDesde cuándo: desde ayer\nMi versión de Neurona: 26.12.19')
  const en = correr(REPORTE, ['--idioma', 'en', '--queria', 'talk by voice', '--paso', 'it hangs up', '--desde', 'this morning'], c)
  assert.equal(en.k.ENLACE, enlace('en'))
  assert.equal(bloque(en.out), 'I wanted to: talk by voice\nWhat happened: it hangs up\nSince when: this morning\nMy Neurona version: 26.12.19')
  // Sin respuestas, queda la plantilla tal cual (la persona la llena).
  const vacio = correr(REPORTE, [], c)
  assert.equal(bloque(vacio.out), [...tabla.reporte.plantilla.es.slice(0, 3), 'Mi versión de Neurona: 26.12.19'].join('\n'))
})

test('el reporte tapa los teléfonos escritos sin «+», y en inglés las marcas salen en inglés (ronda C2)', () => {
  const p = tabla.reporte.plantilla
  for (const tel of ['999 123 4567', '9991234567', '55 1234 5678', '(512) 555-0199', '512-555-0199']) {
    const r = armarReporte({ plantilla: p.es, respuestas: ['x', `llámenme al ${tel} por favor`, 'hoy', '26.12.19'], idioma: 'es' })
    assert.match(r.texto, /^Pasó: llámenme al \[teléfono\] por favor$/m, tel)
  }
  const en = armarReporte({ plantilla: p.en, respuestas: ['x', 'call 512-555-0199 or ana' + '@' + 'uno.example', 'today', '26.12.19'], idioma: 'en' })
  assert.match(en.texto, /^What happened: call \[phone\] or \[email\]$/m)
  // Lo que no es teléfono se queda: la versión, una fecha, una hora, un error con número.
  const queda = armarReporte({ plantilla: p.es, respuestas: ['x', 'error 401 el 2026-12-08 a las 10:30, 40 kilos', 'hoy', '26.12.19'], idioma: 'es' })
  assert.match(queda.texto, /error 401 el 2026-12-08 a las 10:30, 40 kilos/)
  assert.match(queda.texto, /26\.12\.19$/)
})

test('el reporte de prueba no trae nada con forma de llave, ni correos, teléfonos o la carpeta personal', () => {
  const c = casa()
  escribir(join(c.raiz, 'VERSION'), '26.12.19\n')
  const llaves = [FALSA.anthropic(), FALSA.google(), 'ghp_' + 'Zz9'.repeat(12), 'password=SuperSecreta123', 'Authorization: Bearer ' + 'tok3n'.repeat(6)]
  for (const ll of llaves) {
    const r = correr(REPORTE, ['--idioma', 'es', '--queria', 'conectar mi cuenta', '--paso', `me salió error 401 con ${ll} al conectar`,
      '--desde', 'hoy; escríbeme a ana.perez@gmail.com o al +52 984 ' + '123 4567, está en /Users' + '/anaperez/Neurona'], c)
    assert.equal(r.k.ESTADO, 'LISTO')
    assert.equal(r.k.LINEAS_TAPADAS, '1')
    const b = bloque(r.out)
    assert.equal(buscarLlaves(r.out).length, 0, `quedó algo con forma de llave: ${ll.slice(0, 8)}`)
    assert.ok(!r.out.includes(ll))
    assert.match(b, /^Pasó: \(quité algo que parecía una llave\)$/m)
    assert.doesNotMatch(b, /ana\.perez|984 123|anaperez/)
    assert.match(b, /\[correo\].*\[teléfono\].*\/Users\/~\/Neurona/)
    assert.equal(b.split('\n').length, 4)
  }
  // Una llave metida con un salto de línea tampoco rompe el formato.
  const r = armarReporte({ plantilla: tabla.reporte.plantilla.en, respuestas: ['x', `a\n${FALSA.google()}\nb`, 'y', '1'], idioma: 'en' })
  assert.equal(r.estado, 'LISTO'); assert.equal(r.texto.split('\n').length, 4)
  assert.match(r.texto, /What happened: \(I removed something that looked like a key\)/)
})

test('el primer encuentro de CLAUDE.md nombra la comunidad y «Soporte Neurona»', () => {
  const t = readFileSync(join(OBRA, 'CLAUDE.md'), 'utf8')
  const desde = t.indexOf('**Primer encuentro:**')
  assert.ok(desde > 0)
  const parrafo = t.slice(desde, t.indexOf('\n- ', desde) > 0 ? t.indexOf('\n- ', desde) : t.indexOf('\n\n', desde))
  assert.match(parrafo, /comunidad de Neurona \(https:\/\/comunidad\.neuronalabs\.ai\)/)
  assert.match(parrafo, /Soporte\s+Neurona/)
})
