/**
 * Nombre de `mi-marca/marca.json` en el título de la ventana (lib/mi-marca.ts). Aparte y sin node:fs: lo usa el
 * componente de cliente components/MiMarca.tsx.
 *
 * «Panel · Arbrain» → «Panel · Acme»; «Tu Arbrain» → «Acme». Pura.
 * Capa de entrega: con un nombre en minúscula («tu cerebro») el título sale «Tu cerebro» y «Panel · Tu cerebro»,
 * y «Levy» sale con el nombre del asistente.
 */
import { conAsistente, conMarca } from './mi-marca-texto'

export function tituloConMarca(titulo: string, nombre: string | null, asistente?: string | null): string {
  let t = titulo
  if (nombre) t = /^\p{Ll}/u.test(nombre) ? conMarca(t, nombre) : t.replace(/\bTu Arbrain\b/g, nombre).replace(/\bArbrain\b/g, nombre)
  return asistente ? conAsistente(t, asistente) : t
}
