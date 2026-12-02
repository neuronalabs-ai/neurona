/**
 * Tope de la llave de OpenRouter para las rutinas, comprobado EN LA COMPUTADORA de la persona (Neurona local, 2 dic
 * 2026). En el servidor la marca de tope la escribe `nube.sh llave`; en local no había quién la escribiera, así que con
 * el chat en la suscripción las rutinas nunca corrían. Aquí el propio daemon le pregunta a OpenRouter por la llave que
 * ya está en el cofre (la que dejó «Conectar con OpenRouter» o la que se pegó en Ajustes › Llaves) y:
 *   - con «Credit limit» numérico > 0 escribe la misma marca que el servidor (`<config>/nube-llave.json`, 0600, sin la
 *     llave: solo el tope, lo que queda y la vista enmascarada), y las rutinas corren por esa llave;
 *   - sin tope (o tope 0) BORRA la marca: una llave a la que le quitaron el tope deja de correr rutinas;
 *   - sin red o con un error de OpenRouter no toca nada (la última comprobación sigue valiendo).
 * Se comprueba al arrancar el programador y antes de cada rutina si la marca falta o tiene más de un día.
 * Nunca imprime ni guarda la llave fuera del cofre.
 */
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { esEdicionCliente } from '../edicion.js'
import { trMarca } from '../i18n/tr.js'
import { secreto } from './cofre.js'
import { dirConfig, MARCA_TOPE } from './rutinas-llave.js'
import { MENSAJE_RUTINAS } from './suscripcion.js'

export const API_OPENROUTER = 'https://openrouter.ai'
/** Cada cuánto se vuelve a preguntar a OpenRouter aunque la marca exista. */
export const VIGENCIA_TOPE_MS = 24 * 60 * 60 * 1000

export const MENSAJE_SIN_TOPE = trMarca('Tu llave de OpenRouter no tiene tope de gasto, y sin tope las rutinas no corren solas. En openrouter.ai › Keys ponle un «Credit limit» (por ejemplo US$5) y vuelve a intentarlo.')

export type ResultadoTope =
  | { estado: 'con_tope'; tope: number; restante: number | null }
  | { estado: 'sin_tope'; motivo: string }
  | { estado: 'sin_llave' }
  | { estado: 'sin_comprobar'; motivo: string }

/** Dirección de OpenRouter: la real, o una de prueba solo si es http://127.0.0.1:<puerto>. */
export function baseOpenRouter(env: NodeJS.ProcessEnv = process.env): string {
  const v = String(env.ARBRAIN_OPENROUTER_API ?? '').trim().replace(/\/+$/, '')
  return /^http:\/\/127\.0\.0\.1:\d+$/.test(v) ? v : API_OPENROUTER
}

/** Lee la respuesta de `GET /api/v1/key`. Pura. */
export function leerTope(json: unknown): { ok: true; tope: number; restante: number | null } | { ok: false; motivo: string } {
  const d = (json as { data?: unknown } | null)?.data ?? json
  if (!d || typeof d !== 'object') return { ok: false, motivo: 'respuesta_rara' }
  const limite = (d as { limit?: unknown }).limit
  const n = limite === null || limite === undefined ? NaN : Number(limite)
  if (!Number.isFinite(n) || n <= 0) return { ok: false, motivo: 'sin_tope' }
  const r = (d as { limit_remaining?: unknown }).limit_remaining
  const restante = r === null || r === undefined ? null : Number(r)
  return { ok: true, tope: n, restante: Number.isFinite(restante) ? restante : null }
}

const enmascarar = (llave: string) => llave.length > 12 ? `${llave.slice(0, 7)}…${llave.slice(-4)}` : '…'

function escribirMarca(configDir: string, datos: Record<string, unknown>): void {
  mkdirSync(configDir, { recursive: true, mode: 0o700 })
  const ruta = join(configDir, MARCA_TOPE)
  const tmp = `${ruta}.${process.pid}.tmp`
  writeFileSync(tmp, JSON.stringify(datos, null, 1) + '\n', { mode: 0o600 })
  renameSync(tmp, ruta)
  chmodSync(ruta, 0o600)
}

