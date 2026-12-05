// 26.12.17: las skills del lienzo ya no usan `curl` con el pase escrito como variable; todo pasa por lienzo.mjs.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { OBRA, SKILL } from './comun.mjs'
import { origenLocal, pedido } from '../../.claude/skills/canvas/lienzo.mjs'

const LIENZO = SKILL('canvas', 'lienzo.mjs')
const DOCS = ['.claude/skills/canvas/SKILL.md', '.claude/skills/artificial-brain/references/canvas/SKILL.md',
  '.claude/skills/artificial-brain/references/app/references/canvas-diagram/pages.md']

test('las skills del lienzo no enseñan curl ni el pase; enseñan el ayudante', () => {
  for (const f of DOCS) {
    const t = readFileSync(join(OBRA, f), 'utf8')
    assert.doesNotMatch(t, /curl -s|\$ARBRAIN_PASE_AGENTE|Authorization: Bearer/, f)
    assert.match(t, /node \.claude\/skills\/canvas\/lienzo\.mjs/, f)
  }
})

test('ronda 9: la skill del lienzo y el contrato dicen el comando exacto para listar (sin ir a buscar el uso)', () => {
  const skill = readFileSync(join(OBRA, '.claude/skills/canvas/SKILL.md'), 'utf8')
  for (const o of ['paginas', 'carpetas', 'pagina PAGE_ID', 'version PAGE_ID'])
    assert.match(skill, new RegExp(`^node \\.claude/skills/canvas/lienzo\\.mjs ${o}\\b`, 'm'), o)
  assert.match(skill, /sin nada encadenado/)
  assert.match(readFileSync(join(OBRA, 'CLAUDE.md'), 'utf8'), /`node \.claude\/skills\/canvas\/lienzo\.mjs paginas`/)
})

test('origenLocal: el pase solo va a la web de esta computadora', () => {
  assert.equal(origenLocal('http://127.0.0.1:4312'), 'http://127.0.0.1:4312')
  assert.equal(origenLocal('http://localhost:4312/'), 'http://localhost:4312')
  for (const v of ['https://ejemplo.com', 'http://127.0.0.1.ejemplo.com:80', 'http://10.0.0.2:4312', '', undefined, 'http://127.0.0.1:4312/otra'])
    assert.equal(origenLocal(v), null, String(v))
})

test('pedido: cada orden va a su ruta; ids y JSON se validan', () => {
  assert.deepEqual(pedido('paginas', []), { metodo: 'GET', ruta: '/api/canvas/pages' })
  assert.deepEqual(pedido('version', ['pg-1']), { metodo: 'GET', ruta: '/api/canvas/pages/pg-1/version' })
  assert.deepEqual(pedido('dibujar', ['pg-1', '{"regionId":"a"}']), { metodo: 'POST', ruta: '/api/canvas/pages/pg-1/region', json: { regionId: 'a' } })
  assert.deepEqual(pedido('borrar', ['pg-1']), { metodo: 'DELETE', ruta: '/api/canvas/pages/pg-1' })
  assert.deepEqual(pedido('mover', [], '{"accion":"mover"}'), { metodo: 'PATCH', ruta: '/api/canvas/folders', json: { accion: 'mover' } })
  for (const [o, a] of [['pagina', ['../x']], ['compilar', ['no json']], ['crear', []], ['otra', []], ['paginas', ['x']]]) assert.ok(pedido(o, a).error, `${o} ${a}`)
})

test('lienzo.mjs: fuera de la app lo dice; dentro, lee y escribe sin imprimir el pase', async () => {
  const PASE = 'q'.repeat(64)
  const vistos = []
  const srv = createServer((req, res) => {
    let cuerpo = ''
    req.on('data', (d) => { cuerpo += d })
    req.on('end', () => {
      vistos.push({ metodo: req.method, url: req.url, auth: req.headers.authorization, cuerpo })
      if (req.headers.authorization !== `Bearer ${PASE}`) { res.writeHead(401); res.end('{"error":"Abre Neurona desde la app"}'); return }
      res.setHeader('Content-Type', 'application/json')
      if (req.url === '/api/canvas/pages' && req.method === 'GET') { res.end(JSON.stringify({ ok: true, paginas: [{ id: 'pg-1', nombre: 'Mapa' }], eco: PASE })); return }
      res.end(JSON.stringify({ ok: true, metodo: req.method }))
    })
  })
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok))
  const origen = `http://127.0.0.1:${srv.address().port}`
  const correr = (args, env, entrada = '') => new Promise((ok) => {
    const h = spawn(process.execPath, [LIENZO, ...args], { env: { PATH: process.env.PATH, ...env } })
    let out = ''
    h.stdout.on('data', (d) => { out += d })
    h.on('close', (status) => ok({ status, out }))
    h.stdin.end(entrada)
  })
  try {
    assert.match((await correr(['paginas'], {})).out, /^ESTADO=FUERA_DE_LA_APP$/m)
    assert.match((await correr(['paginas'], { MISSION_CONTROL_ORIGIN: 'https://otro.sitio', ARBRAIN_PASE_AGENTE: PASE })).out, /^ESTADO=FUERA_DE_LA_APP$/m)
    assert.match((await correr(['paginas'], { MISSION_CONTROL_ORIGIN: origen })).out, /^ESTADO=SIN_PASE$/m)
    const env = { MISSION_CONTROL_ORIGIN: origen, ARBRAIN_PASE_AGENTE: PASE }
    let r = await correr(['paginas'], env)
    assert.equal(r.status, 0)
    assert.match(r.out, /"nombre":"Mapa"/)
    assert.doesNotMatch(r.out, new RegExp(PASE)) // ni aunque la app lo devolviera
    r = await correr(['dibujar', 'pg-1'], env, '{"regionId":"modelo","spec":{"nodes":[]}}')
    assert.match(r.out, /"metodo":"POST"/)
    assert.deepEqual(JSON.parse(vistos.at(-1).cuerpo), { regionId: 'modelo', spec: { nodes: [] } })
    assert.equal(vistos.at(-1).url, '/api/canvas/pages/pg-1/region')
    r = await correr(['paginas'], { ...env, ARBRAIN_PASE_AGENTE: 'otro' })
    assert.equal(r.status, 1)
    assert.match(r.out, /^ERROR=401$/m)
  } finally { srv.close() }
})
