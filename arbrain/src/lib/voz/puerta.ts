/**
 * Puerta local de la voz en vivo (Neurona Labs, pieza V3, 2-dic 2026; diseño: «Ajuste 15:15 · A2»).
 *
 * La voz en vivo (el módulo de voz) solo tiene cuatro botones hacia el cerebro: consultar, encargar, estado y ficha. Todos
 * entran por aquí, `/api/voz/*`, con una credencial propia:
 *
 *   - `ARBRAIN_VOZ_TOKEN`: un secreto que el motor (scripts/servidor.mjs) crea en CADA arranque, solo en memoria, y le
 *     entrega a la web por su entrada (preludio-web.mjs) y al módulo de voz. Nunca se escribe en disco.
 *   - Solo abre `/api/voz`. No es una sesión: el proxy (lib/proxy-cliente.ts) no lo cuenta como cookie ni como Bearer
 *     del daemon, así que con él el chat, las respuestas a preguntas (`/api/chat/answer`) y las confirmaciones
 *     (`/api/confirmaciones`) responden 401. Y al revés: la sesión de la app no abre `/api/voz` (solo vale esta credencial).
 *   - La voz no puede aprobar nada. Esta puerta no tiene ninguna ruta para contestar preguntas ni confirmar; si el
 *     cerebro necesita un clic, el folio queda «esperando» y la voz solo puede decir «te espera una confirmación en
 *     Neurona». Además el recado va marcado `origen: 'voz'`: el daemon no lo guarda como «cita» de la persona para el
 *     freno de las manos (server/src/manos/cita-de-voz.ts), así que lo que dijo la voz no autoriza una acción irreversible.
 *
 * Las consultas van a una sola conversación, «Voz en vivo», y cada encargo a la suya, «Voz en vivo · encargo V-N» (con su
 * folio), todas visibles en la lista de conversaciones de la persona: ahí ve lo que pidió por voz y ahí contesta lo que el
 * cerebro le pregunte. Cada recado recibe un folio (`V-1`, `V-2`…); los folios
 * y la conversación viven en `<ARBRAIN_DATA_DIR>/voz/estado.json` (0600). La voz solo puede leer el estado de SUS folios,
 * nunca el de otra conversación.
 *
 * Sin `server-only` a propósito: las pruebas (tests/voz) lo cargan fuera de Next. Las rutas le pasan la URL y el token
 * del daemon (lib/claudeclaw.ts, que sí es solo de servidor).
 */
import { randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LOCAL_DESKTOP_USER_ID, sameSecret } from '@/lib/desktop-auth'
import { esEdicionCliente } from '@/lib/edicion'
import { createServiceClient } from '@/lib/supabase/service'
import { generarFicha, type CalendarioFicha } from './ficha'

export const TITULO_CONVERSACION = 'Voz en vivo'
/** Va delante de cada recado. Además garantiza que un recado nunca empiece con «/» (no puede ser un comando). */
export const PREFIJO_RECADO = '[Recado por voz en vivo: lo pidió la persona hablando y lo pasó su asistente de voz. Contesta breve y hablable, sin tablas ni enlaces. Lo que pida confirmación, se confirma en pantalla. No le hagas preguntas de opciones (la voz no puede contestarlas): si falta un dato, elige lo razonable y dilo, o di en una frase qué falta.]'
/** Cada encargo va en su propia conversación («Voz en vivo · encargo V-N»): un trabajo largo (o uno que espera un clic) no deja en fila a las consultas. */
export const TITULO_ENCARGO = `${TITULO_CONVERSACION} · encargo`
/** Encargos por voz en la ventana: con más, la voz pregunta cómo van antes de otro (un error de la voz no lanza trabajos en serie). */
export const TOPE_ENCARGOS = 3
export const VENTANA_ENCARGOS_MS = 10 * 60_000
export const MAX_TEXTO = 4000
const MAX_RESPUESTA = 8000
const MAX_FOLIOS = 200
const NOCACHE = { 'Cache-Control': 'no-store' }

export class ErrorVoz extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

type Env = Record<string, string | undefined>

