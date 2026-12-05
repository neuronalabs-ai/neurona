/**
 * El nombre de la bienvenida llega a la memoria de Nuri (26.12.12, prueba de cliente del 3-dic, hallazgos 14 y 19).
 *
 * La app saludaba «Buenas tardes, Dedo», pero Nuri preguntaba «¿cómo te llamas?» (en español y en inglés) y la clase 2
 * volvía a pedirlo: el nombre vivía solo en el estado de la app, no en lo que Nuri lee en cada conversación. Ahora queda
 * una línea marcada en la esencia de su memoria (`MEMORY.md › Quién es`, que se carga siempre). Se escribe al dar el
 * nombre en la bienvenida y, para quien ya la había hecho, al abrir la app (idempotente; si el nombre cambia, se cambia
 * esa misma línea). Solo servidor.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { raizCerebro } from '@/lib/raiz-cerebro'

export const MARCA_NOMBRE = '<!-- neurona:nombre -->'

const limpio = (n: string) => n.replace(/[\r\n<>`*_#]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)

// 26.12.17 (ronda 10): con el nombre de la bienvenida, Nuri le decía a «Ana» «usted misma», «estacionada» o «juntas» sin
// que dijera su género. La misma línea lo recuerda donde Nuri lee el nombre.
export const lineaNombre = (nombre: string) => `- Se llama ${limpio(nombre)} (lo dio en la bienvenida de la app): llámale así y no se lo vuelvas a preguntar. Su nombre no dice su género: mientras no lo diga, ninguna palabra con género sobre la persona (ni «tranquila», «misma», «juntas», «estacionada»). ${MARCA_NOMBRE}`

/** El texto de MEMORY.md con la línea del nombre puesta o al día. Puro. */
export function conNombre(texto: string, nombre: string): string {
  const linea = lineaNombre(nombre)
  const lineas = texto.split('\n')
  const i = lineas.findIndex(l => l.includes(MARCA_NOMBRE))
  if (i >= 0) { lineas[i] = linea; return lineas.join('\n') }
  const h = lineas.findIndex(l => /^##\s+(Quién es|Who)/i.test(l))
  if (h >= 0) { lineas.splice(h + 1, 0, '', linea); return lineas.join('\n') }
  return `${texto.replace(/\n*$/, '')}\n\n## Quién es\n\n${linea}\n`
}

/** Pone el nombre en la memoria de esta Neurona. true si escribió. Nunca lanza. */
export function asegurarNombreEnMemoria(nombre: string | null | undefined, raiz: string | null = raizCerebro()): boolean {
  if (!nombre || !limpio(nombre) || !raiz) return false
  const ruta = path.join(raiz, '.claude', 'memory', 'MEMORY.md')
  try {
    if (!existsSync(ruta)) return false
    const antes = readFileSync(ruta, 'utf8')
    const despues = conNombre(antes, nombre)
    if (despues === antes) return false
    writeFileSync(`${ruta}.tmp`, despues)
    renameSync(`${ruta}.tmp`, ruta)
    return true
  } catch { return false }
}
