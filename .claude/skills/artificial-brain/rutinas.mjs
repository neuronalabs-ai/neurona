#!/usr/bin/env node
/**
 * Lista las rutinas del dueño, de solo lectura (26.12.16, ronda de lecciones 1): antes el manual de rutinas mandaba a
 * Nuri a correr un `curl` con el puerto y el pase escritos como variables, y la tarjeta enseñaba esas variables tal cual.
 *
 *   node .claude/skills/artificial-brain/rutinas.mjs           lista las rutinas (solo lee; sin clic)
 *   node .claude/skills/artificial-brain/rutinas.mjs crear     crea una, en pausa, con el JSON que llega por la entrada
 *                                                              ({"prompt": "…", "schedule": "0 7 * * *"}); según el modo,
 *                                                              la app pide el clic del dueño
 *
 * Pregunta a la app (`GET /schedule` en 127.0.0.1, con el pase que ya está en el entorno de Nuri) y dice qué rutinas hay.
 * Nunca imprime el pase. Sin argumentos y sin dependencias: la app lo deja correr sin clic solo si es idéntico al de la
 * versión firmada.
 *
 * `crear` imprime ESTADO=CREADA, ID=<id>, PROXIMA=<fecha> y AVISO si lo hay; o ESTADO=ERROR con el MOTIVO que dio la app.
 *
 * Al listar, imprime líneas CLAVE=valor:
 *   ESTADO=OK | FUERA_DE_LA_APP | SIN_PASE | ERROR
 *   RUTINAS=<n>
 *   RUTINA_<i>=<id>|<horario>|<estado>|<próxima corrida>|<última corrida>|<texto, recortado a 120>
 *   RESULTADO_<i>=<último resultado, recortado a 200>   (solo si corrió)
 *   PRECARGADA_<i>=<id>|<nombre>|<para qué>              (las «De Neurona»)
 *   SUSCRIPCION=si                                        (con el motor de suscripción no corren solas)
 *   AVISO=<por qué no correría ahora>                     (solo si la app lo dice)
 *   ZONA=<zona horaria de los horarios>
 *   MOTIVO=<por qué no se pudo>
 */
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const una = (t, max) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max - 1)}…` : s }
const fecha = (v) => { if (v === null || v === undefined || v === '') return '-'; const n = typeof v === 'number' ? (v < 1e12 ? v * 1000 : v) : Date.parse(v); return Number.isFinite(n) ? new Date(n).toISOString().slice(0, 16).replace('T', ' ') : una(v, 30) }

/** Lo que contestó la app, en líneas. Pura. */
export function lineas(cuerpo) {
  const out = ['ESTADO=OK']
  const tareas = Array.isArray(cuerpo?.tasks) ? cuerpo.tasks : []
  out.push(`RUTINAS=${tareas.length}`)
  tareas.forEach((t, i) => {
    const n = i + 1
    out.push(`RUTINA_${n}=${[t.id, t.schedule, t.status, fecha(t.next_run), fecha(t.last_run), una(t.prompt, 120)].map((x) => una(x, 200).replace(/\|/g, '/')).join('|')}`)
    if (t.last_result) out.push(`RESULTADO_${n}=${una(t.last_result, 200)}`)
  })
  const pre = cuerpo?.precargadas && typeof cuerpo.precargadas === 'object' ? Object.entries(cuerpo.precargadas) : []
  pre.forEach(([id, p], i) => out.push(`PRECARGADA_${i + 1}=${una(id, 60)}|${una(p?.nombre, 80)}|${una(p?.paraQue, 160)}`))
  if (cuerpo?.aviso) out.push(`AVISO=${una(cuerpo.aviso, 300)}`)
  if (cuerpo?.suscripcion === true) out.push('SUSCRIPCION=si')
  if (cuerpo?.tz) out.push(`ZONA=${una(cuerpo.tz, 60)}`)
  return out
}

async function leerEntrada(stdin = process.stdin) {
  let t = ''
  for await (const parte of stdin) { t += parte; if (t.length > 20_000) break }
  return t
}

export async function main(env = process.env, argv = process.argv.slice(2), entrada = leerEntrada) {
  const orden = argv[0] ?? 'listar'
  if (!['listar', 'crear'].includes(orden) || argv.length > 1) { console.log('Uso: rutinas.mjs [crear]'); return 2 }
  const puerto = String(env.MC_SERVER_PORT ?? '').trim()
  if (!/^\d{2,5}$/.test(puerto)) { console.log('ESTADO=FUERA_DE_LA_APP\nMOTIVO=no estoy dentro de la app Neurona (falta su puerto)'); return 0 }
  const pase = String(env.ARBRAIN_PASE_AGENTE ?? '').trim()
  if (!pase) { console.log('ESTADO=SIN_PASE\nMOTIVO=la app no me dio su pase en esta conversación'); return 0 }
  const url = `http://127.0.0.1:${puerto}/schedule`
  if (orden === 'crear') {
    let pedido
    try { pedido = JSON.parse(await entrada()) } catch { console.log('ESTADO=ERROR\nMOTIVO=lo que llegó por la entrada no es JSON ({"prompt": "…", "schedule": "…"})'); return 1 }
    let r
    try {
      r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${pase}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: pedido?.prompt, schedule: pedido?.schedule }), signal: AbortSignal.timeout(10_000) })
    } catch (e) { console.log(`ESTADO=ERROR\nMOTIVO=la app no contestó (${una(e?.message ?? e, 120)})`); return 1 }
    let c = {}
    try { c = await r.json() } catch { /* sin cuerpo */ }
    if (!r.ok) { console.log(`ESTADO=ERROR\nCODIGO=${r.status}\nMOTIVO=${una(c?.error ?? `la app respondió ${r.status}`, 300)}`); return 1 }
    const t = c?.tarea ?? {}
    console.log(['ESTADO=CREADA', `ID=${una(t.id, 80)}`, `PROXIMA=${fecha(t.next_run)}`, ...(c?.aviso ? [`AVISO=${una(c.aviso, 300)}`] : [])].join('\n'))
    return 0
  }
  let r
  try {
    r = await fetch(url, { headers: { Authorization: `Bearer ${pase}` }, signal: AbortSignal.timeout(10_000) })
  } catch (e) { console.log(`ESTADO=ERROR\nMOTIVO=la app no contestó (${una(e?.message ?? e, 120)})`); return 0 }
  if (!r.ok) { console.log(`ESTADO=ERROR\nMOTIVO=la app respondió ${r.status}`); return 0 }
  let cuerpo
  try { cuerpo = await r.json() } catch { console.log('ESTADO=ERROR\nMOTIVO=la respuesta de la app no se pudo leer'); return 0 }
  console.log(lineas(cuerpo).join('\n'))
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main()
