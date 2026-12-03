/**
 * Capa Neurona: el nombre del asistente y del sistema en lo que lee el modelo (contratos del Consejo, instrucción de
 * idioma). De fábrica, Nuri y Neurona; si el dueño bautizó a su asistente en `mi-marca/marca.json` («asistente») con
 * un nombre propio, ese. Vive aparte de los archivos del autor para no cambiar lo que devuelven ni sus pruebas.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { esEdicionCliente } from './edicion.js'

// La raíz del proyecto, con la misma regla que PROJECT_ROOT de config.ts. No se importa de config.ts porque
// idioma.ts → este archivo → config.ts → cuentas-alternas.ts → i18n/tr.ts → idioma.ts es un ciclo: tr.ts aún no
// define trMarca cuando cuentas-alternas.ts lo llama.
const PROJECT_ROOT = esEdicionCliente() && process.env.ARBRAIN_HOME
  ? process.env.ARBRAIN_HOME
  : join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')

export const ASISTENTE_DE_FABRICA = 'Nuri'
export const SISTEMA_DE_FABRICA = 'Neurona'

/** Un nombre propio, corto y de una línea; una frase en minúscula («tu asistente») no sirve para «Eres …». Pura. */
export function nombrePropio(valor: unknown): string | null {
  if (typeof valor !== 'string') return null
  const n = valor.trim()
  if (!n || n.length > 40 || /[\u0000-\u001f\u007f<>`]/.test(n) || !/^\p{Lu}/u.test(n)) return null
  return n
}

/** El nombre del asistente: el que puso el dueño en `mi-marca/marca.json`, o Nuri. */
export function nombreAsistente(raiz: string = PROJECT_ROOT): string {
  try {
    const j = JSON.parse(readFileSync(join(raiz, 'mi-marca', 'marca.json'), 'utf8')) as { asistente?: unknown } | null
    return nombrePropio(j?.asistente) ?? ASISTENTE_DE_FABRICA
  } catch {
    return ASISTENTE_DE_FABRICA
  }
}

export const ASISTENTE = nombreAsistente()

/**
 * Avisos que no pasan por la ventana (el Centro de notificaciones de la Mac): sin la capa de marca de la web, el
 * texto del autor saldría con sus nombres. «Tu Arbrain»/«Arbrain» → Neurona, «Levy» → el asistente. Las rutas
 * (`~/Arbrain`, `Arbrain.app`) no se tocan. Pura.
 */
export function conMarcaServidor(texto: string, asistente: string = ASISTENTE): string {
  return texto
    .replace(/\b[Tt]u Arbrain\b(?![/\\._-])/g, SISTEMA_DE_FABRICA)
    .replace(/(?<![/~\\._-])\bArbrain\b(?![/\\_-]|\.\w)/g, SISTEMA_DE_FABRICA)
    .replace(/\bLevy\b/g, asistente)
}

/**
 * E2-E6 (26.12.5, clientes de mentira): lo que el daemon le dice al modelo o pinta fuera de la ventana (razones de la
 * guardia, avisos que entran a la conversación, resultados de las manos) traía «Arbrain», «ARBRAIN ·» y «Levy», y Nuri
 * los repetía. En la edición cliente pasan por la marca; las rutas y los nombres de archivo no se tocan. Pura salvo por
 * la edición (se puede fijar en pruebas).
 */
export function marcaCliente(texto: string, cliente: boolean = esEdicionCliente()): string {
  if (!cliente || !texto) return texto
  return conMarcaServidor(texto).replace(/\bARBRAIN(?= ·)/g, SISTEMA_DE_FABRICA.toUpperCase())
}

/** Los campos de texto que una salida de gancho del SDK le pasa al modelo. Lo demás (p. ej. `updatedInput`) no se toca. */
export function marcaSalidaGancho<T>(salida: T, cliente: boolean = esEdicionCliente()): T {
  if (!cliente || !salida || typeof salida !== 'object') return salida
  const s = { ...(salida as Record<string, unknown>) }
  for (const k of ['systemMessage', 'reason', 'stopReason']) if (typeof s[k] === 'string') s[k] = marcaCliente(s[k] as string, true)
  const h = s.hookSpecificOutput
  if (h && typeof h === 'object') {
    const o = { ...(h as Record<string, unknown>) }
    for (const k of ['permissionDecisionReason', 'additionalContext']) if (typeof o[k] === 'string') o[k] = marcaCliente(o[k] as string, true)
    s.hookSpecificOutput = o
  }
  return s as T
}

/**
 * Respuesta JSON-RPC de un servidor MCP propio (manos, cabina, editor): instrucciones, descripciones de herramientas y
 * cada texto de un resultado salen con la marca. Imágenes y datos no se tocan.
 */
export function marcaRespuestaMcp(payload: Record<string, unknown>, cliente: boolean = esEdicionCliente()): Record<string, unknown> {
  const r = payload.result as { instructions?: unknown; content?: unknown; tools?: unknown } | undefined
  if (!cliente || !r || typeof r !== 'object') return payload
  const result: Record<string, unknown> = { ...r }
  if (typeof r.instructions === 'string') result.instructions = marcaCliente(r.instructions, true)
  if (Array.isArray(r.content)) result.content = r.content.map(c => c && typeof c === 'object' && (c as { type?: unknown }).type === 'text' && typeof (c as { text?: unknown }).text === 'string' ? { ...c, text: marcaCliente((c as { text: string }).text, true) } : c)
  if (Array.isArray(r.tools)) result.tools = r.tools.map(t => t && typeof t === 'object' && typeof (t as { description?: unknown }).description === 'string' ? { ...t, description: marcaCliente((t as { description: string }).description, true) } : t)
  return { ...payload, result }
}
