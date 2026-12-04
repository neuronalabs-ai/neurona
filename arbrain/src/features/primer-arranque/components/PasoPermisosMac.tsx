'use client'
/**
 * Paso «Permisos» de la bienvenida (26.12.13, decisión de producto del 3-dic 16:10): en la PRIMERA instalación salen
 * SEGUIDOS todos los avisos de permiso de macOS que Neurona va a necesitar, para aceptarlos ahí y no buscar nada después.
 * Cada aviso lo pide la pieza exacta que lo usará y, antes, Levy dice en una frase para qué es:
 *   1. «Neurona Manos»: Accesibilidad y Grabación de pantalla (su app los pide juntos, uno detrás de otro).
 *   2. «Neurona Voz»: el micrófono.
 *   3. «Neurona Voz»: el reconocimiento de voz (solo en las Mac que lo necesitan).
 *   4. Los avisos (notificaciones): uno de prueba por el mismo camino que los de verdad.
 * Mientras falte algo se comprueba solo cada pocos segundos (sin «Ya los di: comprobar»). Lo que se rechace no se usa:
 * manos y ojos queda como lo eligió pero sin actuar hasta tener su permiso (26.12.14: ya no se apaga al salir, y todo dice
 * «encendidos, falta el permiso…») y la voz sigue apagada; la clase 4 o la 5 lo vuelven a pedir.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, Check, Loader2, Mic, MousePointerClick, AudioLines, X } from 'lucide-react'
import { tr, trMarca } from '@/shared/i18n'
import type { EstadoPermisosManos } from '@/features/permisos/components/PermisosManos'

export type PiezaPermiso = 'manos' | 'mic' | 'speech' | 'avisos'
export type EstadoPieza = 'pendiente' | 'pidiendo' | 'dado' | 'falta' | 'enviado'

/** Orden fijo de los avisos. `speech` solo si esta Mac lo necesita. Puro. */
export function piezasEnOrden(speechNeeded: boolean): PiezaPermiso[] {
  return ['manos', 'mic', ...(speechNeeded ? ['speech' as const] : []), 'avisos']
}

/** Estado de voz → estado de la pieza: `granted` dado; `denied` falta; `unknown` (aún no contesta) pendiente. Puro. */
export function estadoVoz(v: unknown): EstadoPieza {
  return v === 'granted' ? 'dado' : v === 'denied' ? 'falta' : 'pendiente'
}

/** Cuánto espera cada aviso a que la persona conteste antes de seguir con el siguiente. */
export const ESPERA_PIEZA_MS = 90_000
/** Tiempo para leer la frase de Levy antes de que salga el aviso de macOS. */
export const PAUSA_FRASE_MS = 2_500

const FRASE: Record<PiezaPermiso, string> = {
  manos: trMarca('Primero, mis manos. «Neurona Manos» te pide dos permisos seguidos: Accesibilidad, para leer tus apps por dentro, hacer clic y escribir; y Grabación de pantalla, para ver una ventana cuando leerla no alcanza. Si se abre Ajustes del Sistema, enciende «Neurona Manos» y vuelve aquí. Al encenderla, macOS te pide la contraseña de tu Mac (o tu huella): es normal; escríbela en la ventana de macOS, nunca en el chat.'),
  mic: trMarca('Ahora, mi oído. «Neurona Voz» te pide el micrófono, para oírte cuando me digas «Oye Levy». La voz sigue apagada hasta que tú la enciendas.'),
  speech: trMarca('«Neurona Voz» te pide también el reconocimiento de voz, para entender en tu Mac lo que me dices.'),
  avisos: trMarca('Por último, los avisos: te mando uno de prueba. Así te aviso cuando necesito tu clic y mi ventana está tapada. Si macOS te pregunta, dale Permitir.'),
}
const TITULO: Record<PiezaPermiso, string> = {
  manos: trMarca('«Neurona Manos» · Accesibilidad y Grabación de pantalla'),
  mic: trMarca('«Neurona Voz» · Micrófono'),
  speech: trMarca('«Neurona Voz» · Reconocimiento de voz'),
  avisos: trMarca('Avisos de Neurona · Notificaciones'),
}
const ICONO: Record<PiezaPermiso, typeof Mic> = { manos: MousePointerClick, mic: Mic, speech: AudioLines, avisos: Bell }

