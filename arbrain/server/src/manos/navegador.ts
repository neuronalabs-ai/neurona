/**
 * Navegador para las manos.
 *
 *   - `navegar`: abre una URL por comando (`open -g -a <navegador> --args --new-window`) SOLO si el
 *     navegador no corre: lo lanza en segundo plano con una ventana que queda como propia de la sesión
 *     (la única que las manos pueden cerrar al terminar). Con el navegador vivo se niega y manda a
 *     web_abrir: `open -n` mató al Chrome de Daniel el 3 nov (ver `argumentosAbrir`). No usa la barra
 *     de direcciones (el Enter por proceso no navega: falla real del 2 oct) ni toca sus pestañas.
 *   - `Vigia`: envuelve al adaptador. Si una acción en un navegador deja la página en un video
 *     (YouTube, Vimeo), lo silencia y lo pausa en el MISMO paso, antes de devolver el resultado
 *     (regla de Daniel: investigar video por transcript; un watch abierto se pausa y se silencia).
 */
import { DUENO } from '../dueno.js'
import { DIR_ARBRAIN, esEdicionCliente } from '../edicion.js'
import { join } from 'node:path'
import { dominioProtegido } from './juicio-url.js'
import { execFile } from 'node:child_process'
import type { Adaptador, App, ContextoAccion, Expectativa, Objetivo, Observacion, PedidoActuar, PedidoNavegar, PedidoObservar, ResultadoAccion, ResultadoMedios, ResultadoNavegar, ResultadoVerificar, Ventana } from './contrato.js'

export const NAVEGADORES: Record<string, { bundle: string; app: string; exe: string }> = {
  chrome: { bundle: 'com.google.Chrome', app: 'Google Chrome', exe: 'chrome' },
  brave: { bundle: 'com.brave.Browser', app: 'Brave Browser', exe: 'brave' },
  edge: { bundle: 'com.microsoft.edgemac', app: 'Microsoft Edge', exe: 'msedge' },
}
/** macOS (bundle id) y Windows (ejecutable). */
const BUNDLES_NAVEGADOR = new Set(Object.values(NAVEGADORES).flatMap(n => [n.bundle.toLowerCase(), n.exe]))

