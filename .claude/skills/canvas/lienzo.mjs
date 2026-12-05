#!/usr/bin/env node
/**
 * El lienzo de la app sin `curl` ni el pase a la vista (26.12.17). Antes las skills del lienzo mandaban a Nuri a correr
 * `curl` con `$ARBRAIN_PASE_AGENTE` escrito como variable: la tarjeta lo enseñaba tal cual y hasta listar las páginas
 * pedía un clic. Aquí el pase se toma del entorno de Nuri y solo viaja a la web local de la app (127.0.0.1).
 *
 * Solo leen (sin clic si el ayudante es idéntico al de la versión firmada):
 *   node .claude/skills/canvas/lienzo.mjs paginas                  las páginas (no borradas, más recientes primero)
 *   node .claude/skills/canvas/lienzo.mjs carpetas                 las carpetas
 *   node .claude/skills/canvas/lienzo.mjs pagina PAGE_ID           una página con sus elementos
 *   node .claude/skills/canvas/lienzo.mjs version PAGE_ID          su versión actual (barato, para saber si cambió)
 *   node .claude/skills/canvas/lienzo.mjs compilar '{"spec":…}'    compila un diagrama SIN guardarlo (previsualizar)
 *
 * Escriben (piden el clic del dueño según el modo, como cualquier cambio):
 *   node .claude/skills/canvas/lienzo.mjs crear '{"nombre":"…","folderId":null}'     página nueva (o {"duplicarDe":"PAGE_ID"})
 *   node .claude/skills/canvas/lienzo.mjs dibujar PAGE_ID '{"regionId":"…","spec":…}' escribe en la página (reconcilia)
 *   node .claude/skills/canvas/lienzo.mjs cambiar PAGE_ID '{"archivar":true}'        fijar o archivar
 *   node .claude/skills/canvas/lienzo.mjs borrar PAGE_ID                             borrado blando (a la papelera)
 *   node .claude/skills/canvas/lienzo.mjs carpeta '{"nombre":"Clientes"}'            carpeta nueva
 *   node .claude/skills/canvas/lienzo.mjs mover '{"accion":"mover","paginaId":"…","folderId":"…"}'  PATCH de carpetas
 *
 * El JSON va como último argumento entre comillas simples; si es muy largo, puede llegar por la entrada (heredoc).
 * Imprime la respuesta de la app tal cual (JSON). Si algo falla, la primera línea es `ERROR=<código>` o
 * `ESTADO=FUERA_DE_LA_APP` / `ESTADO=SIN_PASE` con su `MOTIVO`. Nunca imprime el pase.
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const LEER = { paginas: 0, carpetas: 0, pagina: 1, version: 1 }
const ESCRIBIR = new Set(['crear', 'dibujar', 'cambiar', 'borrar', 'carpeta', 'mover'])
const ID = /^[\w-]{1,120}$/

/** Solo la web local: el pase nunca sale de esta computadora. Devuelve la base o null. Pura. */
export function origenLocal(valor) {
  const m = /^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):(\d{2,5})\/?$/.exec(String(valor ?? '').trim())
  return m ? `http://${m[1]}:${m[2]}` : null
}

