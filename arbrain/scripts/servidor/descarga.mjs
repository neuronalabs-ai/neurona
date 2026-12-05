/**
 * Descarga reanudable de un adjunto firmado del release (26.12.16, pendiente de la ronda 7 de clientes de prueba).
 *
 * En la ronda 7 el servidor cerró la conexión a media descarga de la app de escritorio y el `fetch` de Node se cayó
 * por dentro (undici `assert(!this.paused)`, un fallo que no se puede atrapar): el instalador dejó la casa en el
 * navegador con «· app: Node.js v22…» como única explicación. Aquí, sin fetch: `node:http`/`node:https`, y si la
 * conexión se corta se reanuda desde el último byte con `Range` (los adjuntos del release contestan 206). Si el
 * servidor no sabe de rangos (200), se vuelve a empezar desde cero. Al final se comprueban el tamaño y la huella
 * sha256 que vienen de la etiqueta firmada; si no cuadran tras reanudar, se baja entera otra vez.
 *
 *   await bajarReanudable(url, destino, { bytes, sha256, avisar, idioma, progreso, conservar })  →  { intentos, reanudada }
 *
 * 26.12.17: también baja el programa (271 MB). `progreso(llevo)` dice cuántos bytes van; `idioma` ('es'|'en') es el de
 * los avisos (la pantalla de carga los repite); `conservar: true` deja lo bajado si se acaban los intentos por la red,
 * para que la siguiente corrida siga desde ahí (lo que ya estaba en `destino` se retoma con `Range` y, si no cuadra con
 * la huella, se baja entero otra vez).
 *
 * Lanza `DescargaFallida` con `reintentable: true` si se acabaron los intentos por la red (cortes, servidor caído,
 * 5xx), y `reintentable: false` si el servidor dice que no existe (4xx) o si lo que llega no es lo firmado.
 * Para pruebas: ARBRAIN_DESCARGA_INTENTOS (6) y ARBRAIN_DESCARGA_PAUSA_MS (2000; la pausa crece con cada intento).
 */
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, rmSync, statSync } from 'node:fs'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export class DescargaFallida extends Error {
  constructor(mensaje, { reintentable }) { super(mensaje); this.reintentable = reintentable }
}

class Corte extends Error {}

const mb = (n) => (n / 1e6).toFixed(1)
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms))
const numeroEnv = (nombre, porDefecto) => { const n = Number(process.env[nombre]); return Number.isFinite(n) && n >= 0 ? n : porDefecto }

export function sha256DeArchivo(ruta) {
  return new Promise((ok, mal) => {
    const h = createHash('sha256')
    createReadStream(ruta).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', mal)
  })
}

/** Una petición GET (con `Range` si `desde` > 0) siguiendo hasta 5 redirecciones: GitHub manda los adjuntos a su CDN. */
async function pedir(url, desde, saltos = 0) {
  const { get } = await import(url.startsWith('https:') ? 'node:https' : 'node:http')
  const headers = { 'User-Agent': 'neurona-instalador', ...(desde > 0 ? { Range: `bytes=${desde}-` } : {}) }
  const res = await new Promise((ok, mal) => {
    const req = get(url, { headers, timeout: 60_000 }, ok)
    req.on('timeout', () => req.destroy(new Corte('la descarga no respondió en 60 s')))
    req.on('error', (e) => mal(e instanceof Corte ? e : new Corte(e?.message ?? String(e))))
  })
  if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && saltos < 5) {
    res.resume()
    return pedir(new URL(res.headers.location, url).toString(), desde, saltos + 1)
  }
  return res
}

