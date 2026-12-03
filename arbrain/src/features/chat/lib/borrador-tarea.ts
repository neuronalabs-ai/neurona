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
