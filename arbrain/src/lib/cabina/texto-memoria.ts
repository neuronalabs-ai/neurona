/**
 * El texto de un archivo de memoria tal como lo lee la persona en Taller › Memoria (26.12.18). Sin saltos CRLF (git en
 * Windows partía cada renglón), sin la cabecera `---` y sin las marcas internas en su propia línea
 * (`<!-- arbrain:camino pendiente -->`): el lector de Markdown las pintaba como texto. Pura.
 */
export function textoDeMemoria(t: string): string {
  return t
    .replace(/\r\n?/g, '\n')
    .replace(/^\uFEFF?---\n[\s\S]*?\n---\n/, '')
    .replace(/^[ \t]*<!--[\s\S]*?-->[ \t]*(?:\n|$)/gm, '')
}
