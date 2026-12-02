/**
 * Capa de entrega: cambia «Arbrain» por el nombre del sistema y «Levy» por el nombre del asistente de
 * `mi-marca/marca.json` en lo que se muestra. Sin DOM, para probarlo.
 *
 * Un nombre que empieza con mayúscula es un nombre propio («Casa Coral», «Luna») y se pone tal cual. Uno que empieza
 * con minúscula es una frase («tu cerebro», «tu asistente», lo que trae un cerebro recién nacido): lleva mayúscula
 * al inicio de la oración y no repite el posesivo («tu Arbrain» → «tu cerebro», no «tu tu cerebro»).
 *
 * No se cambia lo que dejaría de ser cierto: rutas y nombres de archivo (`~/Arbrain`, `Arbrain.app`), la carpeta real
 * («tu carpeta Arbrain») ni el programa del autor («Acompañamiento Arbrain»).
 */
const PROTEGIDOS = /carpeta Arbrain|Acompañamiento Arbrain/g
const FIN = String.raw`(?![/\\_-]|\.\w)`
const INICIO_DE_ORACION = /(?:^|[.!?¿¡:·•|\n])\s*$/

const mayuscula = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1)

/** «tu cerebro» → «Tu cerebro»; un nombre propio queda igual. Para títulos y nombres sueltos. */
export function nombreSuelto(nombre: string): string {
  return mayuscula(nombre)
}

function cambiar(texto: string, palabra: 'Arbrain' | 'Levy', nombre: string): string {
  // Un nombre que contiene la palabra que reemplaza crecería en cada pasada de la ventana.
  if (!texto.includes(palabra) || nombre.includes(palabra)) return texto
  const frase = /^\p{Ll}/u.test(nombre)
  const nucleo = frase ? nombre.replace(/^(?:tu|mi|su)\s+/, '') : nombre
  const poner = (antes: string) => (frase && INICIO_DE_ORACION.test(antes) ? mayuscula(nombre) : nombre)
  const re = (antes: string) => new RegExp(String.raw`${antes}${palabra}\b${FIN}`, 'g')
  let t = texto
  if (nucleo !== nombre) t = t.replace(re(String.raw`\b([Mm]i|[Tt]u|[Ss]u) `), (_, posesivo: string) => `${posesivo} ${nucleo}`)
  t = t
    .replace(re(String.raw`\b([Ee])l `), (_, e: string, i: number, todo: string) => (e === 'E' ? mayuscula(nombre) : poner(todo.slice(0, i))))
    .replace(re(String.raw`\bdel `), `de ${nombre}`)
    .replace(re(String.raw`\bal `), `a ${nombre}`)
  if (palabra === 'Arbrain') t = t.replace(re(String.raw`\b([Uu])n `), (_, u: string) => `${u === 'U' ? 'Una' : 'una'} copia de ${nombre}`)
  return t.replace(re(String.raw`(?<![/~\\._-])\b`), (_, i: number, todo: string) => poner(todo.slice(0, i)))
}

/** «Arbrain» → el nombre del sistema. */
export function conMarca(texto: string, nombre: string): string {
  if (!texto.includes('Arbrain')) return texto
  const guardados: string[] = []
  const sinProtegidos = texto.replace(PROTEGIDOS, (p) => { guardados.push(p); return `\u0000${guardados.length - 1}\u0000` })
  return cambiar(sinProtegidos, 'Arbrain', nombre).replace(/\u0000(\d+)\u0000/g, (_, i: string) => guardados[Number(i)])
}

/** «Levy» → el nombre del asistente. */
export function conAsistente(texto: string, asistente: string): string {
  return cambiar(texto, 'Levy', asistente)
}

/** Las dos cosas; lo que venga vacío no se toca. */
export function conNombres(texto: string, m: { nombre?: string | null; asistente?: string | null }): string {
  const t = m.nombre ? conMarca(texto, m.nombre) : texto
  return m.asistente ? conAsistente(t, m.asistente) : t
}

/** ¿Este texto de la pantalla sale de un documento legal? Los trozos muy cortos no cuentan: caben en cualquier parte. */
export function esTextoLegal(texto: string, legales: string): boolean {
  const t = texto.trim()
  return t.length >= 12 && legales.includes(t)
}
