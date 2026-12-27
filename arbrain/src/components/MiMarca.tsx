'use client'

/**
 * Mi marca (lib/mi-marca.ts): aplica en la ventana el nombre y el logo de `mi-marca/` del dueño. Los colores no pasan
 * por aquí: `tema.css` lo enlaza el layout como hoja de estilos. Next reescribe el título y los iconos al navegar, así
 * que un observador del <head> los vuelve a poner. Sin `mi-marca/`, no hace nada.
 */
import { useEffect } from 'react'
import { tituloDeMarca } from '@/lib/mi-marca-texto'
import { aplicarMarcaEnCabeza, hayMarca, vigilarMarcaEnPagina, type MarcaEnPagina } from '@/lib/mi-marca-pagina'
import { conFabrica } from '@/lib/neurona-fabrica'
import { fijarMarcaVigente } from '@/lib/marca-vigente'

export function MiMarca() {
  useEffect(() => {
    let vivo = true
    let observador: MutationObserver | null = null
    fetch('/api/mi-marca', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      // Capa Neurona (A5): sin marca del dueño, la de Neurona (lib/neurona-fabrica.ts).
      .then((r: MarcaEnPagina | null) => {
        const m = conFabrica(r)
        if (!vivo || !hayMarca(m)) return
        // Ronda 6 (N23): lo que sale fuera de la ventana (notificaciones del navegador) usa la misma marca.
        fijarMarcaVigente(m)
        const aplicar = () => {
          const t = tituloDeMarca(document.title, m.nombre, m.asistente)
          if (t !== document.title) document.title = t
          if (m.logo) {
            document.documentElement.style.setProperty('--logo-instalacion', `url("${m.logo}")`)
            for (const l of document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]')) {
              if (l.getAttribute('href') !== m.logo) l.setAttribute('href', m.logo)
            }
          }
          aplicarMarcaEnCabeza(m)
        }
        aplicar()
        const cabeza = new MutationObserver(aplicar)
        // `content`: al navegar, Next vuelve a escribir el nombre de fábrica en la etiqueta que ya existe (el nombre de la app en el teléfono).
        cabeza.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href', 'content'] })
        // Capa de entrega (lib/mi-marca-pagina.ts): el nombre del sistema y el del asistente en toda la ventana.
        const soltarCuerpo = vigilarMarcaEnPagina(m)
        observador = { disconnect: () => { cabeza.disconnect(); soltarCuerpo() } } as MutationObserver
      })
      .catch(() => { /* sin respuesta: queda lo que pintó el servidor */ })
    return () => { vivo = false; observador?.disconnect() }
  }, [])
  return null
}