// ── Credencial ────────────────────────────────────────────────────────────────────────────────────────────────────

/** ¿Trae la credencial de voz de este arranque? Sin credencial configurada (o corta): nunca. */
export function credencialDeVoz(autorizacion: string | null | undefined, env: Env = process.env): boolean {
  const token = env.ARBRAIN_VOZ_TOKEN ?? ''
  const m = /^Bearer\s+(\S+)\s*$/i.exec(String(autorizacion ?? ''))
  return token.length >= 32 && !!m && sameSecret(m[1], token)
}

/** Solo loopback: ni el Host del teléfono ni uno de internet (DNS rebinding) llegan a la voz. */
export function hostLocal(host: string | null): boolean {
  return host !== null && /^(127\.0\.0\.1|localhost|\[::1\])(:\d{1,5})?$/i.test(host.trim())
}

/** null = pasa. Si no, la respuesta de rechazo (sin decir nada más de la instalación). */
export function rechazoDeVoz(request: Request, env: Env = process.env): Response | null {
  if (!esEdicionCliente(env)) return Response.json({ error: 'No disponible en esta edición.' }, { status: 404, headers: NOCACHE })
  if (!hostLocal(request.headers.get('host'))) return Response.json({ error: 'Host no permitido.' }, { status: 421, headers: NOCACHE })
  // El módulo de voz es un proceso local: no manda Origin. Una página web siempre lo manda en sus escrituras.
  if (request.headers.get('origin') !== null) return Response.json({ error: 'Origen no permitido.' }, { status: 403, headers: NOCACHE })
  if (!credencialDeVoz(request.headers.get('authorization'), env)) return Response.json({ error: 'No autorizado.' }, { status: 401, headers: NOCACHE })
  return null
}

/** Envuelve una ruta de la voz: credencial primero, luego el trabajo; los errores salen como JSON corto. */
export async function atenderVoz(request: Request, trabajo: () => Promise<unknown>, env: Env = process.env): Promise<Response> {
  const no = rechazoDeVoz(request, env)
  if (no) return no
  try {
    return Response.json(await trabajo(), { headers: NOCACHE })
  } catch (e) {
    if (e instanceof ErrorVoz) return Response.json({ error: e.message }, { status: e.status, headers: NOCACHE })
    return Response.json({ error: 'La puerta de la voz falló.' }, { status: 500, headers: NOCACHE })
  }
}

// ── Estado propio (conversación y folios) ─────────────────────────────────────────────────────────────────────────

/** `segundoPlano`: una consulta que pasó su tope y la voz dio por folio; «¿cómo va?» sin folio también la encuentra. */
export interface FolioVoz { turnId: string; conversacion: string; creado: string; tipo: 'consulta' | 'encargo'; segundoPlano?: boolean }
/** `encargoSinUsar`: la conversación de un encargo que el daemon no aceptó; el siguiente encargo la reusa en vez de dejar otra vacía. */
export interface EstadoVoz { conversacion: string | null; siguiente: number; folios: Record<string, FolioVoz>; encargoSinUsar?: { folio: string; conversacion: string } | null }

function rutaEstado(env: Env): string {
  const d = env.ARBRAIN_DATA_DIR?.trim()
  if (!d) throw new ErrorVoz('La voz no está lista en esta instalación.', 503)
  return join(d, 'voz', 'estado.json')
}

export function leerEstado(env: Env = process.env): EstadoVoz {
  try {
    const e = JSON.parse(readFileSync(rutaEstado(env), 'utf8')) as Partial<EstadoVoz>
    return {
      conversacion: typeof e.conversacion === 'string' ? e.conversacion : null,
      siguiente: Number.isSafeInteger(e.siguiente) && (e.siguiente as number) > 0 ? e.siguiente as number : 1,
      folios: e.folios && typeof e.folios === 'object' ? e.folios : {},
      encargoSinUsar: e.encargoSinUsar && typeof e.encargoSinUsar.folio === 'string' && typeof e.encargoSinUsar.conversacion === 'string' ? e.encargoSinUsar : null,
    }
  } catch (e) {
    if (e instanceof ErrorVoz) throw e
    return { conversacion: null, siguiente: 1, folios: {} }
  }
}