/** Fecha de la última comprobación (ms), o null si no hay marca legible. */
export function comprobadaEn(configDir: string | undefined): number | null {
  if (!configDir) return null
  try {
    const t = Date.parse(String((JSON.parse(readFileSync(join(configDir, MARCA_TOPE), 'utf8')) as { verificada?: unknown }).verificada))
    return Number.isFinite(t) ? t : null
  } catch { return null }
}

export interface OpcionesTope {
  env?: NodeJS.ProcessEnv
  llave?: string | undefined
  fetchFn?: typeof fetch
  ahora?: () => number
}

/** Pregunta a OpenRouter por el tope de la llave del cofre y deja la marca como corresponde. */
export async function comprobarTopeOpenRouter(op: OpcionesTope = {}): Promise<ResultadoTope> {
  const env = op.env ?? process.env
  const llave = ('llave' in op ? op.llave : secreto('OPENROUTER_API_KEY'))?.trim()
  const configDir = dirConfig(env)
  if (!llave) return { estado: 'sin_llave' }
  if (!configDir) return { estado: 'sin_comprobar', motivo: 'sin_carpeta' }
  let r: Response
  try {
    r = await (op.fetchFn ?? fetch)(`${baseOpenRouter(env)}/api/v1/key`, { headers: { Authorization: `Bearer ${llave}` }, signal: AbortSignal.timeout(15_000) })
  } catch { return { estado: 'sin_comprobar', motivo: 'sin_red' } }
  if (r.status === 401 || r.status === 403) {
    rmSync(join(configDir, MARCA_TOPE), { force: true })
    return { estado: 'sin_tope', motivo: 'llave_rechazada' }
  }
  if (r.status !== 200) return { estado: 'sin_comprobar', motivo: `http_${r.status}` }
  const d = leerTope(await r.json().catch(() => null))
  if (!d.ok) {
    if (d.motivo === 'respuesta_rara') return { estado: 'sin_comprobar', motivo: d.motivo }
    rmSync(join(configDir, MARCA_TOPE), { force: true })
    return { estado: 'sin_tope', motivo: d.motivo }
  }
  const ahora = (op.ahora ?? Date.now)()
  escribirMarca(configDir, { tope: d.tope, restante: d.restante, vista: enmascarar(llave), verificada: new Date(ahora).toISOString(), origen: 'local' })
  return { estado: 'con_tope', tope: d.tope, restante: d.restante }
}

let enCurso: Promise<ResultadoTope> | null = null

/**
 * Antes de una rutina (y al arrancar el programador): si hay llave de OpenRouter y la marca falta o tiene más de un día,
 * vuelve a preguntar. Una sola consulta a la vez. Solo en la edición cliente; nunca lanza.
 */
export async function asegurarTopeRutinas(op: OpcionesTope = {}): Promise<ResultadoTope | null> {
  const env = op.env ?? process.env
  if (!esEdicionCliente(env)) return null
  const llave = 'llave' in op ? op.llave : secreto('OPENROUTER_API_KEY')
  if (!llave?.trim()) return null
  const t = comprobadaEn(dirConfig(env))
  if (t !== null && (op.ahora ?? Date.now)() - t < VIGENCIA_TOPE_MS) return null
  enCurso ??= comprobarTopeOpenRouter({ ...op, env, llave }).catch(() => ({ estado: 'sin_comprobar', motivo: 'error' }) as ResultadoTope).finally(() => { enCurso = null })
  return enCurso
}

/**
 * Qué decirle a la persona cuando el chat va con su suscripción y las rutinas no tienen llave con tope: si ya hay una
 * llave de OpenRouter, que le falta el tope; si no, que conecte una. Texto fuente (pasa por `tr` al mostrarse).
 */
export function mensajeRutinasSinTope(llave: string | undefined = secreto('OPENROUTER_API_KEY')): string {
  return llave?.trim() ? MENSAJE_SIN_TOPE : MENSAJE_RUTINAS
}
