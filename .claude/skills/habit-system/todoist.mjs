#!/usr/bin/env node
/**
 * Leer su Todoist sin `curl` ni el token a la vista (26.12.18). Antes la skill mandaba a Nuri a correr `curl` con
 * `$TODOIST_API_TOKEN` y cada lectura pedía un clic. Aquí el token se busca donde lo deja su manual (opción B: la
 * variable `TODOIST_API_TOKEN`; en Mac, el llavero `todoist-api-token`; en Linux, `secret-tool` con `servicio todoist`),
 * solo viaja a la API de Todoist y nunca se imprime.
 *
 * Solo lee (sin clic si el ayudante es idéntico al de la versión firmada):
 *   node .claude/skills/habit-system/todoist.mjs estado                   ¿está conectado? (ESTADO=LISTO|SIN_TOKEN|RECHAZADO|SIN_RED)
 *   node .claude/skills/habit-system/todoist.mjs proyectos                sus proyectos y sus id
 *   node .claude/skills/habit-system/todoist.mjs tareas                   sus tareas activas (todas las páginas)
 *   node .claude/skills/habit-system/todoist.mjs tareas PROJECT_ID        las de un proyecto
 *   node .claude/skills/habit-system/todoist.mjs tarea TASK_ID            una tarea
 *
 * Crear, reagendar o cerrar NO están aquí: siguen pidiendo su clic (comandos de `automatizaciones-y-todoist.md`).
 * Imprime JSON. Si algo falla, la primera línea es `ESTADO=<código>` con su `MOTIVO`.
 */
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { userInfo } from 'node:os'
import { fileURLToPath } from 'node:url'

export const API = 'https://api.todoist.com/api/v1'
const ID = /^[A-Za-z0-9_-]{1,64}$/
const MAX_PAGINAS = 20

/** Qué pedir para una orden: { ruta, paginas } o { error }. Pura (la prueban los tests). */
export function pedido(orden, args) {
  if (orden === 'estado' || orden === 'proyectos') return args.length ? { error: `uso: todoist.mjs ${orden}` } : { ruta: '/projects', paginas: orden === 'proyectos' }
  if (orden === 'tareas') {
    if (args.length > 1 || (args.length && !ID.test(args[0]))) return { error: 'uso: todoist.mjs tareas [PROJECT_ID]' }
    return { ruta: args.length ? `/tasks?project_id=${encodeURIComponent(args[0])}` : '/tasks', paginas: true }
  }
  if (orden === 'tarea') return args.length === 1 && ID.test(args[0]) ? { ruta: `/tasks/${args[0]}`, paginas: false } : { error: 'uso: todoist.mjs tarea TASK_ID' }
  return { error: 'órdenes: estado, proyectos, tareas [PROJECT_ID], tarea TASK_ID' }
}

/** El token donde lo guarda su manual; null si no está. Nunca se imprime. */
export function token(env = process.env, plataforma = process.platform, correr = spawnSync) {
  const directo = env.TODOIST_API_TOKEN?.trim()
  if (directo) return directo
  let r = null
  try {
    if (plataforma === 'darwin') r = correr('/usr/bin/security', ['find-generic-password', '-a', userInfo().username, '-s', 'todoist-api-token', '-w'], { encoding: 'utf8', timeout: 5000 })
    else if (plataforma === 'linux') r = correr('secret-tool', ['lookup', 'servicio', 'todoist'], { encoding: 'utf8', timeout: 5000 })
  } catch { return null }
  const t = r && r.status === 0 ? String(r.stdout ?? '').trim() : ''
  return t || null
}

async function pedir(ruta, tok) {
  const r = await fetch(`${API}${ruta}`, { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(15_000) })
  return { status: r.status, json: r.ok ? await r.json() : null }
}

async function main(argv) {
  const [orden, ...args] = argv
  const p = pedido(orden, args)
  if (p.error) { console.log(`ESTADO=USO\nMOTIVO=${p.error}`); return 2 }
  const tok = token()
  if (!tok) { console.log('ESTADO=SIN_TOKEN\nMOTIVO=no encontré su token de Todoist donde lo deja su manual (opción B)'); return orden === 'estado' ? 0 : 3 }
  let r
  try { r = await pedir(p.ruta, tok) } catch { console.log('ESTADO=SIN_RED\nMOTIVO=no pude hablar con Todoist'); return 4 }
  if (r.status === 401 || r.status === 403) { console.log('ESTADO=RECHAZADO\nMOTIVO=Todoist no aceptó el token (puede estar mal o regenerado)'); return orden === 'estado' ? 0 : 5 }
  if (!r.json) { console.log(`ESTADO=ERROR\nMOTIVO=Todoist contestó ${r.status}`); return 6 }
  if (orden === 'estado') { console.log('ESTADO=LISTO'); return 0 }
  if (!p.paginas) { console.log(JSON.stringify(r.json, null, 1)); return 0 }
  const todos = [...(r.json.results ?? [])]
  let cursor = r.json.next_cursor, n = 1
  while (cursor && n < MAX_PAGINAS) {
    const sep = p.ruta.includes('?') ? '&' : '?'
    const s = await pedir(`${p.ruta}${sep}cursor=${encodeURIComponent(cursor)}`, tok)
    if (!s.json) break
    todos.push(...(s.json.results ?? [])); cursor = s.json.next_cursor; n++
  }
  console.log(JSON.stringify({ results: todos, ...(cursor ? { incompleto: true } : {}) }, null, 1))
  return 0
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).then((c) => { process.exitCode = c })
}
