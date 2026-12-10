/**
 * Voz en vivo, pieza V3 (Neurona Labs, 2-dic 2026): la puerta local `/api/voz` y los cuatro botones del módulo de voz.
 *
 * Lo que se prueba, de punta a punta sin Next ni modelo (un daemon falso responde como el de verdad):
 *   - credencial mala, ausente, corta, por cookie, por otro Host o desde una página: rechazo;
 *   - la credencial de voz no abre el chat, las respuestas a preguntas ni las confirmaciones (proxy de la edición cliente);
 *   - la voz no puede aprobar: no hay ruta para contestar, y un turno que espera un clic se queda esperando;
 *   - el recado llega al daemon marcado `origen: 'voz'`, con prefijo (nunca un comando «/») y sin campos de más;
 *   - la voz solo lee SUS folios; la ficha sale del calendario y los objetivos del cerebro, sin modelo;
 *   - el motor le da la credencial a la web (no al daemon) y el preludio no la deja pasar a los hijos de la web;
 *   - el cliente del módulo (neurona/voz/cerebro.mjs) habla con la puerta y regresa siempre texto hablable.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'

const RAIZ = join(import.meta.dirname, '..', '..')
const TOKEN_VOZ = 'v'.repeat(20) + 'c'.repeat(24)
const TOKEN_DAEMON = 'd'.repeat(48)
const DATOS = mkdtempSync(join(tmpdir(), 'voz-datos-'))
const CEREBRO = mkdtempSync(join(tmpdir(), 'voz-cerebro-'))

// Antes de cargar nada: edición cliente, credenciales de este «arranque» y carpetas de prueba.
Object.assign(process.env, {
  ARBRAIN_EDICION: 'cliente', ARBRAIN_VOZ_TOKEN: TOKEN_VOZ, OPENCLAW_GATEWAY_TOKEN: TOKEN_DAEMON,
  ARBRAIN_DATA_DIR: DATOS, ARBRAIN_HOME: CEREBRO, ARBRAIN_DESKTOP_SECRET: 's'.repeat(40),
})

// Se cargan en `before` (tsx compila a CJS: sin await de primer nivel), ya con el entorno de arriba.
let P: typeof import('../../src/lib/voz/puerta')
let PX: typeof import('../../src/lib/proxy-cliente')
let NR: typeof import('next/server')
type Cerebro = { [boton in 'consultar' | 'encargar' | 'estado']: (texto: string) => Promise<string> } & { ficha: () => Promise<string>; salud: () => Promise<boolean>; ejecutar: (n: string, a: object) => Promise<string> }
let CM: { crearCerebro: (op: Record<string, unknown>) => Cerebro; HERRAMIENTAS: { name: string }[] }
let SC: typeof import('../../src/lib/supabase/service')

// ── Daemon falso: acepta recados y cuenta turnos como el de verdad ─────────────────────────────────────────────────
type Turno = { status: string; events: { event: Record<string, unknown> }[] }
const turnos = new Map<string, Turno>()
const recibidos: Record<string, unknown>[] = []
/** Tarjetas del freno que el daemon falso enseña en GET /confirmaciones (como `store.pendientes()`). */
let tarjetas: { conversacion: string; frase: string; estado: string; creada: number }[] = []
let siguienteEstado: Turno = { status: 'completed', events: [{ event: { type: 'text_delta', text: 'Hoy ' } }, { event: { type: 'text_delta', text: 'tienes dos juntas.' } }] }
const daemon = http.createServer(async (req, res) => {
  let cuerpo = ''
  for await (const c of req) cuerpo += c
  const b = JSON.parse(cuerpo || '{}') as Record<string, unknown>
  const responder = (s: number, j: unknown) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(j)) }
  if (req.headers.authorization !== `Bearer ${TOKEN_DAEMON}`) return responder(401, { error: 'no' })
  if (req.method === 'GET' && req.url === '/confirmaciones') return responder(200, { pendientes: tarjetas, terminadas: [] })
  if (req.url === '/chat/stream') {
    recibidos.push(b)
    turnos.set(String(b.turnId), structuredClone(siguienteEstado))
    return responder(202, { accepted: true, turnId: b.turnId, status: 'queued' })
  }
  if (req.url === '/chat/turn') {
    const t = turnos.get(String(b.turnId))
    if (!t) return responder(404, { error: 'no existe' })
    return responder(200, { turn: { status: t.status }, events: t.events, hasMore: false, nextCursor: t.events.length, snapshot: null })
  }
  responder(404, {})
})
let D: { url: string; token: string }

