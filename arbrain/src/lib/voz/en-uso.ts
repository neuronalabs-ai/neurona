'use client'
/**
 * ¿La voz en vivo de Neurona tiene el micrófono? (Neurona Labs, 2-dic 2026.)
 *
 * Con la voz en vivo prendida, el módulo «Neurona Voz» escucha «Oye Nuri» todo el tiempo. Las voces propias de la app
 * (el «Oye Levy» del centro de mando y el «en vivo» manos libres de Live) abrirían el micrófono a la vez y pelearían
 * por él: con la voz en vivo prendida se quedan apagadas. Al apagarla, vuelven a ser como siempre.
 *
 * Pregunta al motor por /api/ajustes-voz al montar, cada minuto y cuando Ajustes › Voz en vivo avisa que cambió
 * (`avisarCambioVozEnVivo`). Si no hay motor (navegador sin modo servidor) o falla, cuenta como apagada.
 */
import { useEffect, useState } from 'react'

export const VOZ_EN_VIVO_EVENTO = 'neurona:voz-en-vivo'

interface EstadoVoz { encendida?: boolean; llave?: boolean; modulo?: boolean; corriendo?: boolean }

/** Tiene el micrófono si corre, o si está prendida y nada le impide correr (llave y módulo). Pura. */
export function vozEnVivoTieneMicrofono(e: EstadoVoz | null | undefined): boolean {
  if (!e) return false
  return e.corriendo === true || (e.encendida === true && e.llave === true && e.modulo === true)
}

/** Ajustes › Voz en vivo lo llama tras cada cambio, para que las otras voces se enteren al instante. */
export function avisarCambioVozEnVivo(e: EstadoVoz | null | undefined) {
  try { window.dispatchEvent(new CustomEvent(VOZ_EN_VIVO_EVENTO, { detail: vozEnVivoTieneMicrofono(e) })) } catch { /* sin ventana */ }
}

export function useVozEnVivoPrendida(): boolean {
  const [prendida, setPrendida] = useState(false)
  useEffect(() => {
    let vivo = true
    const leer = async () => {
      try {
        const r = await fetch('/api/ajustes-voz', { cache: 'no-store' })
        const j = await r.json().catch(() => null) as EstadoVoz | null
        if (vivo) setPrendida(vozEnVivoTieneMicrofono(j))
      } catch { if (vivo) setPrendida(false) }
    }
    const alCambiar = (ev: Event) => {
      const d = (ev as CustomEvent<boolean>).detail
      if (typeof d === 'boolean') setPrendida(d)
      else void leer()
    }
    void leer()
    const t = setInterval(() => { void leer() }, 60_000)
    window.addEventListener(VOZ_EN_VIVO_EVENTO, alCambiar)
    return () => { vivo = false; clearInterval(t); window.removeEventListener(VOZ_EN_VIVO_EVENTO, alCambiar) }
  }, [])
  return prendida
}
