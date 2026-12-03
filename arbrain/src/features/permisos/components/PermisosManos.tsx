'use client'
/**
 * Permisos de macOS de Neurona Manos (26.12.12, prueba de cliente del 3-dic, hallazgos 9, 10 y 23).
 *
 * Antes nadie se los pedía a la app de manos: macOS nunca la ponía en la lista y la persona tenía que agregarla con «+».
 * Ahora, al encender manos y ojos (Ajustes, bienvenida), `pedir` hace que macOS se los pida a «Neurona Manos» (aparece
 * sola en la lista, se abre el panel exacto) y aquí se ve qué falta, con una frase. Al volver a la app se vuelve a leer;
 * si faltaba Grabación de pantalla el daemon reinicia antes las manos, así que no hay que cerrar nada.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Accessibility, CheckCircle2, ExternalLink, Loader2, MonitorUp, ShieldAlert } from 'lucide-react'
import { tr, trMarca } from '@/shared/i18n'

type Permiso = 'accesibilidad' | 'pantalla'
export interface EstadoPermisosManos {
  mac?: boolean
  disponible: boolean
  accesibilidad: boolean
  pantalla: boolean
  ok: boolean
  paneles?: Permiso[]
  frase?: string
  error?: string
}

const FILAS: Array<{ id: Permiso; titulo: string; para: string; icono: typeof Accessibility }> = [
  { id: 'accesibilidad', titulo: trMarca('Accesibilidad'), para: trMarca('Leer tus ventanas por dentro, hacer clic y escribir.'), icono: Accessibility },
  { id: 'pantalla', titulo: trMarca('Grabación de pantalla'), para: trMarca('Ver una ventana cuando leerla no alcanza.'), icono: MonitorUp },
]

const PANEL: Record<Permiso, string> = { accesibilidad: trMarca('Accesibilidad'), pantalla: trMarca('Grabación de pantalla') }

/** La frase para la persona, en su idioma, desde el estado (el daemon solo da los datos). */
export function fraseManos(e: EstadoPermisosManos): string {
  if (e.error) return tr('No pude hablar con Neurona Manos para leer sus permisos.')
  if (!e.disponible) return tr('Esta computadora no tiene Neurona Manos instalada: actualiza Neurona (clase 6) para traerla.')
  if (e.ok) return tr('Neurona Manos ya tiene sus dos permisos de macOS.')
  const panel = e.paneles?.[0]
  if (panel) return tr('Te abrí Ajustes del Sistema › Privacidad y seguridad › {panel}: enciende «Neurona Manos» y vuelve aquí.', { panel: tr(PANEL[panel]) })
  return tr('Falta darle sus permisos a «Neurona Manos» en Ajustes del Sistema › Privacidad y seguridad.')
}

/**
 * 26.12.13 (hallazgo 30): al volver de Ajustes del Sistema la pantalla seguía en «Falta» hasta pulsar «Ya los di:
 * comprobar» (el aviso de foco de la ventana no siempre llega, o llega antes de que macOS guarde el permiso). Mientras
 * falte algo se relee sola cada pocos segundos, en lectura ligera (sin reiniciar las manos), y otra vez un momento
 * después de volver a la ventana.
 */
export const RELEER_CADA_MS = 3_000
export const RELEER_HASTA_MS = 10 * 60_000