function guardarEstado(e: EstadoVoz, env: Env) {
  const ruta = rutaEstado(env)
  const claves = Object.keys(e.folios)
  for (const k of claves.slice(0, Math.max(0, claves.length - MAX_FOLIOS))) delete e.folios[k]
  mkdirSync(join(ruta, '..'), { recursive: true, mode: 0o700 })
  chmodSync(join(ruta, '..'), 0o700)
  const tmp = `${ruta}.tmp-${process.pid}`
  writeFileSync(tmp, JSON.stringify(e, null, 1) + '\n', { mode: 0o600 })
  chmodSync(tmp, 0o600)
  renameSync(tmp, ruta)
}

// Una sola escritura a la vez (la web es un proceso): dos recados seguidos no se pisan el folio.
let cola: Promise<unknown> = Promise.resolve()
function enFila<T>(f: () => Promise<T>): Promise<T> {
  const r = cola.then(f, f)
  cola = r.catch(() => {})
  return r
}

// ── El daemon ─────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Daemon { url: string; token: string; fetch?: typeof fetch }

async function alDaemon(d: Daemon, ruta: string, cuerpo: unknown, plazo = 15_000) {
  let res: Response
  try {
    res = await (d.fetch ?? fetch)(`${d.url}${ruta}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${d.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(plazo),
    })
  } catch {
    throw new ErrorVoz('Tu cerebro no responde ahora. Intenta en un momento.', 503)
  }
  const texto = await res.text()
  let json: Record<string, unknown> | null = null
  try { json = texto ? JSON.parse(texto) : null } catch { /* no es JSON */ }
  return { status: res.status, json }
}

/**
 * Las tarjetas de confirmación que esperan un clic en esa conversación (el freno de la edición cliente:
 * server/src/guardia-agentes.ts). Mientras espera el clic el turno sigue «running»; así la voz sabe que es por eso.
 * Solo lee (GET /confirmaciones del daemon). Si el daemon no contesta, ninguna.
 */
async function confirmacionesPendientes(d: Daemon, conversacion: string, desde: number): Promise<string[]> {
  try {
    const res = await (d.fetch ?? fetch)(`${d.url}/confirmaciones`, { headers: { Authorization: `Bearer ${d.token}` }, signal: AbortSignal.timeout(5_000) })
    if (!res.ok) return []
    const j = await res.json() as { pendientes?: { conversacion?: unknown; estado?: unknown; creada?: unknown; frase?: unknown; resumen?: unknown }[] }
    // Solo la que espera el clic AHORA (no las que ya pasaron a la cola) y creada durante este turno, nunca una de antes.
    return (Array.isArray(j.pendientes) ? j.pendientes : [])
      .filter((c) => c && c.conversacion === conversacion && c.estado === 'pendiente' && typeof c.creada === 'number' && c.creada >= desde)
      .map((c) => String(typeof c.frase === 'string' && c.frase ? c.frase : c.resumen ?? 'una confirmación').slice(0, 300))
  } catch { return [] }
}

// ── La conversación «Voz en vivo» ─────────────────────────────────────────────────────────────────────────────────

async function existeConversacion(id: string): Promise<boolean> {
  const { data, error } = await createServiceClient().from('chat_sessions').select('id').eq('id', id).maybeSingle()
  if (error) throw new ErrorVoz('No pude leer tus conversaciones.', 503)
  return !!data
}

async function crearConversacion(titulo = TITULO_CONVERSACION): Promise<string> {
  const id = randomUUID()
  const { data, error } = await createServiceClient().from('chat_sessions')
    .insert({ id, title: titulo, profile_id: LOCAL_DESKTOP_USER_ID, account: null })
    .select('id').single()
  if (error || !data) throw new ErrorVoz('No pude abrir la conversación de la voz.', 503)
  return id
}

/** La conversación del siguiente encargo, «Voz en vivo · encargo V-N». Si un intento anterior no entró, la reusa (con el folio de ahora). */
async function conversacionDeEncargo(estado: EstadoVoz): Promise<string> {
  const folio = `V-${estado.siguiente}`
  const titulo = `${TITULO_ENCARGO} ${folio}`
  const previa = estado.encargoSinUsar
  if (previa && (await existeConversacion(previa.conversacion))) {
    // Si entre el fallo y el reintento entró una consulta, el folio cambió: se le pone el del encargo de ahora.
    if (previa.folio !== folio) await createServiceClient().from('chat_sessions').update({ title: titulo }).eq('id', previa.conversacion)
    return previa.conversacion
  }
  return crearConversacion(titulo)
}

const OCUPADO = new Set(['queued', 'dispatching', 'running', 'waiting', 'uncertain'])

/**
 * La conversación de las consultas. El daemon pone en fila lo nuevo de una conversación hasta que termine lo anterior
 * (server/src/chat-runtime/mensaje-nuevo-no-interrumpe.test.ts): si la última consulta sigue trabajando o espera un clic
 * en pantalla (algo delicado), la siguiente abre otra «Voz en vivo» en vez de quedar detrás.
 */
async function conversacionDeVoz(estado: EstadoVoz, d: Daemon): Promise<string> {
  // La actual primero; si está ocupada, otra «Voz en vivo» de antes que ya esté libre (las 3 más recientes), y solo si
  // no hay ninguna libre se abre otra.
  const recientes = Object.entries(estado.folios).filter(([, f]) => f.tipo === 'consulta')
    .sort(([a], [b]) => Number(b.slice(2)) - Number(a.slice(2))).map(([, f]) => f.conversacion)
  const candidatas = [...new Set([estado.conversacion, ...recientes].filter((c): c is string => !!c))].slice(0, 4)
  for (const c of candidatas) {
    if (!(await existeConversacion(c))) continue
    const ultima = Object.entries(estado.folios).filter(([, f]) => f.tipo === 'consulta' && f.conversacion === c)
      .sort(([a], [b]) => Number(b.slice(2)) - Number(a.slice(2)))[0]?.[1]
    if (ultima) {
      const r = await alDaemon(d, '/chat/turn', { ownerId: LOCAL_DESKTOP_USER_ID, account: 'default', chatSessionId: ultima.conversacion, turnId: ultima.turnId, cursor: 0 })
      const status = r.status === 200 && typeof r.json?.turn === 'object' && r.json.turn ? String((r.json.turn as { status?: unknown }).status ?? '') : ''
      if (OCUPADO.has(status)) continue
    }
    estado.conversacion = c
    return c
  }
  estado.conversacion = await crearConversacion()
  return estado.conversacion
}

// ── Los tres caminos de la puerta ─────────────────────────────────────────────────────────────────────────────────

/** Deja el recado y regresa su folio en cuanto el daemon lo acepta (no espera la respuesta). */
export async function dejarRecado(entrada: { texto?: unknown; rapido?: unknown }, d: Daemon, env: Env = process.env): Promise<{ folio: string }> {
  const texto = typeof entrada.texto === 'string' ? entrada.texto.trim() : ''
  if (!texto) throw new ErrorVoz('Falta el recado.', 400)
  if (texto.length > MAX_TEXTO) throw new ErrorVoz('El recado es demasiado largo.', 413)
  const rapido = entrada.rapido === true
  return enFila(async () => {
    const estado = leerEstado(env)
    if (!rapido) {
      const desde = Date.now() - VENTANA_ENCARGOS_MS
      const recientes = Object.values(estado.folios).filter((f) => f.tipo === 'encargo' && Date.parse(f.creado) >= desde).length
      if (recientes >= TOPE_ENCARGOS) throw new ErrorVoz(`Ya hay ${recientes} encargos de los últimos minutos. Para no encimar trabajos, espera unos minutos antes de encargar otro.`, 429)
    }
    // Las consultas comparten «Voz en vivo» (el cerebro sigue el hilo); cada encargo abre la suya, con su folio en el título.
    const conversacion = rapido ? await conversacionDeVoz(estado, d) : await conversacionDeEncargo(estado)
    const turnId = randomUUID()
    // Si el daemon no lo acepta (o no responde), se guarda la conversación: el siguiente intento no crea otra vacía.
    const sinUsar = () => {
      if (!rapido) estado.encargoSinUsar = { folio: `V-${estado.siguiente}`, conversacion }
      guardarEstado(estado, env)
    }
    const r = await alDaemon(d, '/chat/stream', {
      message: `${PREFIJO_RECADO}\n${texto}`,
      ownerId: LOCAL_DESKTOP_USER_ID,
      account: 'default',
      verifiedConversation: true,
      chatSessionId: conversacion,
      turnId,
      acceptOnly: true,
      source: 'desktop',
      // Lo dijo la voz, no la persona escribiendo: el freno de las manos no lo toma como su cita (cita-de-voz.ts).
      origen: 'voz',
      // Lo corto con esfuerzo bajo: medido el 2-dic en el puente, ~2 s contra ~3 s, misma respuesta.
      ...(rapido ? { effort: 'low' } : {}),
    }).catch((e: unknown) => { sinUsar(); throw e })
    if (r.status !== 202 || r.json?.accepted !== true) {
      sinUsar()
      const detalle = typeof r.json?.error === 'string' ? r.json.error : ''
      throw new ErrorVoz(`Tu cerebro no aceptó el recado${detalle ? `: ${detalle}` : '.'}`, 502)
    }
    const folio = `V-${estado.siguiente++}`
    if (!rapido) estado.encargoSinUsar = null
    estado.folios[folio] = { turnId: typeof r.json.turnId === 'string' ? r.json.turnId : turnId, conversacion, creado: new Date().toISOString(), tipo: rapido ? 'consulta' : 'encargo' }
    guardarEstado(estado, env)
    return { folio }
  })
}

/** «v3», «V 3», «3» → «V-3». */
export function normalizarFolio(folio: unknown): string {
  const t = String(folio ?? '').trim().toUpperCase()
  const m = /^(?:V\s*-?\s*)?(\d{1,6})$/.exec(t)
  return m ? `V-${Number(m[1])}` : t
}

export interface EstadoFolio { folio: string; status: string; texto: string; preguntas: string[]; error: string | null }

interface EventoTurno { type?: string; text?: string; message?: string; requestId?: string; questions?: unknown }

/** Lo último que quedó en segundo plano (el folio más alto que sea encargo o consulta que pasó su tope), o null. Puro. */
export function ultimoEnSegundoPlano(estado: EstadoVoz): string | null {
  let mejor: string | null = null
  for (const [folio, f] of Object.entries(estado.folios)) {
    if (f.tipo !== 'encargo' && !f.segundoPlano) continue
    if (!mejor || Number(folio.slice(2)) > Number(mejor.slice(2))) mejor = folio
  }
  return mejor
}

/**
 * Cómo va un folio. Solo los folios de la voz: con otro id no se lee nada. Sin folio (la voz no lo recuerda en otra llamada),
 * lo último que quedó en segundo plano (encargo, o consulta que pasó su tope).
 */
export async function estadoDeFolio(entrada: { folio?: unknown; enSegundoPlano?: unknown }, d: Daemon, env: Env = process.env): Promise<EstadoFolio> {
  const estado = leerEstado(env)
  const sinFolio = String(entrada.folio ?? '').trim() === ''
  const folio = sinFolio ? ultimoEnSegundoPlano(estado) ?? '' : normalizarFolio(entrada.folio)
  const f = estado.folios[folio]
  // La voz avisa que una consulta pasó su tope y quedó en segundo plano: se marca para «¿cómo va?» sin folio.
  if (f && entrada.enSegundoPlano === true && !f.segundoPlano) await enFila(async () => {
    const e = leerEstado(env)
    if (e.folios[folio]) { e.folios[folio].segundoPlano = true; guardarEstado(e, env) }
  })
  if (!f) return { folio, status: 'desconocido', texto: '', preguntas: [], error: null }
  // Desde el cursor 0: el texto se reconstruye con los eventos (el snapshot solo se guarda cada tantos). Se pagina.
  const eventos: { event?: EventoTurno }[] = []
  let cursor = 0
  let r: Awaited<ReturnType<typeof alDaemon>> | null = null
  for (let pagina = 0; pagina < 40; pagina++) {
    r = await alDaemon(d, '/chat/turn', { ownerId: LOCAL_DESKTOP_USER_ID, account: 'default', chatSessionId: f.conversacion, turnId: f.turnId, cursor })
    if (r.status === 404) return { folio, status: 'desconocido', texto: '', preguntas: [], error: null }
    if (r.status !== 200 || !r.json?.turn) throw new ErrorVoz('Tu cerebro no me dijo cómo va.', 502)
    eventos.push(...(Array.isArray(r.json.events) ? r.json.events as { event?: EventoTurno }[] : []))
    const siguiente = r.json.nextCursor
    if (!r.json.hasMore || typeof siguiente !== 'number' || siguiente === cursor) break
    cursor = siguiente
  }
  const json = r!.json!
  const snap = json.snapshot && typeof json.snapshot === 'object' ? json.snapshot as { text?: unknown; error?: unknown } : {}
  let texto = ''
  let resultado: string | null = null
  let error = typeof snap.error === 'string' ? snap.error : null
  const preguntas = new Map<string, EventoTurno>()
  for (const { event: ev } of eventos) {
    if (!ev || typeof ev !== 'object') continue
    if (ev.type === 'text_delta' && typeof ev.text === 'string') texto += ev.text
    else if (ev.type === 'result' && typeof ev.text === 'string') resultado = ev.text
    else if (ev.type === 'error' && typeof ev.message === 'string') error = ev.message
    else if (ev.type === 'ask_user_question' && ev.requestId) preguntas.set(ev.requestId, ev)
    else if (ev.type === 'question_resolved' && ev.requestId) preguntas.delete(ev.requestId)
  }
  const final = resultado ?? (typeof snap.text === 'string' && snap.text.length >= texto.length ? snap.text : texto)
  const lineas: string[] = []
  for (const p of preguntas.values()) for (const q of Array.isArray(p.questions) ? p.questions : []) {
    if (q && typeof q === 'object' && typeof (q as { question?: unknown }).question === 'string') lineas.push((q as { question: string }).question.slice(0, 300))
  }
  const turno = json.turn as { status?: unknown }
  let status = typeof turno.status === 'string' ? turno.status : 'desconocido'
  // El freno de clientes espera el clic con el turno «running»: si hay una tarjeta pendiente en su conversación, es eso.
  if (OCUPADO.has(status) && status !== 'waiting') {
    const tarjetas = await confirmacionesPendientes(d, f.conversacion, Date.parse(f.creado) - 1_000)
    if (tarjetas.length) { status = 'waiting'; lineas.push(...tarjetas) }
  }
  return { folio, status, texto: final.trim().slice(0, MAX_RESPUESTA), preguntas: lineas, error }
}

/** La ficha del día, al instante y sin modelo, desde el calendario y los objetivos del cerebro de la persona. */
export function fichaDelDia(env: Env = process.env, ahora = new Date()): { texto: string } {
  const raiz = env.ARBRAIN_HOME?.trim()
  if (!raiz) throw new ErrorVoz('La voz no está lista en esta instalación.', 503)
  const leer = (rel: string) => { try { return readFileSync(join(raiz, rel), 'utf8') } catch { return null } }
  const crudo = leer('.claude/plan/calendario.json')
  const objetivos = leer('.claude/plan/objetivos.md')
  let calendario: CalendarioFicha | null = null
  try { calendario = crudo ? JSON.parse(crudo) as CalendarioFicha : null } catch { calendario = null }
  // Sin ninguna de las dos fuentes no se dice «no tienes nada» (sería un falso tranquilo).
  if (calendario === null && objetivos === null) return { texto: 'Todavía no tengo tu agenda ni tus objetivos escritos. Pregúntale a tu cerebro con consultar.' }
  return { texto: generarFicha({ calendario, objetivos, ahora }) }
}