// La «web»: las mismas cuatro rutas que src/app/api/voz/*/route.ts, sobre el mismo núcleo (sin Next).
const web = http.createServer(async (req, res) => {
  let cuerpo = ''
  for await (const c of req) cuerpo += c
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
  const request = new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, ...(cuerpo ? { body: cuerpo } : {}) })
  const ruta = (req.url ?? '').split('?')[0]
  const json = () => request.clone().json().catch(() => ({}))
  const r = ruta === '/api/voz/recado' ? await P.atenderVoz(request, async () => P.dejarRecado(await json(), D))
    : ruta === '/api/voz/estado' ? await P.atenderVoz(request, async () => P.estadoDeFolio(await json(), D))
      : ruta === '/api/voz/ficha' ? await P.atenderVoz(request, async () => P.fichaDelDia())
        : ruta === '/api/voz/salud' ? await P.atenderVoz(request, async () => ({ ok: true }))
          : Response.json({}, { status: 404 })
  res.writeHead(r.status, { 'Content-Type': 'application/json' })
  res.end(await r.text())
})
let WEB = ''

before(async () => {
  P = await import('../../src/lib/voz/puerta')
  PX = await import('../../src/lib/proxy-cliente')
  NR = await import('next/server')
  CM = await import('../../../neurona/voz/cerebro.mjs') as unknown as typeof CM
  SC = await import('../../src/lib/supabase/service')
  await new Promise<void>((r) => daemon.listen(0, '127.0.0.1', r))
  await new Promise<void>((r) => web.listen(0, '127.0.0.1', r))
  D = { url: `http://127.0.0.1:${(daemon.address() as AddressInfo).port}`, token: TOKEN_DAEMON }
  WEB = `http://127.0.0.1:${(web.address() as AddressInfo).port}`
})
after(() => { daemon.close(); web.close() })

const pedido = (ruta: string, op: { token?: string | null; host?: string; origin?: string; cookie?: string; body?: unknown } = {}) => {
  const h = new Headers({ host: op.host ?? '127.0.0.1:4399' })
  if (op.token !== null) h.set('authorization', `Bearer ${op.token ?? TOKEN_VOZ}`)
  if (op.origin) h.set('origin', op.origin)
  if (op.cookie) h.set('cookie', op.cookie)
  return new Request(`http://127.0.0.1:4399${ruta}`, { method: op.body === undefined ? 'GET' : 'POST', headers: h, ...(op.body === undefined ? {} : { body: JSON.stringify(op.body) }) })
}

// ── Credencial ───────────────────────────────────────────────────────────────────────────────────────────────────
test('credencial: solo la de este arranque abre la puerta', () => {
  assert.equal(P.credencialDeVoz(`Bearer ${TOKEN_VOZ}`), true)
  assert.equal(P.credencialDeVoz(`bearer ${TOKEN_VOZ}`), true)
  assert.equal(P.credencialDeVoz(`Bearer ${TOKEN_VOZ}x`), false)
  assert.equal(P.credencialDeVoz(`Bearer ${TOKEN_VOZ.slice(0, -1)}X`), false)
  assert.equal(P.credencialDeVoz(`Bearer ${TOKEN_DAEMON}`), false, 'el token del daemon no es la credencial de voz')
  assert.equal(P.credencialDeVoz(TOKEN_VOZ), false, 'sin «Bearer» no vale')
  assert.equal(P.credencialDeVoz(null), false)
  assert.equal(P.credencialDeVoz('Bearer corto', { ARBRAIN_VOZ_TOKEN: 'corto' }), false, 'una credencial corta nunca vale')
  assert.equal(P.credencialDeVoz('Bearer ', { ARBRAIN_VOZ_TOKEN: '' }), false, 'sin credencial configurada: nunca')
})