/** Un tramo: escribe lo que llegue (añadiendo si el servidor respetó el rango). Devuelve si reanudó. */
async function tramo(url, destino, bytes, desde, progreso) {
  const res = await pedir(url, desde)
  const st = res.statusCode
  if (st === 416) { res.resume(); rmSync(destino, { force: true }); throw new Corte('el servidor no aceptó el rango pedido; empiezo de cero') }
  if (st >= 500 || st === 429) { res.resume(); throw new Corte(`la descarga respondió ${st}`) }
  if (st !== 200 && st !== 206) { res.resume(); throw new DescargaFallida(`la descarga respondió ${st} (${url})`, { reintentable: false }) }
  let inicio = 0
  if (st === 206) {
    const m = /^bytes (\d+)-\d+\/(\d+|\*)$/.exec(String(res.headers['content-range'] ?? ''))
    if (!m || Number(m[1]) !== desde) { res.resume(); rmSync(destino, { force: true }); throw new Corte('el servidor mandó otro tramo; empiezo de cero') }
    if (m[2] !== '*' && Number(m[2]) !== bytes) { res.resume(); throw new DescargaFallida('el archivo del servidor no mide lo que dice la etiqueta firmada', { reintentable: false }) }
    inicio = desde
  }
  let llevo = inicio
  const contar = new Transform({
    transform(parte, _c, listo) {
      llevo += parte.length
      if (llevo > bytes) return listo(new DescargaFallida('llegó más de lo que dice la etiqueta firmada', { reintentable: false }))
      progreso(llevo)
      listo(null, parte)
    },
  })
  try {
    await pipeline(res, contar, createWriteStream(destino, { flags: inicio > 0 ? 'a' : 'w' }))
  } catch (e) {
    if (e instanceof DescargaFallida) { rmSync(destino, { force: true }); throw e }
    throw new Corte(e?.message ?? String(e))
  }
  return inicio > 0
}

/**
 * @param {string} url
 * @param {string} destino
 * @param {{ bytes: number, sha256: string, avisar?: (mensaje: string) => void, idioma?: 'es' | 'en', progreso?: (llevo: number) => void, conservar?: boolean }} opciones
 * @returns {Promise<{ intentos: number, reanudada: boolean }>}
 */
export async function bajarReanudable(url, destino, { bytes, sha256, avisar = () => {}, idioma = 'es', progreso = () => {}, conservar = false }) {
  const intentos = Math.max(1, numeroEnv('ARBRAIN_DESCARGA_INTENTOS', 6))
  const pausa = numeroEnv('ARBRAIN_DESCARGA_PAUSA_MS', 2000)
  // Lo que quedó de una corrida anterior se retoma; si mide más de lo firmado, no sirve.
  if (existsSync(destino) && statSync(destino).size > bytes) rmSync(destino, { force: true })
  let reanudada = existsSync(destino) && statSync(destino).size > 0, motivo = ''
  for (let n = 1; n <= intentos; n++) {
    motivo = ''
    const desde = existsSync(destino) ? statSync(destino).size : 0
    try {
      if (desde < bytes) reanudada = (await tramo(url, destino, bytes, desde, progreso)) || reanudada
    } catch (e) {
      if (!(e instanceof Corte)) throw e
      motivo = e.message
    }
    const tengo = existsSync(destino) ? statSync(destino).size : 0
    if (tengo === bytes) {
      if ((await sha256DeArchivo(destino)) === sha256) return { intentos: n, reanudada }
      rmSync(destino, { force: true })
      if (!reanudada) throw new DescargaFallida('lo que bajó no coincide con la huella firmada', { reintentable: false })
      motivo = 'lo reanudado no coincidió con la huella firmada; la bajo entera otra vez'
      reanudada = false
    } else if (!motivo) {
      motivo = 'la conexión se cerró antes de terminar'
    }
    if (n < intentos) {
      const ya = existsSync(destino) ? statSync(destino).size : 0
      avisar(idioma === 'en'
        ? `The download was cut off (${mb(ya)} of ${mb(bytes)} MB so far). Resuming from there, attempt ${n + 1} of ${intentos}…`
        : `Se cortó la descarga (${motivo}; llevo ${mb(ya)} de ${mb(bytes)} MB). Sigo desde ahí, intento ${n + 1} de ${intentos}…`)
      await dormir(pausa * n)
    }
  }
  if (!conservar) rmSync(destino, { force: true })
  throw new DescargaFallida(`la descarga se cortó ${intentos} veces (${motivo || 'sin terminar'})`, { reintentable: true })
}
