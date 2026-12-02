/**
 * Capa de entrega: aplica en toda la ventana el nombre del sistema, el nombre y la foto del asistente y el logo de
 * `mi-marca/`. Vive aparte de los archivos del autor para que una actualización no lo pise:
 * `components/MiMarca.tsx` solo lo llama.
 *
 * Los textos legales no se tocan: dicen quién responde y no dependen de cómo bautice el dueño a su sistema.
 */
import { AVISO_VERSION, DOCUMENTOS_LEGALES } from '@/features/primer-arranque/textos/legales'
import { bautizarAgentes, type NombresDeAgentes } from '@/features/live/agents'
import { conNombres, esTextoLegal, nombreSuelto } from './mi-marca-texto'

export interface MarcaEnPagina { nombre: string | null; logo: string | null; asistente?: string | null; avatar?: string | null; agentes?: NombresDeAgentes | null }

const LEGALES = [AVISO_VERSION, ...DOCUMENTOS_LEGALES.flatMap((d) => [d.resumen, d.cuerpo])].join('\n')
const ATRIBUTOS = ['aria-label', 'title', 'alt', 'placeholder']
const NO_TOCAR = 'textarea, input, [contenteditable="true"], pre, script, style'
// Un `code` suelto no se toca (un comando que el asistente enseña en el chat se ve tal cual), salvo en la ventana de
// Ajustes: ahí la bitácora pinta en `code` lo que escribe el servidor (frases con el nombre de fábrica del asistente).
const VENTANA_DE_AJUSTES = '[data-ajustes-contenido]'
const intocable = (p: Element) => !!p.closest(NO_TOCAR) || (!!p.closest('code') && !p.closest(VENTANA_DE_AJUSTES))
const IMAGENES_AUTOR = 'img[src*="icon-192"], img[src*="icon-512"], img[src$="/icon.svg"], img[src*="/brand/arbrain"]'
const MANIFIESTO = '/api/mi-marca/manifest'

/** Con cualquier respuesta hay algo que aplicar: los agentes salen por oficio aunque `marca.json` venga vacío. */
export function hayMarca(m: MarcaEnPagina | null): m is MarcaEnPagina {
  return !!m
}

/** El <head>: título, nombre en el teléfono, iconos y manifiesto. */
export function aplicarMarcaEnCabeza(m: MarcaEnPagina) {
  // Todas: al navegar, Next puede dejar por un momento la vieja y la nueva.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]')) {
    if (m.nombre && meta.content !== nombreSuelto(m.nombre)) meta.content = nombreSuelto(m.nombre)
  }
  const manifiesto = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  if (manifiesto && manifiesto.getAttribute('href') !== MANIFIESTO) manifiesto.setAttribute('href', MANIFIESTO)
}

/** El <body>: textos, atributos que se leen, logo y foto del asistente. */
export function aplicarMarcaEnPagina(m: MarcaEnPagina) {
  const hay = (v: string | null | undefined) => !!v && ((!!m.nombre && v.includes('Arbrain')) || (!!m.asistente && v.includes('Levy')) || v.includes('Trinity') || v.includes('Sensei'))
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => {
    const p = n.parentElement
    if (!p || intocable(p)) return NodeFilter.FILTER_REJECT
    return hay(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
  } })
  const nodos: Node[] = []
  for (let n = w.nextNode(); n; n = w.nextNode()) nodos.push(n)
  for (const n of nodos) {
    const v = n.nodeValue ?? ''
    if (esTextoLegal(v, LEGALES)) continue
    const nuevo = conNombres(v, m)
    if (nuevo !== v) n.nodeValue = nuevo
  }
  for (const at of ATRIBUTOS) {
    for (const el of document.querySelectorAll(`[${at}*="Arbrain"], [${at}*="Levy"], [${at}*="Trinity"], [${at}*="Sensei"]`)) {
      const v = el.getAttribute(at) ?? ''
      const nuevo = conNombres(v, m)
      if (nuevo !== v) el.setAttribute(at, nuevo)
    }
  }
  if (m.logo) {
    for (const img of document.querySelectorAll<HTMLImageElement>(IMAGENES_AUTOR)) {
      if (img.getAttribute('src') !== m.logo) { img.src = m.logo; img.srcset = '' }
    }
    // ArbrainMark pinta el logo del autor como máscara: se cambia por el logo completo.
    for (const el of document.querySelectorAll<HTMLElement>('[style*="arbrain-icono-mascara"]')) {
      el.style.maskImage = 'none'
      el.style.webkitMaskImage = 'none'
      el.style.backgroundColor = 'transparent'
      el.style.background = `url("${m.logo}") center / contain no-repeat`
    }
  }
  if (m.avatar) {
    for (const img of document.querySelectorAll<HTMLImageElement>('img[src*="levy"]')) { img.src = m.avatar; img.srcset = '' }
    // El retrato ligero (shared/components/Retrato.tsx) es un <picture>: el navegador elige por sus <source>, no por el src.
    for (const s of document.querySelectorAll<HTMLSourceElement>('picture source[srcset*="/retratos/levy"]')) { s.srcset = m.avatar; s.removeAttribute('sizes') }
    // La cara animada del asistente es un lienzo: se tapa con la foto del dueño.
    for (const cv of document.querySelectorAll<HTMLElement>('canvas')) {
      const cara = cv.closest('[class*="chat-vacio-sello"], [class*="levy"], [data-levy-face]')
      if (!cara || cara.querySelector('img[data-avatar-marca]')) continue
      const i = document.createElement('img')
      i.src = m.avatar
      i.alt = ''
      i.dataset.avatarMarca = '1'
      i.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:9999px'
      cv.style.display = 'none'
      cara.appendChild(i)
    }
  }
}

/** Vuelve a aplicar la marca cada vez que la ventana cambia. Devuelve cómo apagarlo. */
export function vigilarMarcaEnPagina(m: MarcaEnPagina): () => void {
  const opciones = { childList: true, subtree: true, characterData: true }
  let pendiente = false
  const observador = new MutationObserver(() => {
    if (pendiente) return
    pendiente = true
    requestAnimationFrame(() => {
      pendiente = false
      observador.disconnect()
      aplicarMarcaEnPagina(m)
      observador.observe(document.body, opciones)
    })
  })
  bautizarAgentes(m.agentes)
  aplicarMarcaEnPagina(m)
  observador.observe(document.body, opciones)
  return () => observador.disconnect()
}
