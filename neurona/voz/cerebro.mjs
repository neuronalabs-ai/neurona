// Los cuatro botones de la voz en vivo hacia el cerebro (Neurona Labs, pieza V3, 2-dic 2026).
//
// Lo usa el módulo de voz: cuando Gemini llama una función, este archivo la ejecuta contra la puerta local del cerebro
// (`/api/voz`, en la web de Neurona) y regresa SIEMPRE un texto hablable, nunca un error crudo. No tiene manos ni otra
// puerta: solo consultar, encargar, estado y ficha. No puede contestar preguntas del cerebro ni aprobar confirmaciones.
//
// Credencial: la que el motor crea en cada arranque y le pasa al módulo por su entrada (`ARBRAIN_VOZ_TOKEN`), junto con
// la dirección de la web (`ARBRAIN_VOZ_URL`, http://127.0.0.1:<puerto>). Solo abre `/api/voz`.
//
// Sale del puente de voz que ya funcionaba (cliente del cerebro, folios y ficha), sin MCP ni puerto propio. Sin dependencias.

/** Lo que el módulo le declara a Gemini. `lenta`: Gemini sigue platicando mientras el cerebro trabaja. */
export const HERRAMIENTAS = [
  {
    name: 'consultar',
    lenta: true,
    description: 'Hazle a tu cerebro una pregunta o pedido corto y espera su respuesta (hasta unos 50 segundos). Si tarda más, regresa un folio para preguntar después con estado. Para trabajos largos usa encargar.',
    parameters: { type: 'object', properties: { pregunta: { type: 'string', description: 'Lo que la persona pidió, en sus palabras.' } }, required: ['pregunta'] },
  },
  {
    name: 'encargar',
    lenta: false,
    description: 'Deja un encargo largo a tu cerebro y regresa al instante un folio, sin esperar a que termine. Luego pregunta con estado y ese folio.',
    parameters: { type: 'object', properties: { encargo: { type: 'string', description: 'El encargo, en palabras de la persona.' } }, required: ['encargo'] },
  },
  {
    name: 'estado',
    lenta: false,
    description: 'Con el folio de un recado (como «V-3»), dice si ya terminó y, si sí, la respuesta del cerebro. Solo lee.',
    parameters: { type: 'object', properties: { folio: { type: 'string', description: 'El folio, como «V-3».' } }, required: ['folio'] },
  },
  {
    name: 'ficha',
    lenta: false,
    description: 'Resumen del día que ya está escrito: agenda de hoy, lo urgente, pendientes, foco de la semana y meta del mes. Contesta al instante. Úsala primero para «¿qué tengo hoy?» o «¿algo urgente?». Si no alcanza, usa consultar.',
    parameters: { type: 'object', properties: {} },
  },
]

const TERMINALES = new Set(['completed', 'failed', 'interrupted'])
const ESTADOS = {
  queued: 'en fila, esperando su turno',
  dispatching: 'arrancando',
  running: 'trabajando en ello',
  uncertain: 'trabajando',
  waiting: 'esperando una confirmación tuya en Neurona',
  desconocido: 'sin rastro',
}

export class ErrorPuerta extends Error {}

/** Lo que se le dice a la voz sobre un folio. La voz nunca aprueba: lo que espera un clic, se confirma en pantalla. */
export function relato(e) {
  const { folio, status, texto, preguntas = [], error } = e
  if (status === 'completed') return texto || 'Tu cerebro terminó, pero no dejó texto.'
  if (status === 'failed') return `El recado ${folio} falló${error ? `: ${error}` : '.'}${texto ? ` Lo último que dijo: ${texto}` : ''}`
  if (status === 'interrupted') return `El recado ${folio} se interrumpió antes de terminar.${texto ? ` Lo último que dijo: ${texto}` : ''}`
  if (status === 'waiting') {
    const q = preguntas.length ? ` Pregunta: ${preguntas.join(' / ')}` : ''
    return `Tu cerebro te espera en Neurona (folio ${folio}): necesita tu confirmación en pantalla, en la conversación «Voz en vivo».${q} Yo no puedo aprobarlo por ti.`
  }
  if (status === 'desconocido') return `No tengo el folio ${folio}.`
  return `Tu cerebro sigue ${ESTADOS[status] ?? status} (folio ${folio}). Pregúntame por él más tarde.`
}