/** Qué pedir a la app para una orden: {metodo, ruta, json?} o {error}. Pura (la prueban los tests). */
export function pedido(orden, args, entrada = '') {
  const json = (texto) => {
    const t = String(texto ?? '').trim()
    if (!t) return { error: 'falta el JSON (como último argumento entre comillas simples, o por la entrada)' }
    try { return { valor: JSON.parse(t) } } catch { return { error: 'lo que llegó no es JSON válido' } }
  }
  if (orden in LEER) {
    if (args.length !== LEER[orden]) return { error: `uso: lienzo.mjs ${orden}${LEER[orden] ? ' PAGE_ID' : ''}` }
    if (LEER[orden] && !ID.test(args[0])) return { error: 'PAGE_ID no válido' }
    if (orden === 'paginas') return { metodo: 'GET', ruta: '/api/canvas/pages' }
    if (orden === 'carpetas') return { metodo: 'GET', ruta: '/api/canvas/folders' }
    return { metodo: 'GET', ruta: `/api/canvas/pages/${args[0]}${orden === 'version' ? '/version' : ''}` }
  }
  if (orden === 'compilar' || orden === 'crear' || orden === 'carpeta' || orden === 'mover') {
    if (args.length > 1) return { error: `uso: lienzo.mjs ${orden} '<json>'` }
    const j = json(args[0] ?? entrada)
    if (j.error) return j
    const ruta = orden === 'compilar' ? '/api/canvas/compile' : orden === 'crear' ? '/api/canvas/pages' : '/api/canvas/folders'
    return { metodo: orden === 'mover' ? 'PATCH' : 'POST', ruta, json: j.valor }
  }
  if (orden === 'dibujar' || orden === 'cambiar' || orden === 'borrar') {
    const [id, mas] = args
    if (!ID.test(id ?? '')) return { error: 'PAGE_ID no válido' }
    if (orden === 'borrar') return args.length === 1 ? { metodo: 'DELETE', ruta: `/api/canvas/pages/${id}` } : { error: 'uso: lienzo.mjs borrar PAGE_ID' }
    if (args.length > 2) return { error: `uso: lienzo.mjs ${orden} PAGE_ID '<json>'` }
    const j = json(mas ?? entrada)
    if (j.error) return j
    return { metodo: orden === 'dibujar' ? 'POST' : 'PATCH', ruta: `/api/canvas/pages/${id}${orden === 'dibujar' ? '/region' : ''}`, json: j.valor }
  }
  return { error: 'órdenes: paginas, carpetas, pagina, version, compilar (solo leen); crear, dibujar, cambiar, borrar, carpeta, mover (escriben)' }
}

async function leerEntrada(stdin = process.stdin) {
  if (stdin.isTTY) return ''
  let t = ''
  for await (const parte of stdin) { t += parte; if (t.length > 2_000_000) break }
  return t
}

export async function main(env = process.env, argv = process.argv.slice(2), entrada = leerEntrada) {
  const [orden = '', ...args] = argv
  const base = origenLocal(env.MISSION_CONTROL_ORIGIN)
  if (!base) { console.log('ESTADO=FUERA_DE_LA_APP\nMOTIVO=no estoy dentro de la app Neurona (falta la dirección de su web local)'); return 0 }
  const pase = String(env.ARBRAIN_PASE_AGENTE ?? '').trim()
  if (!pase) { console.log('ESTADO=SIN_PASE\nMOTIVO=la app no me dio su pase en esta conversación'); return 0 }
  const necesitaEntrada = ESCRIBIR.has(orden) || orden === 'compilar'
  const sinJson = (orden === 'dibujar' || orden === 'cambiar') ? args.length < 2 : args.length < 1
  const p = pedido(orden, args, necesitaEntrada && sinJson ? await entrada() : '')
  if (p.error) { console.log(`ERROR=uso\nMOTIVO=${p.error}`); return 2 }
  let r
  try {
    r = await fetch(`${base}${p.ruta}`, {
      method: p.metodo,
      headers: { Authorization: `Bearer ${pase}`, ...(p.json !== undefined ? { 'Content-Type': 'application/json' } : {}) },
      body: p.json !== undefined ? JSON.stringify(p.json) : undefined,
      signal: AbortSignal.timeout(60_000),
    })
  } catch (e) { console.log(`ERROR=sin-respuesta\nMOTIVO=la app no contestó (${String(e?.message ?? e).slice(0, 120)})`); return 1 }
  const texto = (await r.text()).split(pase).join('[pase]')
  if (!r.ok) { console.log(`ERROR=${r.status}`); console.log(texto.slice(0, 4000)); return 1 }
  console.log(texto)
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main()