const dormir = (ms: number) => new Promise(r => setTimeout(r, ms))

async function json(url: string, cuerpo?: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch(url, cuerpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : { cache: 'no-store' })
    return r.ok ? await r.json() as Record<string, unknown> : null
  } catch { return null }
}
const leerManos = async () => await json('/api/manos/permisos?ligero=1') as EstadoPermisosManos | null
const leerVoz = async () => await json('/api/ajustes-voz', { accion: 'permisos-estado' }) as { mic?: string; speech?: string; speechNeeded?: boolean } | null

export function PasoPermisosMac({ alCambiarManos }: { alCambiarManos?: (e: EstadoPermisosManos) => void }) {
  const [piezas, setPiezas] = useState<PiezaPermiso[]>(['manos', 'mic', 'avisos'])
  const [estado, setEstado] = useState<Record<PiezaPermiso, EstadoPieza>>({ manos: 'pendiente', mic: 'pendiente', speech: 'pendiente', avisos: 'pendiente' })
  const [actual, setActual] = useState<PiezaPermiso | null>(null)
  const [terminado, setTerminado] = useState(false)
  const saltar = useRef(false)
  const corriendo = useRef(false)
  const avisarManos = useRef(alCambiarManos)
  avisarManos.current = alCambiarManos
  const fijar = (p: PiezaPermiso, e: EstadoPieza) => setEstado(prev => (prev[p] === e ? prev : { ...prev, [p]: e }))

  /** Relee lo que se puede leer (manos y voz). Devuelve el estado leído. */
  const releer = useCallback(async () => {
    const [m, v] = await Promise.all([leerManos(), leerVoz()])
    if (m) { fijar('manos', m.ok ? 'dado' : 'falta'); avisarManos.current?.(m) }
    if (v) { fijar('mic', estadoVoz(v.mic)); fijar('speech', estadoVoz(v.speech)) }
    return { m, v }
  }, [])

  /** Espera a que la pieza deje de estar pendiente (o a que la persona pulse «Seguir»). */
  const esperar = useCallback(async (p: PiezaPermiso) => {
    const fin = Date.now() + ESPERA_PIEZA_MS
    while (Date.now() < fin && !saltar.current) {
      await dormir(2_000)
      if (p === 'manos') { const m = await leerManos(); if (m) { avisarManos.current?.(m); if (m.ok) { fijar('manos', 'dado'); return } } }
      else { const v = await leerVoz(); const e = estadoVoz(p === 'mic' ? v?.mic : v?.speech); if (e !== 'pendiente') { fijar(p, e); return } }
    }
  }, [])

  const pedirTodos = useCallback(async () => {
    if (corriendo.current) return
    corriendo.current = true; setTerminado(false)
    try {
      const { m, v } = await releer()
      const orden = piezasEnOrden(v?.speechNeeded !== false)
      setPiezas(orden)
      for (const p of orden) {
        // Lo que ya está dado no se vuelve a pedir.
        if (p === 'manos' && m?.ok) continue
        if ((p === 'mic' || p === 'speech') && (!v || (p === 'mic' ? v.mic : v.speech) === 'granted')) { if (!v) fijar(p, 'falta'); continue }
        saltar.current = false
        setActual(p); fijar(p, 'pidiendo')
        await dormir(PAUSA_FRASE_MS)
        if (p === 'manos') {
          const r = await json('/api/manos/permisos', { pedir: true }) as EstadoPermisosManos | null
          if (r) avisarManos.current?.(r)
          if (r?.ok) { fijar('manos', 'dado'); continue }
          if (!r || r.disponible === false) { fijar('manos', 'falta'); continue }
          await esperar('manos')
          if (!saltar.current) { const f = await leerManos(); fijar('manos', f?.ok ? 'dado' : 'falta') } else fijar('manos', 'falta')
        } else if (p === 'mic' || p === 'speech') {
          await json('/api/ajustes-voz', { accion: 'pedir-permiso', que: p })
          await esperar(p)
          setEstado(prev => prev[p] === 'pidiendo' ? { ...prev, [p]: 'falta' } : prev)
        } else {
          const r = await json('/api/primer-arranque', { accion: 'aviso-prueba' })
          fijar('avisos', r ? 'enviado' : 'falta')
          await dormir(1_500)
        }
      }
    } finally { setActual(null); setTerminado(true); corriendo.current = false }
  }, [releer, esperar])

  // Arranca solo al entrar al paso: los avisos salen uno detrás de otro.
  useEffect(() => { void pedirTodos() }, [pedirTodos])

  // «Ya los di: comprobar» automático: mientras falte algo, se relee cada pocos segundos (10 minutos como máximo).
  const falta = terminado && (estado.manos !== 'dado' || estado.mic !== 'dado' || (piezas.includes('speech') && estado.speech !== 'dado'))
  useEffect(() => {
    if (!falta) return
    const desde = Date.now()
    const t = setInterval(() => { if (Date.now() - desde > 10 * 60_000) clearInterval(t); else void releer() }, 3_000)
    const alVolver = () => { if (document.visibilityState === 'visible') void releer() }
    window.addEventListener('focus', alVolver)
    return () => { clearInterval(t); window.removeEventListener('focus', alVolver) }
  }, [falta, releer])

  return (
    <div className="mt-5 text-left" data-paso-permisos-mac>
      {/* 26.12.14 (ronda de laboratorio 1): activar Accesibilidad pide la contraseña de la Mac; se avisa antes, siempre a la vista. */}
      <p className="mb-3 rounded-xl border border-border-subtle bg-surface/60 px-3 py-2 text-[12.5px] leading-snug text-muted" data-aviso-contrasena-mac>{tr('Al activar Accesibilidad y Grabación de pantalla, macOS te pedirá la contraseña de tu Mac (o tu huella). Es normal: escríbela en la ventana de macOS, nunca en el chat.')}</p>
      <ol className="grid gap-2">
        {piezas.map(p => {
          const e = estado[p]
          const Icono = ICONO[p]
          return (
            <li key={p} data-pieza={p} data-estado={e} className={`rounded-xl border px-3.5 py-2.5 transition-colors ${actual === p ? 'border-brand/50 bg-brand/8' : 'border-border-subtle'}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-[13.5px] font-medium text-foreground/90"><Icono className="size-4 shrink-0 text-foreground/60" aria-hidden />{tr(TITULO[p])}</span>
                <span className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium ${e === 'dado' || e === 'enviado' ? 'border-emerald-500/30 bg-emerald-500/12 text-emerald-400' : e === 'falta' ? 'border-amber-500/30 bg-amber-500/10 text-amber-400' : 'border-border text-muted'}`}>
                  {e === 'pidiendo' ? <Loader2 className="size-3 animate-spin" aria-hidden /> : e === 'dado' || e === 'enviado' ? <Check className="size-3" aria-hidden /> : e === 'falta' ? <X className="size-3" aria-hidden /> : null}
                  {e === 'dado' ? tr('Permitido') : e === 'enviado' ? tr('Enviado') : e === 'falta' ? tr('Falta') : e === 'pidiendo' ? tr('Pidiendo…') : tr('En espera')}
                </span>
              </div>
              {actual === p && <p className="mt-1.5 text-[12.5px] leading-snug text-muted" role="status"><b className="font-semibold text-foreground/80">Levy:</b> {tr(FRASE[p])}</p>}
              {actual === p && p !== 'avisos' && (
                <button type="button" onClick={() => { saltar.current = true }} className="mt-1.5 text-[11.5px] text-muted underline-offset-2 hover:underline">{tr('Seguir con el siguiente')}</button>
              )}
            </li>
          )
        })}
      </ol>
      {terminado && falta && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void pedirTodos()} className="rounded-lg bg-primary/80 px-2.5 py-1 text-xs font-medium text-white hover:bg-primary">{tr('Volver a pedir los que faltan')}</button>
          <span className="text-[11.5px] text-muted">{tr('Se comprueba solo cada pocos segundos.')}</span>
        </div>
      )}
      <p className="mt-3 text-[12px] leading-snug text-muted/85">{tr('Si dices que no a alguno, la clase 4 (manos) o la 5 (voz) te lo vuelve a pedir. Sin su permiso, las manos no tocan nada y la voz sigue apagada.')}</p>
    </div>
  )
}
