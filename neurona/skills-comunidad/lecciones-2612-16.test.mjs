// 26.12.16 (ronda de lecciones 1): lo que salió al probar las prácticas de las clases.
// L3: el retrato aprobado conservaba la guía de la semilla (con la ruta `arbrain/cerebro/manuales/retrato.md`).
// L5: la clase 2 no se podía anotar sin el recorrido de la app, y cada clase siguiente insistía «la siguiente es la 2».
// L1/L2: listar las rutinas sin `curl` ni el pase escrito como variable; el diagnóstico ya no se abre con `open -R`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { casa, correr, escribir, OBRA, SKILL } from './comun.mjs'
import { lineas } from '../../.claude/skills/artificial-brain/rutinas.mjs'

const CLASE = SKILL('clase', 'clase.mjs')
const RUTINAS = SKILL('artificial-brain', 'rutinas.mjs')
const SEMILLA = readFileSync(join(OBRA, 'arbrain/cerebro/semilla/.claude/memory/RETRATO.md'), 'utf8')
const SUYO = '\n## Quién es\n- Ana. «Tengo una cafetería en Querétaro.»\n- 6 empleados; abre de lunes a sábado.\n- Quiere dejar de hacer el pedido a mano.\n'

test('L5: sin el recorrido, la clase 2 queda «pendiente en vivo» y se puede anotar; la siguiente ya no es la 2', () => {
  const c = casa()
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), `# Retrato del dueño\n${SUYO}`)
  escribir(join(c.datos, 'web/primer-arranque.json'), JSON.stringify({ completado: '2026-12-05' , tour: { version: 3, vistos: [], curso: { hechos: [], pendientes: ['a', 'b'] } } }))
  let r = correr(CLASE, ['comprobar', '2'], c)
  assert.equal(r.k.AUTO_2, undefined)
  assert.match(r.k.EN_VIVO_2, /^tour\|recorrido a medias/)
  assert.match(r.k.AUTO_1, /^retrato\|ok/)
  assert.equal(r.k.ESTADO, 'CONTIGO') // solo falta la prueba con la persona
  r = correr(CLASE, ['marcar', '2'], c)
  assert.equal(r.k.ESTADO, 'OK')
  correr(CLASE, ['marcar', '1'], c) // la casa de prueba no es una copia instalada: la 1 no se da por hecha sola
  r = correr(CLASE, ['marcar', '3'], c)
  assert.doesNotMatch(r.k.FRASE_SIGUIENTE, /clase 2/)
  assert.match(r.k.SIGUIENTE, /^4\|/)
  // Con el recorrido hecho, sigue saliendo como comprobación normal.
  escribir(join(c.datos, 'web/primer-arranque.json'), JSON.stringify({ completado: 'x', tour: { version: 3, vistos: ['a'], curso: null } }))
  r = correr(CLASE, ['comprobar', '2'], c)
  assert.match(r.k.AUTO_2, /^tour\|ok/)
  assert.equal(r.k.EN_VIVO_2, undefined)
})

test('L3: el retrato lleno con la guía de la semilla todavía arriba no pasa; sin la guía, sí', () => {
  const c = casa()
  // Lo que pasó en la ronda: secciones llenas, pero la marca, la cursiva y el bloque «> Para Nuri» siguen ahí.
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), SEMILLA.replace('## Quién es', `## Quién es${SUYO}`))
  let r = correr(CLASE, ['comprobar', '2'], c)
  assert.match(r.k.AUTO_1, /^retrato\|falta\|.*guía de la semilla/)
  assert.equal(r.k.ESTADO, 'FALTA')
  // Solo el bloque «> Para Nuri» (sin la marca ni la cursiva): tampoco.
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), `# Retrato del dueño\n\n> Para Nuri: este retrato existe para…\n> Cómo armarlo y revisarlo con ella: \`arbrain/cerebro/manuales/retrato.md\`.\n${SUYO}`)
  assert.match(correr(CLASE, ['comprobar', '2'], c).k.AUTO_1, /^retrato\|falta/)
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), `# Retrato del dueño\n${SUYO}`)
  assert.match(correr(CLASE, ['comprobar', '2'], c).k.AUTO_1, /^retrato\|ok/)
})

test('L3: el manual del retrato y la skill de memoria dicen que la guía se quita al aprobarlo', () => {
  const m = readFileSync(join(OBRA, 'arbrain/cerebro/manuales/retrato.md'), 'utf8').replace(/\s+/g, ' ')
  assert.match(m, /el bloque de guía entero que empieza con «> Para Nuri»/)
  const s = readFileSync(SKILL('memory-manager', 'SKILL.md'), 'utf8').replace(/\s+/g, ' ')
  assert.match(s, /bloque «> Para Nuri…» completo/)
})

