/**
 * Permisos de macOS de «Neurona Manos» (26.12.12, prueba de cliente del 3-dic, hallazgos 9, 10 y 23).
 *
 * Qué pasaba: al encender manos y ojos nadie le pedía a la app de manos sus dos permisos, así que macOS nunca la puso
 * en la lista y la persona tuvo que agregarla con «+». Y aunque la viera encendida en la lista, a veces no servía:
 * macOS guarda cada permiso atado a la huella exacta (cdhash) de la app que lo pidió. Si una versión anterior de las
 * manos ya estaba en la lista, el interruptor encendido es el de la copia vieja y la nueva sigue sin permiso
 * (el 3-dic: Accesibilidad de `ai.neuronalabs.manos` guardada con la huella e177db0b… de la receta anterior; la app
 * instalada es 35c6675d…). Para la persona se ve como «no hay ninguna ventana abierta».
 *
 * Qué hace ahora el daemon (la app lo llama al encender manos y ojos, en la bienvenida y en Ajustes):
 *   - `leer`: pregunta a Neurona Manos (`salud`). Si faltaba Grabación de pantalla, primero la reinicia: macOS solo
 *     se lo reconoce a un proceso nuevo. Así, después de dar el permiso, el reinicio es automático.
 *   - `pedir`: para cada permiso que falta, una sola vez por cada versión de la app, borra lo que macOS tenga guardado
 *     de ese permiso para `ai.neuronalabs.manos` (`tccutil reset`, sin contraseña: solo esa app y ese permiso) y le pide
 *     a la app que lo pida ella (`pedir_permisos`: el aviso de macOS, la app aparece sola en la lista y se abre el panel
 *     exacto). Si macOS ya la tiene permitida, no toca nada.
 *   - `abrir`: abre el panel exacto de Ajustes del Sistema.
 * Solo macOS. Nunca lanza: los errores vuelven como `error` con una frase para la persona.
 */
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DIR_ARBRAIN } from '../edicion.js'
import { ClienteCasa, rutaAppCasa } from './adaptadores/casa.js'

export type PermisoMac = 'accesibilidad' | 'pantalla'

export interface EstadoPermisosManos {
  /** ¿Hay app de manos en esta Mac? */
  disponible: boolean
  accesibilidad: boolean
  pantalla: boolean
  ok: boolean
  /** Paneles de Ajustes del Sistema que se abrieron en este pedido. */
  paneles?: PermisoMac[]
  /** Permisos cuyo registro viejo se borró en este pedido (una vez por versión de la app). */
  reiniciados?: PermisoMac[]
  /** Frase para la persona (es; la web la traduce). */
  frase: string
  error?: string
}

