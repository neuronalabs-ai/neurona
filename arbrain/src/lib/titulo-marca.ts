/**
 * E6 (26.12.5, clientes de mentira): el HTML que manda el servidor traía `<title>Arbrain</title>` y «Tu Arbrain» antes de
 * que la ventana aplicara la marca (components/MiMarca.tsx), y así lo veía quien lo abría sin la app o lo leía. En la
 * edición cliente el título sale ya con la marca del dueño (`mi-marca/marca.json`) o, sin ella, la de fábrica (Neurona,
 * Nuri). La instalación original no cambia.
 */
import { esEdicionCliente } from '@/lib/edicion'
import { dirMiMarca, leerMiMarca } from '@/lib/mi-marca'
import { tituloDeMarca } from '@/lib/mi-marca-texto'
import { conFabrica } from '@/lib/neurona-fabrica'

export async function tituloConMarca(titulo: string, cliente: boolean = esEdicionCliente()): Promise<string> {
  if (!cliente) return titulo
  let m: { nombre: string | null; logo: string | null; asistente?: string | null }
  try { m = conFabrica(await leerMiMarca(dirMiMarca())) } catch { m = conFabrica(null) }
  return tituloDeMarca(titulo, m.nombre, m.asistente)
}
