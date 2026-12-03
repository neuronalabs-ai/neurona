/**
 * «Crea una tarea:» precargado en cada chat nuevo (hallazgos 18 y 25, prueba de cliente 3-dic-2026).
 *
 * La tecla «C» fuera de un campo (y el botón «Pedir a Levy» del tablero) abre `/chat?draft=Crea una tarea: `. El
 * borrador se guardaba en la caja del chat nuevo (clave `new`) y el `?draft=` se quedaba en la dirección: cada chat
 * nuevo volvía a traerlo, también en inglés. Ahora el `?draft=` se consume (se borra de la dirección al usarlo) y un
 * borrador que es SOLO esa frase, guardado de antes, se vacía al abrir la caja.
 */
const FRASES = ['crea una tarea:', 'create a task:']

/** ¿El texto es solo la frase precargada de crear tarea (sin nada más escrito por la persona)? */
export function esBorradorDeTareaVacio(texto: string): boolean {
  return FRASES.includes(texto.trim().toLowerCase())
}

/** La dirección sin `draft` (para `history.replaceState`), o null si no lo traía. */
export function sinDraftEnUrl(href: string): string | null {
  const url = new URL(href)
  if (!url.searchParams.has('draft')) return null
  url.searchParams.delete('draft')
  return `${url.pathname}${url.searchParams.size ? `?${url.searchParams}` : ''}${url.hash}`
}

/**
 * 26.12.13 (hallazgo 28): en una cuenta que venía de 26.12.11 seguía saliendo en cada chat nuevo. La ventana se recarga al
 * actualizar y conserva la dirección, que aún traía el `?draft=` viejo: la versión nueva lo consumía, lo volvía a poner
 * en la caja y, como la marca «vino de la dirección» se quedaba encendida para siempre, ya nunca vaciaba ninguna caja.
 * Ahora la excepción vale una sola vez y solo para la caja que recibió el `?draft=`; y en la edición cliente esa frase
 * suelta ni se pone (ahí ningún botón ni tecla la pide: si llega, es vieja).
 */
export function debeVaciarseAlAbrir(texto: string, clave: string, claveDelDraft: string | null): boolean {
  return esBorradorDeTareaVacio(texto) && clave !== claveDelDraft
}

/** ¿El `?draft=` de la dirección se pone en la caja? En la edición cliente, «Crea una tarea:» suelto no. */
export function draftDeUrlSeUsa(draft: string, cliente: boolean): boolean {
  return !(cliente && esBorradorDeTareaVacio(draft))
}