async function llamar(metodo: 'GET' | 'POST', cuerpo?: object, ligero = false): Promise<EstadoPermisosManos | null> {
  const r = await fetch(ligero ? '/api/manos/permisos?ligero=1' : '/api/manos/permisos', metodo === 'GET'
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
  const j = await r.json().catch(() => null) as (EstadoPermisosManos & { error?: string }) | null
  if (!r.ok) throw new Error(j?.error ?? trMarca('No pude leer los permisos de Neurona Manos.'))
  return j
}

/** `pedir`: al montar, que macOS se los pida (se usa justo después de encender manos y ojos). */
export function PermisosManos({ pedir = false, alCambiar }: { pedir?: boolean; alCambiar?: (e: EstadoPermisosManos) => void }) {
  const [estado, setEstado] = useState<EstadoPermisosManos | null>(null)
  const [ocupado, setOcupado] = useState<null | 'leer' | 'pedir'>(null)
  const [error, setError] = useState<string | null>(null)
  const avisar = useRef(alCambiar)
  avisar.current = alCambiar
  const estadoRef = useRef(estado)
  estadoRef.current = estado

  const correr = useCallback(async (que: 'leer' | 'pedir') => {
    setOcupado(que); setError(null)
    try {
      const e = await llamar(que === 'leer' ? 'GET' : 'POST', que === 'pedir' ? { pedir: true } : undefined)
      if (e) { setEstado(e); avisar.current?.(e) }
    } catch (e) { setError(e instanceof Error ? tr(e.message) : tr('No pude leer los permisos de Neurona Manos.')) } finally { setOcupado(null) }
  }, [])

  // Lectura de fondo (hallazgo 30): sin ruedita ni errores a la vista; solo actualiza si cambió algo.
  const releerCallado = useCallback(async () => {
    try {
      const e = await llamar('GET', undefined, true)
      const antes = estadoRef.current
      if (!e || (antes && antes.accesibilidad === e.accesibilidad && antes.pantalla === e.pantalla && antes.disponible === e.disponible)) return
      setEstado(e); avisar.current?.(e)
    } catch { /* la siguiente vuelta lo intenta otra vez */ }
  }, [])

  useEffect(() => {
    void correr(pedir ? 'pedir' : 'leer')
    // Al volver de Ajustes del Sistema: releer sin que la persona lo pida, y otra vez un momento después (macOS tarda
    // en guardar el permiso que acaba de dar).
    let tarde: ReturnType<typeof setTimeout> | undefined
    const alVolver = () => {
      if (document.visibilityState !== 'visible') return
      void correr('leer')
      clearTimeout(tarde); tarde = setTimeout(() => void releerCallado(), 1_500)
    }
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    return () => { clearTimeout(tarde); window.removeEventListener('focus', alVolver); document.removeEventListener('visibilitychange', alVolver) }
  }, [correr, pedir, releerCallado])

  // Mientras falte algo, se relee sola (ligera: no reinicia las manos) hasta 10 minutos.
  const falta = !!estado && estado.disponible && !estado.ok && !estado.error
  useEffect(() => {
    if (!falta) return
    const desde = Date.now()
    const t = setInterval(() => {
      if (Date.now() - desde > RELEER_HASTA_MS) { clearInterval(t); return }
      void releerCallado()
    }, RELEER_CADA_MS)
    return () => clearInterval(t)
  }, [falta, releerCallado])

  const abrir = async (p: Permiso) => { try { await llamar('POST', { abrir: p }) } catch { /* el botón de dar permisos sigue ahí */ } }

  if (estado && estado.mac === false) return null
  return (
    <div className="border-t border-border-subtle px-4 py-3 sm:px-5" data-permisos-manos>
      <h4 className="flex items-center gap-1.5 text-xs font-semibold text-foreground/85">
        {estado?.ok ? <CheckCircle2 size={13} className="text-emerald-400" aria-hidden /> : <ShieldAlert size={13} className="text-amber-400" aria-hidden />}
        {tr('Permisos de macOS para «Neurona Manos»')}
      </h4>
      {!estado && !error && <p className="mt-1 flex items-center gap-1.5 text-xs text-muted"><Loader2 size={12} className="animate-spin" aria-hidden /> {tr('Leyendo permisos…')}</p>}
      {estado && estado.disponible && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {FILAS.map(f => {
            const ok = estado[f.id]
            const Icono = f.icono
            return (
              <li key={f.id} className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle px-3 py-2">
                <span className="flex min-w-0 items-start gap-2">
                  <Icono size={14} className="mt-0.5 shrink-0 text-foreground/60" aria-hidden />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm text-foreground/90">{tr(f.titulo)}
                      <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${ok ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'}`}>{ok ? tr('Permitido') : tr('Falta')}</span>
                    </span>
                    <span className="block text-xs text-muted">{tr(f.para)}</span>
                  </span>
                </span>
                {!ok && (
                  <button type="button" onClick={() => void abrir(f.id)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs text-foreground/70 hover:bg-card-hover">
                    {tr('Abrir')} <ExternalLink size={11} aria-hidden />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {estado && <p className="mt-2 text-xs leading-snug text-muted" role="status">{fraseManos(estado)}</p>}
      {estado && estado.disponible && !estado.ok && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" disabled={!!ocupado} onClick={() => void correr('pedir')} className="rounded-lg bg-primary/80 px-2.5 py-1 text-xs font-medium text-white hover:bg-primary disabled:opacity-40">
            {ocupado === 'pedir' ? <Loader2 size={12} className="animate-spin" aria-hidden /> : tr('Dar permisos a Neurona Manos')}
          </button>
          <button type="button" disabled={!!ocupado} onClick={() => void correr('leer')} className="rounded-lg border border-border px-2.5 py-1 text-xs text-foreground/70 hover:bg-card-hover disabled:opacity-40">
            {ocupado === 'leer' ? <Loader2 size={12} className="animate-spin" aria-hidden /> : tr('Ya los di: comprobar')}
          </button>
        </div>
      )}
      {estado && estado.disponible && !estado.ok && (
        <p className="mt-2 text-[11px] leading-snug text-muted/80">{tr('Si en la lista ya ves «Neurona Manos» encendida y aun así falta, pulsa «Dar permisos a Neurona Manos»: la vuelve a registrar con esta versión y macOS te la pide de nuevo.')}</p>
      )}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  )
}