/** Páginas que reproducen video o audio solas al abrir. */
export const esVideo = (url?: string) => !!url && /^https?:\/\/([a-z0-9-]+\.)*(youtube\.com\/(watch|shorts\/|live\/)|youtu\.be\/|vimeo\.com\/\d|music\.youtube\.com\/watch|twitch\.tv\/[^/?#]+|tiktok\.com\/@[^/]+\/video|instagram\.com\/(reel|reels)\/|(x|twitter)\.com\/[^/]+\/status\/|netflix\.com\/watch|open\.spotify\.com\/(track|episode))/i.test(url)

/** URLs que hacen algo con solo abrirlas (GET con efecto): pasan por el freno como cualquier acción. */
export const URL_CON_EFECTO = /\/(log-?out|sign-?out|salir|delete|remove|unsubscribe|cancel|checkout|pay|purchase|buy|intent\/(tweet|post)|share|sharer|compose|send)\b|[?&](action|do)=(delete|remove|logout|pay|send)/i

const dormir = (ms: number) => new Promise(r => setTimeout(r, ms))

/**
 * Argumentos de `open` para un navegador que NO corre. Nunca `-n`: una segunda instancia del mismo perfil le pide al
 * Chrome vivo que abra la ventana y, si no le contesta en ~20 s (Studio usando disco como memoria), le manda SIGKILL y
 * se queda con el perfil. Falla real del 3 nov, 07:33:31→07:33:56: Chrome de la persona (pid 652) terminado por la señal 9,
 * «¿Restaurar las páginas?», Meet y YouTube Music cerrados.
 */
export function argumentosAbrir(app: string, url: string): string[] {
  return ['-g', '-a', app, '--args', '--new-window', url]
}

export const abrirPorComando = (app: string, url: string): Promise<void> =>
  new Promise((ok, mal) => execFile('open', argumentosAbrir(app, url), { timeout: 15_000 }, e => (e ? mal(e) : ok())))

/**
 * 26.12.13 (prueba de cliente del 3-dic, hallazgos 33 y 34): en la edición cliente, con el Chrome de la persona abierto,
 * `navegar` se negaba y Nuri le pedía cerrar Chrome o «la extensión de Neurona», que el cliente no tiene. Ahora abre
 * un Chrome APARTE con el perfil propio de las manos (`--user-data-dir` en la carpeta de Neurona). El riesgo del 3 nov
 * era una segunda instancia del MISMO perfil (la que espera al singleton del Chrome vivo y lo mata): con otro
 * `--user-data-dir` Chrome no le habla al de la persona, no ve sus pestañas ni sus sesiones y no lo toca. En ese
 * perfil la persona no tiene sesión: si una página pide entrar (Google), entra ella en esa ventana.
 */
export function perfilAparte(exe: string): string {
  return join(DIR_ARBRAIN(), 'manos', `navegador-${exe}`)
}

export function argumentosAbrirAparte(app: string, url: string, perfil: string): string[] {
  return ['-n', '-g', '-a', app, '--args', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--new-window', url]
}

const abrirAparteReal = (app: string, url: string, perfil: string): Promise<void> =>
  new Promise((ok, mal) => execFile('open', argumentosAbrirAparte(app, url, perfil), { timeout: 15_000 }, e => (e ? mal(e) : ok())))

const escaparRegex = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Pid del Chrome aparte de las manos, si ya corre (el proceso principal, no sus ayudantes). */
const pidAparteReal = (app: string, perfil: string): Promise<number | null> => new Promise(ok => {
  execFile('pgrep', ['-f', `/MacOS/${escaparRegex(app)} --user-data-dir=${escaparRegex(perfil)}( |$)`], { timeout: 5_000 }, (e, so) => {
    const pid = Number(String(so ?? '').trim().split(/\s+/)[0])
    ok(!e && Number.isInteger(pid) && pid > 0 ? pid : null)
  })
})

export interface DepsAparte {
  abrir: (app: string, url: string, perfil: string) => Promise<void>
  pid: (app: string, perfil: string) => Promise<number | null>
}
const DEPS_APARTE: DepsAparte = { abrir: abrirAparteReal, pid: pidAparteReal }

/** Por qué `navegar` no toca un navegador que ya corre (texto para el agente). */
export const NAVEGADOR_VIVO = (app: string) => `${app} ya está abierto y es de ${DUENO}: navegar no abre otra instancia ni pestañas en sus ventanas (una segunda instancia puede matar a la suya: falla del 3 nov). Usa web_abrir (extensión Arbrain, ventana propia en segundo plano); si la extensión no está conectada en ese perfil, díselo a ${DUENO} en vez de reintentar.`

export function validarUrl(u: string): string {
  let url: URL
  try { url = new URL(/^[a-z]+:\/\//i.test(u) ? u : `https://${u}`) } catch { throw new Error(`URL inválida: «${u}»`) }
  if (!/^https?:$/.test(url.protocol)) throw new Error(`Solo http(s): «${u}»`)
  return url.toString()
}

/** Abre la URL y devuelve la ventana (propia) con la página ya cargada; si es un video, ya silenciado y pausado. */
export async function navegar(manos: Adaptador & { adoptar?: (id: number) => void }, p: PedidoNavegar, abrir = abrirPorComando, aparte: DepsAparte = DEPS_APARTE): Promise<ResultadoNavegar> {
  if (manos.abrirUrl) return navegarConAdaptador(manos, p)
  const nav = NAVEGADORES[(p.navegador ?? 'chrome').toLowerCase()] ?? NAVEGADORES.chrome
  const url = validarUrl(p.url)
  // Con el navegador vivo no hay forma segura por comando con SU perfil: `open -n` puede matarlo y `open <url>` abre una
  // pestaña en la ventana de Daniel. En la instalación de Daniel la web con él abierto va por la extensión; en la
  // edición cliente, por un Chrome aparte con el perfil de las manos (hallazgos 33 y 34).
  const corriendo = (await manos.apps()).find(a => a.bundle === nav.bundle)
  if (corriendo && esEdicionCliente()) return navegarAparte(manos, nav, url, aparte)
  if (corriendo) return { ok: false, pid: corriendo.pid, ventana: 0, detalle: NAVEGADOR_VIVO(nav.app) }
  await abrir(nav.app, url)
  let pid: number | undefined
  let ventana: number | undefined
  const fin = Date.now() + 12_000
  while (Date.now() < fin && ventana == null) {
    pid ??= (await manos.apps()).find(a => a.bundle === nav.bundle)?.pid
    if (pid) ventana = (await manos.ventanas({ pid })).filter(w => w.en_pantalla && w.marco.h > 150).sort((a, b) => (b.z ?? 0) - (a.z ?? 0))[0]?.id
    if (ventana == null) await dormir(100)
  }
  if (!pid || ventana == null) return { ok: false, pid: pid ?? 0, ventana: 0, detalle: `${nav.app} no mostró la ventana en 12 s` }
  return terminarNavegar(manos, pid, ventana, url)
}

/** Chrome aparte (edición cliente con el navegador de la persona abierto): su ventana nueva es de las manos. */
async function navegarAparte(manos: Adaptador & { adoptar?: (id: number) => void }, nav: { app: string; exe: string }, url: string, aparte: DepsAparte): Promise<ResultadoNavegar> {
  const perfil = perfilAparte(nav.exe)
  // Si el Chrome aparte ya corre (de un encargo anterior), la ventana nueva sale en él: se busca la que no estaba.
  const yaCorria = await aparte.pid(nav.app, perfil).catch(() => null)
  const antes = new Set(yaCorria ? (await manos.ventanas({ pid: yaCorria })).map(w => w.id) : [])
  try { await aparte.abrir(nav.app, url, perfil) } catch (e) { return { ok: false, pid: 0, ventana: 0, detalle: `No pude abrir una ventana aparte de ${nav.app}: ${(e as Error).message.slice(0, 160)}` } }
  let pid: number | null = yaCorria
  let ventana: number | undefined
  const fin = Date.now() + 15_000
  while (Date.now() < fin && ventana == null) {
    pid ??= await aparte.pid(nav.app, perfil).catch(() => null)
    if (pid) ventana = (await manos.ventanas({ pid })).filter(w => !antes.has(w.id) && w.en_pantalla && w.marco.h > 150).sort((a, b) => (b.z ?? 0) - (a.z ?? 0))[0]?.id
    if (ventana == null) await dormir(150)
  }
  if (!pid || ventana == null) return { ok: false, pid: pid ?? 0, ventana: 0, detalle: `La ventana aparte de ${nav.app} no apareció en 15 s. Tu Chrome no se tocó.` }
  const r = await terminarNavegar(manos, pid, ventana, url)
  return { ...r, detalle: DETALLE_APARTE(nav.app) }
}

const DETALLE_APARTE = (app: string) => `Ventana aparte de ${app} (perfil propio de las manos; el Chrome de ${DUENO} y sus pestañas no se tocan). Si la página pide iniciar sesión, la inicia ${DUENO} en esa ventana.`

/** Adopta la ventana, espera la página pedida y silencia un video. */
async function terminarNavegar(manos: Adaptador & { adoptar?: (id: number) => void }, pid: number, ventana: number, url: string): Promise<ResultadoNavegar> {
  manos.adoptar?.(ventana)
  // Esperar a que la página sea la pedida (el host coincide). Sin `pagina` (Cua) se devuelve sin esperar.
  const host = new URL(url).host.replace(/^www\./, '')
  let pag: { titulo?: string; url?: string } = {}
  if (manos.pagina) {
    const finPag = Date.now() + 10_000
    while (Date.now() < finPag) {
      try { pag = await manos.pagina({ pid, ventana }) } catch { /* la ventana aún arma su árbol */ }
      if (pag.url && new URL(pag.url).host.replace(/^www\./, '').endsWith(host)) break
      await dormir(150)
    }
  }
  let medios: ResultadoMedios | undefined
  if (esVideo(pag.url ?? url) && manos.medios) medios = await manos.medios({ pid, ventana })
  return { ok: true, pid, ventana, url: pag.url, titulo: pag.titulo, ...(medios ? { medios } : {}) }
}

/** Windows: el adaptador abre la ventana nueva sin activarla y dice cuál es; lo demás (adoptar, esperar la página, video) igual. */
async function navegarConAdaptador(manos: Adaptador & { adoptar?: (id: number) => void }, p: PedidoNavegar): Promise<ResultadoNavegar> {
  const url = validarUrl(p.url)
  let r: { pid: number; ventanas: Ventana[]; aparte?: string }
  try { r = await manos.abrirUrl!({ ...p, url }) } catch (e) { return { ok: false, pid: 0, ventana: 0, detalle: (e as Error).message } }
  const ventana = r.ventanas.find(w => w.en_pantalla && w.marco.h > 150)?.id ?? r.ventanas[0]?.id
  if (ventana == null) return { ok: false, pid: r.pid, ventana: 0, detalle: 'el navegador no mostró la ventana' }
  manos.adoptar?.(ventana)
  const host = new URL(url).host.replace(/^www\./, '')
  let pag: { titulo?: string; url?: string } = {}
  if (manos.pagina) {
    const fin = Date.now() + 15_000
    while (Date.now() < fin) {
      try { pag = await manos.pagina({ pid: r.pid, ventana }) } catch { /* la ventana aún arma su árbol */ }
      // La barra de direcciones muestra la URL antes de cargar: se espera también un título de página real.
      const cargando = !pag.titulo || /^(loading|cargando|untitled|sin t[ií]tulo|new tab|nueva pesta[nñ]a)\b/i.test(pag.titulo)
      if (pag.url && new URL(pag.url).host.replace(/^www\./, '').endsWith(host) && !cargando) break
      // Edición cliente (red team 3 A-2): si redirigió a banca, pagos o impuestos no se espera más (el llamador la cierra).
      if (pag.url && esEdicionCliente() && dominioProtegido(pag.url)) break
      await dormir(200)
    }
  }
  let medios: ResultadoMedios | undefined
  if (esVideo(pag.url ?? url) && manos.medios) medios = await manos.medios({ pid: r.pid, ventana }).catch(() => undefined)
  return { ok: true, pid: r.pid, ventana, url: pag.url, titulo: pag.titulo, ...(medios ? { medios } : {}), ...(r.aparte ? { detalle: DETALLE_APARTE(r.aparte) } : {}) }
}

/** Base que delega todo al adaptador interno. */
export class Envoltorio implements Adaptador {
  readonly nombre: string
  constructor(readonly interno: Adaptador) { this.nombre = interno.nombre }
  observar(p: PedidoObservar): Promise<Observacion> { return this.interno.observar(p) }
  actuar(p: PedidoActuar): Promise<ResultadoAccion> { return this.interno.actuar(p) }
  apps(): Promise<App[]> { return this.interno.apps() }
  abrir(app: string) { return this.interno.abrir(app) }
  ventanas(p?: { app?: string; pid?: number }): Promise<Ventana[]> { return this.interno.ventanas(p) }
  verificar(p: Objetivo & { espera: Expectativa[] }): Promise<ResultadoVerificar> { return this.interno.verificar(p) }
  cursor() { return this.interno.cursor() }
  salud() { return this.interno.salud() }
  cerrar() { return this.interno.cerrar() }
  get contexto(): ((p: Objetivo & { ref?: string }) => Promise<ContextoAccion>) | undefined { return this.interno.contexto?.bind(this.interno) }
  get pagina(): ((p: Objetivo) => Promise<{ ventana: number; titulo?: string; url?: string }>) | undefined { return this.interno.pagina?.bind(this.interno) }
  get medios(): ((p: Objetivo & { tope_ms?: number }) => Promise<ResultadoMedios>) | undefined { return this.interno.medios?.bind(this.interno) }
  get soltar(): (() => Promise<void>) | undefined { return this.interno.soltar?.bind(this.interno) }
  get mostrar(): ((p: Objetivo) => Promise<void>) | undefined { return this.interno.mostrar?.bind(this.interno) }
  get inactividad(): (() => Promise<number | undefined>) | undefined { return this.interno.inactividad?.bind(this.interno) }
  get ultimaToma(): (() => Promise<number | undefined>) | undefined { return this.interno.ultimaToma?.bind(this.interno) }
  get abrirUrl(): Adaptador['abrirUrl'] { return this.interno.abrirUrl?.bind(this.interno) }
}

/** Silencia y pausa en el mismo paso cualquier video al que lleve una acción en el navegador. */
export class Vigia extends Envoltorio {
  private bundles = new Map<number, string>()

  private async esNavegador(p: Objetivo): Promise<number | null> {
    let pid = p.pid
    const apps = pid && this.bundles.has(pid) ? null : await this.interno.apps()
    if (!pid) pid = apps?.find(a => a.bundle === p.app || a.nombre === p.app)?.pid
    if (!pid) return null
    if (!this.bundles.has(pid)) this.bundles.set(pid, (apps ?? await this.interno.apps()).find(a => a.pid === pid)?.bundle?.toLowerCase() ?? '')
    return BUNDLES_NAVEGADOR.has(this.bundles.get(pid)!) ? pid : null
  }

  override async actuar(p: PedidoActuar): Promise<ResultadoAccion> {
    const pid = (p.accion === 'click' || p.accion === 'tecla') && this.interno.pagina && this.interno.medios ? await this.esNavegador(p) : null
    if (!pid) return this.interno.actuar(p)
    const antes = await this.interno.pagina!({ pid, ventana: p.ventana }).catch(() => null)
    const r = await this.interno.actuar(p)
    if (!r.ok) return r
    // La navegación de una SPA (YouTube) cambia la URL unos cientos de ms después del clic.
    const fin = Date.now() + 2500
    let ahora = antes
    while (Date.now() < fin) {
      ahora = await this.interno.pagina!({ pid, ventana: p.ventana }).catch(() => ahora)
      if (ahora?.url && ahora.url !== antes?.url) break
      await dormir(80)
    }
    if (!esVideo(ahora?.url)) return r
    let medios: ResultadoMedios
    try { medios = await this.interno.medios!({ pid, ventana: ahora?.ventana ?? p.ventana }) }
    catch (e) { return { ...r, detalle: `${r.detalle ?? ''} · ¡VIDEO SIN CONFIRMAR silenciado/pausado!: ${(e as Error).message.slice(0, 120)}`.trim() } }
    return { ...r, medios, detalle: `${r.detalle ?? ''} · video ${medios.silenciado ? 'silenciado' : 'SIN silenciar'} y ${medios.pausado ? 'pausado' : 'SIN pausar'} en el mismo paso`.trim() }
  }
}