/**
 * @param {{ url: string, token: string, fetch?: typeof fetch, topeConsultaMs?: number, intervaloMs?: number }} op
 */
export function crearCerebro(op) {
  const base = String(op?.url ?? '').replace(/\/+$/, '')
  const token = String(op?.token ?? '')
  const f = op?.fetch ?? fetch
  const tope = Math.min(Number(op?.topeConsultaMs) || 50_000, 55_000)
  const intervalo = Number(op?.intervaloMs) || 250
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))

  if (!/^http:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{1,5}$/.test(base)) throw new ErrorPuerta('La puerta del cerebro solo vive en esta computadora (http://127.0.0.1:<puerto>).')
  if (token.length < 32) throw new ErrorPuerta('Falta la credencial de la voz.')

  async function puerta(ruta, cuerpo) {
    let res
    try {
      res = await f(`${base}/api/voz/${ruta}`, {
        method: cuerpo === undefined ? 'GET' : 'POST',
        headers: { Authorization: `Bearer ${token}`, ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
        redirect: 'manual',
        signal: AbortSignal.timeout(20_000),
      })
    } catch {
      throw new ErrorPuerta('Tu cerebro no responde ahora. ¿Está abierta Neurona?')
    }
    let json = null
    try { json = await res.json() } catch { /* sin cuerpo */ }
    if (res.status === 401) throw new ErrorPuerta('Tu cerebro no reconoce mi credencial. Hay que reiniciar la voz en vivo.')
    if (!res.ok) throw new ErrorPuerta(typeof json?.error === 'string' ? json.error : `Tu cerebro respondió ${res.status}.`)
    return json ?? {}
  }

  const hablar = async (trabajo) => { try { return await trabajo() } catch (e) { return e instanceof ErrorPuerta ? e.message : 'Algo falló al hablar con tu cerebro.' } }

  const cerebro = {
    /** Pregunta corta: deja el recado y espera hasta el tope; si tarda más, regresa el folio. */
    consultar: (pregunta) => hablar(async () => {
      const { folio } = await puerta('recado', { texto: String(pregunta ?? ''), rapido: true })
      const hasta = Date.now() + tope
      do {
        await espera(intervalo)
        const e = await puerta('estado', { folio })
        if (TERMINALES.has(e.status) || e.status === 'waiting') return relato(e)
      } while (Date.now() < hasta)
      return `Tu cerebro sigue trabajando en eso. Folio ${folio}: pregúntame por él más tarde.`
    }),
    /** Encargo largo: regresa el folio al instante. */
    encargar: (encargo) => hablar(async () => {
      const { folio } = await puerta('recado', { texto: String(encargo ?? ''), rapido: false })
      return `Listo, se lo encargué a tu cerebro. Folio ${folio}.`
    }),
    estado: (folio) => hablar(async () => relato(await puerta('estado', { folio: String(folio ?? '') }))),
    ficha: () => hablar(async () => (await puerta('ficha')).texto ?? 'No hay ficha del día.'),
    /** ¿La credencial vale? (sin tocar el cerebro). true / false. */
    salud: async () => { try { return (await puerta('salud')).ok === true } catch { return false } },
    /** Lo que llama el módulo cuando Gemini usa una función. Nombre desconocido: no hace nada. */
    ejecutar: (nombre, args = {}) => {
      if (nombre === 'consultar') return cerebro.consultar(args.pregunta)
      if (nombre === 'encargar') return cerebro.encargar(args.encargo)
      if (nombre === 'estado') return cerebro.estado(args.folio)
      if (nombre === 'ficha') return cerebro.ficha()
      return Promise.resolve(`No tengo el botón «${String(nombre).slice(0, 40)}». Solo puedo consultar, encargar, ver el estado o leer la ficha.`)
    },
  }
  return cerebro
}

/** Desde las variables que el motor le pone al módulo. */
export function cerebroDesdeEntorno(env = process.env, extra = {}) {
  return crearCerebro({ url: env.ARBRAIN_VOZ_URL, token: env.ARBRAIN_VOZ_TOKEN, ...extra })
}