/** Nombre del servicio en `tccutil` y enlace al panel exacto. */
export const SERVICIO: Record<PermisoMac, { tcc: string; panel: string; nombre: string }> = {
  accesibilidad: { tcc: 'Accessibility', panel: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility', nombre: 'Accesibilidad' },
  pantalla: { tcc: 'ScreenCapture', panel: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture', nombre: 'Grabación de pantalla' },
}

export const NOMBRE_APP_MANOS = 'Neurona Manos'

/** La frase que ve la persona según lo que falta. Pura. */
export function fraseDe(e: { disponible: boolean; accesibilidad: boolean; pantalla: boolean }, paneles: PermisoMac[] = []): string {
  if (!e.disponible) return 'Esta computadora no tiene Neurona Manos instalada: actualiza Neurona (clase 6) para traerla.'
  if (e.accesibilidad && e.pantalla) return 'Neurona Manos ya tiene sus dos permisos de macOS.'
  const faltan = [!e.accesibilidad && 'Accesibilidad', !e.pantalla && 'Grabación de pantalla'].filter(Boolean).join(' y ')
  const abierto = paneles[0] ? SERVICIO[paneles[0]].nombre : null
  if (abierto) return `Te abrí Ajustes del Sistema › Privacidad y seguridad › ${abierto}: enciende «Neurona Manos» y vuelve aquí. Falta: ${faltan}.`
  return `Falta darle a «Neurona Manos» ${faltan} en Ajustes del Sistema › Privacidad y seguridad.`
}

/** Huella corta del ejecutable de la app de manos (cambia con cada versión de las manos). */
export function huellaApp(app: string): string | null {
  try {
    const dir = join(app, 'Contents', 'MacOS')
    const plist = readFileSync(join(app, 'Contents', 'Info.plist'), 'utf8')
    const exe = /<key>CFBundleExecutable<\/key>\s*<string>([^<]+)<\/string>/.exec(plist)?.[1]
    if (!exe) return null
    return createHash('sha256').update(readFileSync(join(dir, exe))).digest('hex').slice(0, 16)
  } catch { return null }
}

const rutaMarca = () => join(DIR_ARBRAIN(), 'manos', 'permisos-reiniciados.json')

/** ¿Ya se borró el registro viejo de este permiso para esta versión de la app? Lee y escribe la marca. */
export function yaReiniciado(huella: string, permiso: PermisoMac, ruta = rutaMarca()): boolean {
  try { return (JSON.parse(readFileSync(ruta, 'utf8')) as Record<string, string[]>)[huella]?.includes(permiso) === true } catch { return false }
}

export function marcarReiniciado(huella: string, permiso: PermisoMac, ruta = rutaMarca()): void {
  let m: Record<string, string[]> = {}
  try { m = JSON.parse(readFileSync(ruta, 'utf8')) } catch { /* primera vez */ }
  m[huella] = [...new Set([...(m[huella] ?? []), permiso])]
  mkdirSync(join(ruta, '..'), { recursive: true, mode: 0o700 })
  writeFileSync(ruta, JSON.stringify(m, null, 1), { mode: 0o600 })
}

/** Lo que el daemon le hace a la Mac. Inyectable para las pruebas. */
export interface Sistema {
  app: () => string
  existe: (ruta: string) => boolean
  huella: (app: string) => string | null
  identificador: (app: string) => string | null
  /** Pedido a Neurona Manos (`salud` o `pedir_permisos`). */
  manos: (op: 'salud' | 'pedir_permisos') => Promise<{ accesibilidad?: unknown; grabacion_pantalla?: unknown; paneles_abiertos?: unknown }>
  /** Cierra la app de manos de esta persona (la siguiente llamada la abre de nuevo). */
  reiniciarManos: () => Promise<void>
  ejecutar: (cmd: string, args: string[]) => Promise<{ ok: boolean; salida: string }>
  yaReiniciado: (huella: string, p: PermisoMac) => boolean
  marcarReiniciado: (huella: string, p: PermisoMac) => void
}

const correr = (cmd: string, args: string[]) => new Promise<{ ok: boolean; salida: string }>((ok) => {
  execFile(cmd, args, { timeout: 10_000 }, (e, so, se) => ok({ ok: !e, salida: `${so ?? ''}${se ?? ''}`.trim() }))
})

const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export const sistemaReal = (): Sistema => ({
  app: () => rutaAppCasa(),
  existe: existsSync,
  huella: huellaApp,
  identificador: (app) => {
    try { return /<key>CFBundleIdentifier<\/key>\s*<string>([^<]+)<\/string>/.exec(readFileSync(join(app, 'Contents', 'Info.plist'), 'utf8'))?.[1] ?? null } catch { return null }
  },
  manos: async (op) => {
    const c = new ClienteCasa(undefined, undefined, undefined, 'permisos')
    try { return await c.llamar(op, {}, 15_000) } finally { c.cerrar() }
  },
  reiniciarManos: async () => {
    const uid = String(process.getuid?.() ?? '')
    await correr('pkill', ['-TERM', ...(uid ? ['-U', uid] : []), '-f', `^${escaparRegex(join(rutaAppCasa(), 'Contents', 'MacOS'))}/`])
    await new Promise((r) => setTimeout(r, 600))
  },
  ejecutar: correr,
  yaReiniciado: (h, p) => yaReiniciado(h, p),
  marcarReiniciado: (h, p) => marcarReiniciado(h, p),
})

const leerSalud = (r: { accesibilidad?: unknown; grabacion_pantalla?: unknown }) => ({ accesibilidad: r.accesibilidad === true, pantalla: r.grabacion_pantalla === true })

let ultimo: { accesibilidad: boolean; pantalla: boolean } | null = null
/** Solo pruebas. */
export const olvidarUltimo = () => { ultimo = null }

/**
 * Lee el estado. Si en la lectura anterior faltaba Grabación de pantalla, reinicia antes las manos: macOS solo le
 * reconoce ese permiso a un proceso nuevo (y así no hace falta que la persona cierre nada).
 */
export async function leerPermisosManos(s: Sistema = sistemaReal(), o: { reiniciar?: boolean } = {}): Promise<EstadoPermisosManos> {
  const app = s.app()
  if (!s.existe(app)) return { disponible: false, accesibilidad: false, pantalla: false, ok: false, frase: fraseDe({ disponible: false, accesibilidad: false, pantalla: false }) }
  try {
    if (o.reiniciar !== false && ultimo && !ultimo.pantalla) await s.reiniciarManos()
    const e = leerSalud(await s.manos('salud'))
    ultimo = e
    return { disponible: true, ...e, ok: e.accesibilidad && e.pantalla, frase: fraseDe({ disponible: true, ...e }) }
  } catch (err) {
    return { disponible: true, accesibilidad: false, pantalla: false, ok: false, frase: 'No pude hablar con Neurona Manos para leer sus permisos.', error: (err as Error).message }
  }
}

/**
 * La persona encendió manos y ojos (o pulsó «Dar permisos»): que macOS se los pida a Neurona Manos. Para cada permiso
 * que falta, la primera vez con esta versión de la app, se borra el registro viejo (`tccutil reset <servicio> <id>`):
 * si había uno de otra versión, el interruptor de la lista no le sirve a esta; si no había, no cambia nada.
 */
export async function pedirPermisosManos(s: Sistema = sistemaReal()): Promise<EstadoPermisosManos> {
  const antes = await leerPermisosManos(s, { reiniciar: true })
  if (!antes.disponible || antes.ok || antes.error) return antes
  const app = s.app()
  const huella = s.huella(app)
  const id = s.identificador(app)
  const faltan: PermisoMac[] = [!antes.accesibilidad && 'accesibilidad', !antes.pantalla && 'pantalla'].filter(Boolean) as PermisoMac[]
  const reiniciados: PermisoMac[] = []
  if (huella && id) {
    for (const p of faltan) {
      if (s.yaReiniciado(huella, p)) continue
      const r = await s.ejecutar('tccutil', ['reset', SERVICIO[p].tcc, id])
      if (r.ok) { reiniciados.push(p); s.marcarReiniciado(huella, p) }
    }
  }
  // Con un registro recién borrado, la app de manos debe volver a pedirlo desde un proceso nuevo.
  if (reiniciados.length) await s.reiniciarManos()
  try {
    const r = await s.manos('pedir_permisos')
    const e = leerSalud(r)
    ultimo = e
    const abiertos = Array.isArray(r.paneles_abiertos) ? r.paneles_abiertos as string[] : []
    const paneles = (['accesibilidad', 'pantalla'] as PermisoMac[]).filter((p) => abiertos.includes(SERVICIO[p].nombre))
    return { disponible: true, ...e, ok: e.accesibilidad && e.pantalla, paneles, reiniciados, frase: fraseDe({ disponible: true, ...e }, paneles) }
  } catch (err) {
    return { ...antes, reiniciados, frase: 'No pude pedirle sus permisos a Neurona Manos.', error: (err as Error).message }
  }
}

/** Abre el panel exacto de Ajustes del Sistema. */
export async function abrirPanelManos(p: PermisoMac, s: Sistema = sistemaReal()): Promise<boolean> {
  return (await s.ejecutar('open', [SERVICIO[p].panel])).ok
}
