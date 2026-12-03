/**
 * Capa Neurona (2-dic): lo que la app GUARDA a nombre del asistente (la bienvenida, los capítulos del tour, el mensaje y
 * la guía del primer día) se queda en la conversación o en la memoria, y el modelo lo lee después como suyo. La capa de
 * marca de la ventana (`mi-marca-texto.ts`) solo cambia lo que se pinta; aquí se cambia antes de guardar, con la misma
 * regla: «Levy» → el asistente (Nuri de fábrica o el que puso el dueño en mi-marca), «Arbrain» → Neurona. Solo servidor.
 */
import { conNombres } from './mi-marca-texto'
import { dirMiMarca, leerMiMarca } from './mi-marca'
import { conFabrica } from './neurona-fabrica'

/** La marca del dueño con la de fábrica en lo que falte. */
export async function marcaParaGuardar() {
  return conFabrica(await leerMiMarca(dirMiMarca()))
}

/** El texto con los nombres de esta Neurona, listo para guardarse. */
export async function paraGuardar(texto: string, marca?: Awaited<ReturnType<typeof marcaParaGuardar>>): Promise<string> {
  return conNombres(texto, marca ?? await marcaParaGuardar())
}
