#!/usr/bin/env node
/**
 * Arma el reporte para la publicación fija «Soporte Neurona» de la comunidad (skill «diagnostico»). Sin dependencias.
 * Solo imprime: NO manda nada. La persona lo copia y lo pega ella en un comentario de esa publicación.
 *
 *   node .claude/skills/diagnostico/reporte.mjs --idioma es|en --queria "…" --paso "…" --desde "…"
 *
 * Las cuatro líneas y el enlace salen de .claude/skills/clase/clases.json (reporte.plantilla y comunidad.soporte_*),
 * que son copia de la publicación. La versión la lee de la Neurona (igual que armar.mjs). Lo que la persona contó pasa
 * por el revisor de llaves: una respuesta con forma de llave se cambia por un aviso, y correos, teléfonos y la carpeta
 * personal salen tapados. Si aun así quedara algo con forma de llave, no imprime el reporte (ESTADO=BLOQUEADO).
 *
 * Imprime: ESTADO=LISTO|BLOQUEADO, ENLACE, LINEAS_TAPADAS, y entre «--- REPORTE ---» y «--- FIN ---» el bloque para copiar.
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { raiz } from './armar.mjs'
import { buscarLlaves, limpiar } from './revisor.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
const TABLA = join(AQUI, '..', 'clase', 'clases.json')

// Lo que la persona escribe trae teléfonos sin «+» (999 123 4567, 5512345678, (512) 555-0199): el revisor común solo tapa
// los que llevan «+», porque en los registros un número de 10 cifras casi nunca es un teléfono. Aquí sí se tapan.
const TELEFONO_SIN_MAS = /(?<![\w.+])\(?\d{2,3}\)?[ -]?\d{3,4}[ -]?\d{4}(?![\w.])/g
const MARCAS_EN = { '[correo]': '[email]', '[teléfono]': '[phone]' }
const tapar = (texto, idioma) => {
  const t = texto.replace(TELEFONO_SIN_MAS, '[teléfono]')
  return idioma === 'en' ? t.replace(/\[correo\]|\[teléfono\]/g, (m) => MARCAS_EN[m]) : t
}

const TAPADA = { es: '(quité algo que parecía una llave)', en: '(I removed something that looked like a key)' }

export function version(r) {
  try {
    if (existsSync(join(r, 'VERSION'))) return readFileSync(join(r, 'VERSION'), 'utf8').trim()
    return JSON.parse(readFileSync(join(r, 'CAPAS.json'), 'utf8')).version ?? '…'
  } catch { return '…' }
}

/** El bloque de cuatro líneas con lo que contó la persona, ya limpio. Pura. */
export function armarReporte({ plantilla, respuestas, idioma = 'es' }) {
  let tapadas = 0
  const lineas = plantilla.map((linea, i) => {
    const dicho = String(respuestas[i] ?? '').replace(/\s+/g, ' ').trim()
    if (!dicho) return linea
    const { texto, quitadas } = limpiar(dicho)
    if (quitadas.length) tapadas += 1
    return linea.replace('…', () => (quitadas.length ? TAPADA[idioma] : tapar(texto, idioma)))
  })
  const texto = lineas.join('\n')
  return { texto, tapadas, estado: buscarLlaves(texto).length === 0 ? 'LISTO' : 'BLOQUEADO' }
}

export function main(argv = process.argv.slice(2), env = process.env) {
  const de = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] ?? '' : '')
  const idioma = de('--idioma') === 'en' ? 'en' : 'es'
  const tabla = JSON.parse(readFileSync(TABLA, 'utf8'))
  const { texto, tapadas, estado } = armarReporte({
    plantilla: tabla.reporte.plantilla[idioma],
    respuestas: [de('--queria'), de('--paso'), de('--desde'), version(raiz(env))],
    idioma,
  })
  const salida = [`ESTADO=${estado}`, `ENLACE=${tabla.comunidad[`soporte_${idioma}`]}`, `LINEAS_TAPADAS=${tapadas}`]
  if (estado === 'LISTO') salida.push('--- REPORTE ---', texto, '--- FIN ---')
  console.log(salida.join('\n'))
  return estado === 'LISTO' ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main()
