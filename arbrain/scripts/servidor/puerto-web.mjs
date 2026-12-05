/**
 * Ronda 6 de clientes de prueba (N25, 26.12.15): dos instalaciones a la vez eligieron el mismo puerto web. La segunda
 * salió con `listen EADDRINUSE`, pero el supervisor dijo «está corriendo» porque en ese puerto contestaba la web de la
 * otra. Ahora: (1) la web solo cuenta como sana si contesta ESTA web (la instancia que le dio el supervisor) y su
 * proceso sigue vivo; (2) si sale porque el puerto está ocupado, se elige otro. Puro.
 */

/** ¿La web salió porque su puerto ya lo tiene otro programa? Lee la cola de su salida. */
export const puertoOcupado = (salida) => /\bEADDRINUSE\b/.test(salida ?? '')

/**
 * ¿La respuesta de `/api/version` es de la web que lanzó este supervisor? Hace falta que su proceso siga vivo y, si la
 * web dice su instancia (26.12.15 en adelante), que sea la nuestra.
 */
export function webEsNuestra(respuesta, { vivo, instancia }) {
  if (!vivo || respuesta?.status !== 200) return false
  const j = respuesta.json
  if (j && typeof j === 'object' && 'instancia' in j) return j.instancia === instancia
  return true
}

/** Lo último que escribió un proceso (para leer por qué salió), sin crecer sin fin. */
export function colaDeSalida(previa, trozo, max = 8000) {
  const t = `${previa}${trozo}`
  return t.length > max ? t.slice(-max) : t
}