test('rechazos: credencial mala o ausente 401, cookie de la app 401, otro Host 421, una página 403, la instalación original 404', async () => {
  const llamada = (op: Parameters<typeof pedido>[1]) => P.atenderVoz(pedido('/api/voz/salud', op), async () => ({ ok: true }))
  assert.equal((await llamada({})).status, 200)
  assert.equal((await llamada({ token: 'x'.repeat(44) })).status, 401)
  assert.equal((await llamada({ token: null })).status, 401)
  assert.equal((await llamada({ token: null, cookie: `arbrain_escritorio=${'s'.repeat(40)}` })).status, 401, 'la sesión de la app no abre la voz')
  assert.equal((await llamada({ host: 'telefono.ejemplo.net' })).status, 421, 'por el teléfono no se llega a la voz')
  assert.equal((await llamada({ host: 'atacante.com' })).status, 421)
  assert.equal((await llamada({ origin: 'http://127.0.0.1:4399' })).status, 403, 'una página web no habla con la voz')
  assert.equal((await P.atenderVoz(pedido('/api/voz/salud'), async () => ({ ok: true }), { ...process.env, ARBRAIN_EDICION: 'original' })).status, 404)
  // Lo rechazado no toca nada: el trabajo ni se llama.
  let llamado = false
  await P.atenderVoz(pedido('/api/voz/recado', { token: 'x'.repeat(44), body: { texto: 'hola' } }), async () => { llamado = true })
  assert.equal(llamado, false)
})