test('L1: el diagnóstico ya no se abre en otra app; las rutinas se listan con el ayudante, sin variables a la vista', () => {
  assert.doesNotMatch(readFileSync(SKILL('diagnostico', 'SKILL.md'), 'utf8'), /open -R/)
  for (const f of ['arbrain/cerebro/manuales/rutinas.md', '.claude/skills/artificial-brain/references/app/SKILL.md']) {
    const t = readFileSync(join(OBRA, f), 'utf8')
    assert.doesNotMatch(t, /curl[^\n]*\/schedule|\$ARBRAIN_PASE_AGENTE/, f)
    assert.match(t, /node \.claude\/skills\/artificial-brain\/rutinas\.mjs/, f)
  }
})

test('rutinas.mjs: fuera de la app lo dice; dentro, lista sin imprimir el pase y crea con el JSON de la entrada', async () => {
  const c = casa()
  assert.equal(correr(RUTINAS, [], c).k.ESTADO, 'FUERA_DE_LA_APP')
  const PASE = 'p'.repeat(64)
  const vistos = []
  const srv = createServer((req, res) => {
    let cuerpo = ''
    req.on('data', (d) => { cuerpo += d })
    req.on('end', () => {
      vistos.push({ metodo: req.method, auth: req.headers.authorization, cuerpo })
      if (req.headers.authorization !== `Bearer ${PASE}`) { res.writeHead(401); res.end('{}'); return }
      res.setHeader('Content-Type', 'application/json')
      if (req.method === 'POST') { res.writeHead(201); res.end(JSON.stringify({ ok: true, tarea: { id: 'levy-resumen-1', next_run: 1796000000 }, aviso: null })); return }
      res.end(JSON.stringify({ tz: 'America/Cancun', aviso: 'Falta el tope', precargadas: { 'arbrain-manana': { nombre: 'Reporte de la mañana', paraQue: 'Empezar el día' } }, tasks: [{ id: 'arbrain-manana', schedule: '0 7 * * *', status: 'paused', next_run: 1796000000, last_run: null, prompt: 'Lee | mi calendario', last_result: null }] }))
    })
  })
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok))
  const puerto = String(srv.address().port)
  const { spawn } = await import('node:child_process')
  const correrAsync = (args, entrada = '') => new Promise((ok) => {
    const h = spawn(process.execPath, [RUTINAS, ...args], { env: { PATH: process.env.PATH, HOME: c.home, MC_SERVER_PORT: puerto, ARBRAIN_PASE_AGENTE: PASE } })
    let out = ''
    h.stdout.on('data', (d) => { out += d })
    h.on('close', (status) => ok({ status, out }))
    h.stdin.end(entrada)
  })
  try {
    let r = await correrAsync([])
    assert.equal(r.status, 0)
    assert.match(r.out, /^ESTADO=OK$/m)
    assert.match(r.out, /^RUTINAS=1$/m)
    assert.match(r.out, /^RUTINA_1=arbrain-manana\|0 7 \* \* \*\|paused\|2026-/m)
    assert.match(r.out, /^PRECARGADA_1=arbrain-manana\|Reporte de la mañana\|Empezar el día$/m)
    assert.match(r.out, /^AVISO=Falta el tope$/m)
    assert.doesNotMatch(r.out, new RegExp(PASE))
    r = await correrAsync(['crear'], '{"prompt": "Resúmeme el día", "schedule": "0 7 * * *"}')
    assert.match(r.out, /^ESTADO=CREADA$/m)
    assert.match(r.out, /^ID=levy-resumen-1$/m)
    assert.deepEqual(JSON.parse(vistos.at(-1).cuerpo), { prompt: 'Resúmeme el día', schedule: '0 7 * * *' })
    assert.doesNotMatch(r.out, new RegExp(PASE))
    r = await correrAsync(['crear'], 'no es json')
    assert.match(r.out, /^ESTADO=ERROR$/m)
    assert.equal(r.status, 1)
  } finally { srv.close() }
  assert.match(correr(RUTINAS, [], c, { MC_SERVER_PORT: '4999' }).k.ESTADO, /^SIN_PASE$/)
})

test('rutinas.mjs › lineas: el texto con «|» no rompe la línea', () => {
  const l = lineas({ tasks: [{ id: 'a', schedule: '0 7 * * *', status: 'active', prompt: 'uno | dos', last_result: 'ok' }] })
  assert.ok(l.includes('RUTINA_1=a|0 7 * * *|active|-|-|uno / dos'))
  assert.ok(l.includes('RESULTADO_1=ok'))
})
