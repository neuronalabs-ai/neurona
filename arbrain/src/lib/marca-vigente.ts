/**
 * Capa Neurona (ronda 6, N23, 26.12.15): la marca que la ventana ya aplicó, para lo que sale FUERA del DOM y no pasa por
 * `mi-marca-pagina.ts`: las notificaciones del navegador («Levy espera tu clic» salía tal cual). La fija `MiMarca` al
 * leer `/api/mi-marca`; antes de eso, la de fábrica (Neurona / Nuri). Pura salvo por el valor guardado.
 */
import { conNombres } from './mi-marca-texto'
import { MARCA_DE_FABRICA } from './neurona-fabrica'
import type { MarcaEnPagina } from './mi-marca-pagina'

let vigente: Pick<MarcaEnPagina, 'nombre' | 'asistente' | 'agentes'> | null = null

export function fijarMarcaVigente(m: Pick<MarcaEnPagina, 'nombre' | 'asistente' | 'agentes'> | null): void {
  vigente = m
}

/** El texto con el nombre del sistema y del asistente de esta Neurona. */
export function conMarcaVigente(texto: string): string {
  return conNombres(texto, vigente ?? MARCA_DE_FABRICA)
}