// ── La credencial de voz no abre nada más ────────────────────────────────────────────────────────────────────────
test('proxy: /api/voz pasa a su ruta (que exige su credencial); con la de voz, el chat y las confirmaciones dan 401', () => {
  assert.deepEqual(PX.decidirCliente('/api/voz/recado', false, true), { tipo: 'pasa' })
  for (const ruta of ['/api/chat/answer', '/api/chat/stream', '/api/chat/sessions', '/api/confirmaciones', '/api/permisos', '/api/canvas', '/api/llaves']) {
    assert.equal(PX.bearerDelDaemon(ruta, `Bearer ${TOKEN_VOZ}`), false, `${ruta}: la credencial de voz no es el Bearer del daemon`)
  }
  for (const ruta of ['/api/chat/answer', '/api/confirmaciones', '/api/chat/stream', '/api/permisos']) {
    const r = PX.proxyCliente(new NR.NextRequest(`http://127.0.0.1:4399${ruta}`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN_VOZ}`, host: '127.0.0.1:4399' }, body: '{}' }))
    assert.ok(r.status === 401 || r.status === 404, `${ruta} con la credencial de voz: ${r.status}`)
  }
  const voz = PX.proxyCliente(new NR.NextRequest('http://127.0.0.1:4399/api/voz/recado', { method: 'POST', headers: { authorization: `Bearer ${TOKEN_VOZ}`, host: '127.0.0.1:4399' }, body: '{}' }))
  assert.equal(voz.headers.get('x-middleware-next'), '1', '/api/voz sí llega a su ruta')
})

test('la puerta no tiene ruta para contestar ni aprobar: solo recado, estado, ficha y salud', () => {
  const rutas = readdirSync(join(RAIZ, 'src/app/api/voz')).sort()
  assert.deepEqual(rutas, ['estado', 'ficha', 'recado', 'salud'])
  for (const r of rutas) {
    const fuente = readFileSync(join(RAIZ, 'src/app/api/voz', r, 'route.ts'), 'utf8')
    assert.match(fuente, /return atenderVoz\(request,/, `${r}: lo primero es la credencial`)
    assert.doesNotMatch(fuente, /answer|confirm|aprobar|requireChatPrincipal/i, `${r}: nada de contestar o aprobar`)
  }
  assert.deepEqual(CM.HERRAMIENTAS.map((h) => h.name), ['consultar', 'encargar', 'estado', 'ficha'])
})

// ── Recado, folio y estado ───────────────────────────────────────────────────────────────────────────────────────
test('recado: llega al daemon marcado como voz, con prefijo, en una conversación propia y sin campos de más', async () => {
  recibidos.length = 0
  const r1 = await P.atenderVoz(pedido('/api/voz/recado', { body: {} }), async () => P.dejarRecado({ texto: '/borra todo', rapido: true }, D))
  assert.equal(r1.status, 200)
  const { folio } = await r1.json() as { folio: string }
  assert.match(folio, /^V-\d+$/)
  const b = recibidos[0]
  assert.equal(b.origen, 'voz', 'el freno de las manos no lo toma como cita de la persona')
  assert.equal(b.acceptOnly, true)
  assert.equal(b.effort, 'low')
  assert.ok(String(b.message).startsWith(P.PREFIJO_RECADO), 'prefijo: nunca empieza con «/» (no es un comando)')
  assert.ok(!String(b.message).startsWith('/'))
  assert.deepEqual(Object.keys(b).sort(), ['acceptOnly', 'account', 'chatSessionId', 'effort', 'message', 'origen', 'ownerId', 'source', 'turnId', 'verifiedConversation'])
  // La conversación existe en la base local con su nombre, y el segundo recado va a la misma.
  const { data } = await SC.createServiceClient().from('chat_sessions').select('id, title').eq('id', String(b.chatSessionId)).maybeSingle()
  assert.equal((data as { title: string } | null)?.title, P.TITULO_CONVERSACION)
  // Otra consulta va a la misma; un encargo abre su propia conversación (no deja en fila a las consultas).
  await P.dejarRecado({ texto: 'otra pregunta', rapido: true }, D)
  assert.equal(recibidos[1].chatSessionId, b.chatSessionId)
  await P.dejarRecado({ texto: 'otro encargo' }, D)
  assert.notEqual(recibidos[2].chatSessionId, b.chatSessionId)
  assert.equal(recibidos[2].effort, undefined)
  const enc = await SC.createServiceClient().from('chat_sessions').select('title').eq('id', String(recibidos[2].chatSessionId)).maybeSingle()
  assert.equal((enc.data as { title: string } | null)?.title, `${P.TITULO_ENCARGO} V-3`, 'el encargo lleva su folio en el título')
  // Estado propio privado, sin secretos.
  const ruta = join(DATOS, 'voz', 'estado.json')
  assert.equal(statSync(ruta).mode & 0o777, 0o600)
  assert.ok(!readFileSync(ruta, 'utf8').includes(TOKEN_VOZ))
})

test('recado: vacío 400, demasiado largo 413', async () => {
  const r = (texto: unknown) => P.atenderVoz(pedido('/api/voz/recado', { body: {} }), async () => P.dejarRecado({ texto }, D))
  assert.equal((await r('   ')).status, 400)
  assert.equal((await r(42)).status, 400)
  assert.equal((await r('x'.repeat(P.MAX_TEXTO + 1))).status, 413)
})

test('estado: reconstruye la respuesta; un turno que espera un clic se queda esperando (la voz no puede contestar)', async () => {
  siguienteEstado = { status: 'completed', events: [{ event: { type: 'text_delta', text: 'Hoy ' } }, { event: { type: 'text_delta', text: 'tienes dos juntas.' } }] }
  const { folio } = await P.dejarRecado({ texto: '¿qué tengo hoy?', rapido: true }, D)
  const e = await P.estadoDeFolio({ folio: folio.toLowerCase().replace('-', ' ') }, D)
  assert.deepEqual({ status: e.status, texto: e.texto }, { status: 'completed', texto: 'Hoy tienes dos juntas.' })

  siguienteEstado = { status: 'waiting', events: [{ event: { type: 'ask_user_question', requestId: 'r1', questions: [{ question: '¿Mando el correo?' }] } }] }
  const espera = await P.dejarRecado({ texto: 'manda el correo a mi socio' }, D)
  const w = await P.estadoDeFolio(espera, D)
  assert.equal(w.status, 'waiting')
  assert.deepEqual(w.preguntas, ['¿Mando el correo?'])
})

test('estado: solo los folios de la voz; otro id no lee nada (ni llega al daemon)', async () => {
  const antes = turnos.size
  for (const folio of ['V-9999', 'A-1', '00000000-0000-4000-8000-000000000001', '../x']) {
    const e = await P.estadoDeFolio({ folio }, D)
    assert.equal(e.status, 'desconocido')
    assert.equal(e.texto, '')
  }
  assert.equal(turnos.size, antes)
  assert.equal(P.normalizarFolio('v3'), 'V-3')
  assert.equal(P.normalizarFolio(' 12 '), 'V-12')
})

test('daemon apagado: error claro, sin folio fantasma', async () => {
  const antes = P.leerEstado().siguiente
  const r = await P.atenderVoz(pedido('/api/voz/recado', { body: {} }), async () => P.dejarRecado({ texto: 'hola' }, { url: 'http://127.0.0.1:9', token: TOKEN_DAEMON }))
  assert.equal(r.status, 503)
  assert.equal(P.leerEstado().siguiente, antes)
})

// ── Ficha ────────────────────────────────────────────────────────────────────────────────────────────────────────
test('ficha: del calendario y los objetivos del cerebro, hablable y sin rutas; sin fuentes no dice «nada»', () => {
  assert.match(P.fichaDelDia().texto, /Todavía no tengo tu agenda/)
  mkdirSync(join(CEREBRO, '.claude/plan'), { recursive: true })
  const hoy = new Date()
  const iso = (h: number) => { const d = new Date(hoy); d.setHours(h, 0, 0, 0); return d.toISOString() }
  writeFileSync(join(CEREBRO, '.claude/plan/calendario.json'), JSON.stringify({
    eventos: [{ titulo: 'Junta con el equipo', inicio: iso(23), fin: iso(23) }],
    tareas: [{ titulo: 'Pagar renta en ~/docs/renta.pdf', prioridad: 1, hecha: false }],
  }))
  const t = P.fichaDelDia().texto
  assert.match(t, /^Actualizada el /)
  assert.match(t, /Lo urgente: Pagar renta en\./)
  assert.ok(!t.includes('~/') && !t.includes('/docs'))
  assert.ok(t.trimEnd().split('\n').length <= 10)
})

// ── Motor y preludio: la credencial va a la web, nunca al daemon ni a los hijos de la web ─────────────────────────
test('el motor crea la credencial en cada arranque y se la da a la web, no al daemon', () => {
  const s = readFileSync(join(RAIZ, 'scripts/servidor.mjs'), 'utf8')
  assert.match(s, /S\.secretos = \{[^}]*voz: secreto\(\)/)
  const web = s.slice(s.indexOf('function lanzarWeb()'), s.indexOf('function vigilar('))
  const daemonF = s.slice(s.indexOf('function lanzarDaemon()'), s.indexOf('function lanzarWeb()'))
  assert.match(web, /ARBRAIN_VOZ_TOKEN: S\.secretos\.voz/)
  assert.doesNotMatch(daemonF, /VOZ_TOKEN|secretos\.voz/)
  const rutas = readFileSync(join(RAIZ, 'scripts/servidor/rutas.mjs'), 'utf8')
  assert.match(rutas.slice(rutas.indexOf('export const PROHIBIDAS')), /'ARBRAIN_VOZ_TOKEN'/)
})

test('preludio: la credencial llega a la web por su entrada y no pasa a sus hijos', async () => {
  const { PRELUDIO_WEB } = await import('../../scripts/servidor/preludio-web.mjs')
  const dir = mkdtempSync(join(tmpdir(), 'voz-preludio-'))
  const guion = join(dir, 'web.js')
  writeFileSync(guion, `const cp=require('child_process');const hijo=cp.execFileSync(process.execPath,['-e','process.stdout.write(String(process.env.ARBRAIN_VOZ_TOKEN))']).toString();process.stdout.write(JSON.stringify({web:(process.env.ARBRAIN_VOZ_TOKEN||'').length,hijo}))`)
  const env = { PATH: process.env.PATH ?? '', ARBRAIN_SECRETOS: 'stdin' } as unknown as NodeJS.ProcessEnv
  const salida = execFileSync(process.execPath, ['-e', PRELUDIO_WEB, guion], { env, input: JSON.stringify({ ARBRAIN_VOZ_TOKEN: TOKEN_VOZ }) + '\n' }).toString()
  assert.deepEqual(JSON.parse(salida), { web: TOKEN_VOZ.length, hijo: 'undefined' })
})

// ── El cliente del módulo de voz contra la puerta ─────────────────────────────────────────────────────────────────
test('encargo que el daemon no acepta: el reintento reusa su conversación (no deja otra vacía)', async () => {
  const antes = P.leerEstado()
  const mala = { url: D.url, token: 'x'.repeat(48) } // el daemon responde 401
  const r = await P.atenderVoz(pedido('/api/voz/recado', { body: {} }), async () => P.dejarRecado({ texto: 'arma el informe' }, mala))
  assert.equal(r.status, 502)
  const sinUsar = P.leerEstado().encargoSinUsar
  assert.equal(sinUsar?.folio, `V-${antes.siguiente}`)
  assert.equal(P.leerEstado().siguiente, antes.siguiente, 'sin folio fantasma')
  const n = recibidos.length
  const { folio } = await P.dejarRecado({ texto: 'arma el informe' }, D)
  assert.equal(folio, sinUsar!.folio)
  assert.equal(recibidos[n].chatSessionId, sinUsar!.conversacion, 'misma conversación, con el mismo folio en el título')
  assert.equal(P.leerEstado().encargoSinUsar, null)
  // Se «envejece» este encargo para que no cuente en el tope de las pruebas que siguen.
  const ruta = join(DATOS, 'voz', 'estado.json')
  const e = JSON.parse(readFileSync(ruta, 'utf8'))
  e.folios[folio].creado = new Date(Date.now() - 60 * 60_000).toISOString()
  writeFileSync(ruta, JSON.stringify(e))
})

test('estado sin folio: el último encargo (la voz no recuerda el folio en otra llamada)', async () => {
  const ultimo = P.ultimoEnSegundoPlano(P.leerEstado())
  assert.ok(ultimo)
  siguienteEstado = { status: 'completed', events: [{ event: { type: 'result', text: 'Ya quedó.' } }] }
  const r = await P.estadoDeFolio({}, D)
  assert.equal(r.folio, ultimo)
  assert.equal(P.ultimoEnSegundoPlano({ conversacion: null, siguiente: 1, folios: {} }), null)
  const c = CM.crearCerebro({ url: WEB, token: TOKEN_VOZ, intervaloMs: 20 })
  assert.equal(typeof await c.estado(''), 'string')
})

test('cerebro.mjs: los cuatro botones contra la puerta, siempre texto hablable', async () => {
  siguienteEstado = { status: 'completed', events: [{ event: { type: 'result', text: 'Tienes dos juntas.' } }] }
  const c = CM.crearCerebro({ url: WEB, token: TOKEN_VOZ, intervaloMs: 20 })
  assert.equal(await c.salud(), true)
  assert.equal(await c.consultar('¿qué tengo hoy?'), 'Tienes dos juntas.')
  const enc = await c.encargar('prepara la propuesta')
  const folio = /folio:? (V-\d+)/i.exec(enc)?.[1]
  assert.ok(folio, enc)
  assert.equal(await c.estado(folio!), 'Tienes dos juntas.')
  assert.match(await c.ficha(), /^Actualizada el /)
  assert.match(await c.ejecutar('aprobar', {}), /Solo puedo consultar, encargar, ver el estado o leer la ficha/)

  siguienteEstado = { status: 'waiting', events: [{ event: { type: 'ask_user_question', requestId: 'r', questions: [{ question: '¿Lo publico?' }] } }] }
  assert.match(await c.consultar('publica el post'), /necesita tu confirmación en pantalla[\s\S]*¿Lo publico\?[\s\S]*no puedo aprobarlo/)

  const mala = CM.crearCerebro({ url: WEB, token: 'x'.repeat(44) })
  assert.equal(await mala.salud(), false)
  assert.match(await mala.consultar('hola'), /no reconoce mi credencial/)
  assert.throws(() => CM.crearCerebro({ url: 'https://ejemplo.com', token: TOKEN_VOZ }), /solo vive en esta computadora/)
})

test('consulta en segundo plano: queda marcada y «¿cómo va?» sin folio la encuentra', async () => {
  siguienteEstado = { status: 'running', events: [] }
  const { folio } = await P.dejarRecado({ texto: 'manda el correo a mi contador', rapido: true }, D)
  assert.notEqual(P.ultimoEnSegundoPlano(P.leerEstado()), folio, 'una consulta normal no cuenta')
  await P.estadoDeFolio({ folio, enSegundoPlano: true }, D)
  assert.equal(P.leerEstado().folios[folio].segundoPlano, true)
  assert.equal(P.ultimoEnSegundoPlano(P.leerEstado()), folio)
  assert.equal((await P.estadoDeFolio({}, D)).folio, folio)
})

test('consultas: si la última sigue trabajando o espera un clic, la siguiente abre otra «Voz en vivo» (no queda en fila)', async () => {
  const antes = P.leerEstado().conversacion
  // La consulta anterior (de la prueba de arriba) sigue «running»: la siguiente no va detrás.
  siguienteEstado = { status: 'waiting', events: [] }
  await P.dejarRecado({ texto: '¿qué sabes de mi negocio?', rapido: true }, D)
  const nueva = P.leerEstado().conversacion
  assert.notEqual(nueva, antes)
  // Esta espera un clic (algo delicado): la siguiente tampoco queda detrás.
  siguienteEstado = { status: 'completed', events: [{ event: { type: 'result', text: 'ok' } }] }
  await P.dejarRecado({ texto: 'otra pregunta', rapido: true }, D)
  const tercera = P.leerEstado().conversacion
  assert.notEqual(tercera, nueva)
  // Y si la última ya terminó, la siguiente sigue en la misma.
  await P.dejarRecado({ texto: 'una más', rapido: true }, D)
  assert.equal(P.leerEstado().conversacion, tercera)
  // Si la actual se ocupa pero una de antes ya quedó libre, se reusa esa (no se abre otra más).
  const e = P.leerEstado()
  for (const f of Object.values(e.folios)) if (f.conversacion === antes) turnos.get(f.turnId)!.status = 'completed'
  siguienteEstado = { status: 'running', events: [] }
  await P.dejarRecado({ texto: 'algo que tarda', rapido: true }, D)
  assert.equal(P.leerEstado().conversacion, tercera)
  await P.dejarRecado({ texto: 'y otra', rapido: true }, D)
  assert.equal(P.leerEstado().conversacion, antes, 'reusa la «Voz en vivo» libre')
  const { data } = await SC.createServiceClient().from('chat_sessions').select('title').eq('id', String(tercera)).maybeSingle()
  assert.equal((data as { title: string } | null)?.title, P.TITULO_CONVERSACION)
})

test('freno de clientes: con una tarjeta pendiente en su conversación, el folio se ve «esperando» con la frase', async () => {
  siguienteEstado = { status: 'running', events: [] }
  const { folio } = await P.dejarRecado({ texto: 'manda el correo a mi contador', rapido: true }, D)
  const conv = P.leerEstado().folios[folio].conversacion
  assert.equal((await P.estadoDeFolio({ folio }, D)).status, 'running', 'sin tarjeta, sigue trabajando')
  tarjetas = [{ conversacion: 'otra-conversacion', frase: 'Borrar un archivo', estado: 'pendiente', creada: Date.now() }]
  assert.equal((await P.estadoDeFolio({ folio }, D)).status, 'running', 'la tarjeta de otra conversación no cuenta')
  // Una tarjeta de un turno anterior de la misma conversación (ya en la cola, sin clic) no es de este turno.
  tarjetas = [{ conversacion: conv, frase: 'Mandar un correo (de antes)', estado: 'en_cola', creada: Date.now() - 10 * 60_000 }]
  assert.equal((await P.estadoDeFolio({ folio }, D)).status, 'running', 'una tarjeta en la cola de antes no cuenta')
  tarjetas = [{ conversacion: conv, frase: 'Mandar un correo (de antes)', estado: 'pendiente', creada: Date.now() - 10 * 60_000 }]
  assert.equal((await P.estadoDeFolio({ folio }, D)).status, 'running', 'una tarjeta creada antes del turno no cuenta')
  tarjetas = [{ conversacion: conv, frase: 'Mandar un correo a tu contador', estado: 'pendiente', creada: Date.now() }]
  const r = await P.estadoDeFolio({ folio }, D)
  assert.equal(r.status, 'waiting')
  assert.deepEqual(r.preguntas, ['Mandar un correo a tu contador'])
  tarjetas = []
})

test('encargos: con el tope de la ventana, el siguiente se rechaza (429) sin llegar al daemon; las consultas siguen', async () => {
  const antes = recibidos.length
  const r = await P.atenderVoz(pedido('/api/voz/recado', { body: {} }), async () => P.dejarRecado({ texto: 'otro encargo más' }, D))
  assert.equal(r.status, 429)
  assert.match(String(((await r.json()) as { error?: string }).error), /encargos de los últimos minutos/)
  assert.equal(recibidos.length, antes, 'el encargo de más no llega al daemon')
  await P.dejarRecado({ texto: 'una pregunta', rapido: true }, D)
  assert.equal(recibidos.length, antes + 1)
})
