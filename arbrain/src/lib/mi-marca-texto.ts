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
 *
 * En inglés (Ajustes › Idioma), la frase de un cerebro recién nacido se dice en inglés: «your brain», «your
 * assistant», sin repetir el posesivo («Your brain», no «Your your brain»). Un nombre que puso el dueño sale igual en los
 * dos idiomas. Un texto que sigue en español (los legales, lo que el catálogo no traduce) conserva la frase en español.
 */
import { nombresDeAgentes, type NombresDeAgentes } from '../features/live/agents'
import { idiomaActual, type Idioma } from '../shared/i18n/tr'

const PROTEGIDOS = /carpeta Arbrain|Acompañamiento Arbrain/g
const FIN = String.raw`(?![/\\_-]|\.\w)`
const INICIO_DE_ORACION = /(?:^|[.!?¿¡:·•|\n])\s*$/

const mayuscula = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1)

/** Las frases de la semilla (`mi-marca/marca.json` de un cerebro recién nacido) en inglés. */
const SEMILLA_EN: Record<string, string> = { 'tu cerebro': 'your brain', 'tu asistente': 'your assistant' }
const PALABRAS_ES = /\b(?:el|la|los|las|de|del|que|en|un|una|tu|tus|para|con|por|se|es|y|al|su|te|lo|como|sin|si|cuando|donde)\b|[áéíóúñ¿¡]/gi
const PALABRAS_EN = /\b(?:the|your|you|to|of|and|is|in|it|for|with|on|this|that|can|will|an|from|by|or|not|when|where|new|ask|talk)\b/gi
const cuantas = (texto: string, re: RegExp) => texto.match(re)?.length ?? 0

/** ¿Este texto se pinta en inglés? El catálogo no traduce todo: un texto que sigue en español se queda en español. */
function textoEnIngles(texto: string, idioma: Idioma): boolean {
  return idioma === 'en' && cuantas(texto, PALABRAS_EN) >= cuantas(texto, PALABRAS_ES)
}

/** «tu cerebro» → «Tu cerebro» («Your brain» en inglés); un nombre propio queda igual. Para títulos y nombres sueltos. */
export function nombreSuelto(nombre: string, idioma: Idioma = idiomaActual()): string {
  return mayuscula(idioma === 'en' ? SEMILLA_EN[nombre] ?? nombre : nombre)
}

type Palabra = 'Arbrain' | 'Levy' | 'Trinity' | 'Sensei'

/** La frase de la semilla en un texto en inglés: «Talk to your assistant»; tras un posesivo o un artículo, solo «brain». */
function cambiarEnIngles(texto: string, palabra: Palabra, nombre: string): string {
  const nucleo = nombre.replace(/^your /, '')
  const re = (antes: string) => new RegExp(String.raw`${antes}${palabra}\b${FIN}`, 'g')
  return texto
    .replace(re(String.raw`\b([Yy]our|[Mm]y|[Oo]ur|[Ii]ts|[Tt]his|[Tt]hat|[Tt]he|[Nn]o)( same| own| new| local)? `), (_, det: string, adjetivo?: string) => `${det}${adjetivo ?? ''} ${nucleo}`)
    .replace(re(String.raw`\b([Aa])n? `), (_, a: string) => `${a}${/^[aeiou]/.test(nucleo) ? 'n' : ''} ${nucleo}`)
    .replace(re(String.raw`(?<![/~\\._-])\b`), (_, i: number, todo: string) => (INICIO_DE_ORACION.test(todo.slice(0, i)) ? mayuscula(nombre) : nombre))
    // «inside your brain brain» → «inside your brain»
    .replace(new RegExp(String.raw`\b(${nucleo}) \1\b`, 'g'), '$1')
}

function cambiar(texto: string, palabra: Palabra, nombre: string, idioma: Idioma = 'es'): string {
  // Un nombre que contiene la palabra que reemplaza crecería en cada pasada de la ventana.
  if (!texto.includes(palabra) || nombre.includes(palabra)) return texto
  if (SEMILLA_EN[nombre] && textoEnIngles(texto, idioma)) return cambiarEnIngles(texto, palabra, SEMILLA_EN[nombre])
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

/**
 * La app de manos que instala Neurona se llama «Neurona Manos» en la Mac (Ajustes del Sistema, avisos de permisos:
 * neurona/manos.mjs). Los textos de la fuente la llaman «ArbrainManos»; se nombra igual que en la Mac, sea cual sea el
 * nombre del sistema, para que la persona la encuentre en la lista de permisos.
 */
export const APP_MANOS = 'Neurona Manos'

/** «Arbrain» → el nombre del sistema. */
export function conMarca(texto: string, nombre: string, idioma: Idioma = idiomaActual()): string {
  if (!texto.includes('Arbrain')) return texto
  const guardados: string[] = []
  const sinProtegidos = texto.replace(/ArbrainManos/g, APP_MANOS).replace(PROTEGIDOS, (p) => { guardados.push(p); return `\u0000${guardados.length - 1}\u0000` })
  return cambiar(sinProtegidos, 'Arbrain', nombre, idioma).replace(/\u0000(\d+)\u0000/g, (_, i: string) => guardados[Number(i)])
}

/** «Levy» → el nombre del asistente. */
export function conAsistente(texto: string, asistente: string, idioma: Idioma = idiomaActual()): string {
  return cambiar(texto, 'Levy', asistente, idioma)
}

/**
 * «Trinity» y «Sensei» → el nombre vigente de cada agente (features/live/agents.ts › nombresDeAgentes): su oficio
 * o el que les puso el dueño. Siempre se cambian: los nombres de fábrica no salen nunca.
 */
export function conAgentes(texto: string, agentes: { trinity: string; sensei: string }): string {
  return cambiar(cambiar(texto, 'Trinity', agentes.trinity), 'Sensei', agentes.sensei)
}

/** Todo junto. El sistema y el asistente, si vienen vacíos, no se tocan; los agentes salen siempre (por su oficio si `agentes` falta). */
export function conNombres(texto: string, m: { nombre?: string | null; asistente?: string | null; agentes?: NombresDeAgentes | null }, idioma: Idioma = idiomaActual()): string {
  let t = m.nombre ? conMarca(texto, m.nombre, idioma) : texto
  if (m.asistente) t = conAsistente(t, m.asistente, idioma)
  return conAgentes(t, nombresDeAgentes(m.agentes))
}

/** ¿Este texto de la pantalla sale de un documento legal? Los trozos muy cortos no cuentan: caben en cualquier parte. */
export function esTextoLegal(texto: string, legales: string): boolean {
  const t = texto.trim()
  return t.length >= 12 && legales.includes(t)
}

/**
 * El título de la pestaña con la marca. «Panel · Arbrain» → «Panel · Acme»; «Tu Arbrain» → «Acme». Con un nombre en
 * minúscula («tu cerebro») sale «Tu cerebro» y «Panel · Tu cerebro», y «Levy» sale con el nombre del asistente.
 * Vive aquí (y no en mi-marca-titulo.ts, que queda como salió de la fuente) para no tocar un archivo más.
 */
export function tituloDeMarca(titulo: string, nombre: string | null, asistente?: string | null): string {
  let t = titulo
  if (nombre) t = /^\p{Ll}/u.test(nombre) ? conMarca(t, nombre) : t.replace(/\bTu Arbrain\b/g, nombre).replace(/\bArbrain\b/g, nombre)
  return asistente ? conAsistente(t, asistente) : t
}
