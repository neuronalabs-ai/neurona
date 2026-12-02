/**
 * Ficha del día para la voz en vivo (Neurona Labs, pieza V3, 2-dic 2026).
 *
 * El botón «ficha» de la voz contesta al instante con esto: a lo más 10 líneas hablables (sin rutas, sin markdown, sin
 * enlaces) sobre la agenda de hoy, lo urgente, los pendientes, el foco de la semana y la meta del mes. Lee SOLO dos
 * archivos del cerebro de la persona (`.claude/plan/calendario.json` y `.claude/plan/objetivos.md`, los de
 * lib/planning/local.ts) y NO llama a ningún modelo: no gasta su plan ni ninguna llave.
 *
 * Es el generador de la Etapa 1 (generar-ficha.mjs) pasado a TypeScript, con un cambio: la zona horaria es la de la
 * computadora de la persona (antes estaba fija). Se calcula en cada pregunta, así que nunca está vieja.
 */

const MAX_LINEAS = 10
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const BYDAY: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }

export interface EventoFicha { titulo?: string; inicio?: string; fin?: string; todoElDia?: boolean; repetir?: string | null; omitir?: string[] }
export interface TareaFicha { titulo?: string; fecha?: string | null; prioridad?: number; hecha?: boolean }
export interface CalendarioFicha { eventos?: EventoFicha[]; tareas?: TareaFicha[] }

export function zonaDelSistema(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' }
}

/** Partes de una fecha en la zona dada. */
export function partes(fecha: Date, zona: string) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' })
  const p = Object.fromEntries(f.formatToParts(fecha).map((x) => [x.type, x.value]))
  const wd = ({ Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 } as Record<string, number>)[p.weekday] ?? 0
  return { dia: `${p.year}-${p.month}-${p.day}`, y: +p.year, m: +p.month, d: +p.day, hh: p.hour, mm: p.minute, wd }
}

const diaUTC = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
const diasEntre = (a: string, b: string) => Math.round((diaUTC(b) - diaUTC(a)) / 86400000)

/** Texto apto para voz: sin markdown, sin rutas, sin enlaces, sin emojis, en una sola línea. */
export function hablable(s: unknown): string {
  return String(s ?? '')
    .replace(/`[^`]*`/g, '')
    .replace(/(^|\s)(~|\.{1,2})?\/[\w.\-~/]+/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_#>[\]]/g, '')
    .replace(/\s+·\s+/g, ', ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function corta(s: unknown, n = 90): string {
  const t = hablable(s)
  if (t.length <= n) return t
  const cut = t.slice(0, n)
  let r = cut.slice(0, cut.lastIndexOf(' ') > 40 ? cut.lastIndexOf(' ') : n)
  // Sin paréntesis abiertos a medias: se lee raro en voz.
  if ((r.match(/\(/g) || []).length > (r.match(/\)/g) || []).length) r = r.slice(0, r.lastIndexOf('('))
  let prev
  do { prev = r; r = r.replace(/[\s,;:·—-]+$/, '').replace(/\s+(y|o|de|del|el|la|los|las|con|en|a|al|para|por|seguir)$/i, '') } while (r !== prev)
  return r.trim()
}

/** ¿El evento ocurre en `hoy` (AAAA-MM-DD en la zona dada)? RRULE DAILY/WEEKLY(BYDAY)/MONTHLY, INTERVAL, COUNT, UNTIL y omitir. */
export function ocurreHoy(ev: EventoFicha | null | undefined, hoy: string, zona: string): boolean {
  if (!ev || !ev.inicio) return false
  const inicioDia = ev.todoElDia ? String(ev.inicio).slice(0, 10) : partes(new Date(ev.inicio), zona).dia
  if (Array.isArray(ev.omitir) && ev.omitir.includes(hoy)) return false
  if (!ev.repetir) {
    if (ev.todoElDia) {
      const fin = ev.fin ? String(ev.fin).slice(0, 10) : inicioDia
      return hoy >= inicioDia && (hoy < fin || hoy === inicioDia)
    }
    return inicioDia === hoy
  }
  if (hoy < inicioDia) return false
  const r = Object.fromEntries(String(ev.repetir).replace(/^RRULE:/, '').split(';').map((x) => x.split('='))) as Record<string, string | undefined>
  const intervalo = Math.max(1, parseInt(r.INTERVAL || '1', 10))
  if (r.UNTIL && hoy.replace(/-/g, '') > r.UNTIL.slice(0, 8)) return false
  const n = diasEntre(inicioDia, hoy)
  let ok = false
  let ocurrenciasHastaHoy = 0
  if (r.FREQ === 'DAILY') { ok = n % intervalo === 0; ocurrenciasHastaHoy = Math.floor(n / intervalo) + 1 }
  else if (r.FREQ === 'WEEKLY') {
    const wdInicio = new Date(diaUTC(inicioDia)).getUTCDay()
    const dias = r.BYDAY ? r.BYDAY.split(',').map((x) => BYDAY[x.slice(-2)]) : [wdInicio]
    const semana = Math.floor((n + wdInicio) / 7)
    ok = dias.includes(new Date(diaUTC(hoy)).getUTCDay()) && semana % intervalo === 0
    if (r.COUNT) {
      for (let k = 0; k <= n; k++) {
        const sem = Math.floor((k + wdInicio) / 7)
        if (dias.includes(new Date(diaUTC(inicioDia) + k * 86400000).getUTCDay()) && sem % intervalo === 0) ocurrenciasHastaHoy++
      }
    }
  } else if (r.FREQ === 'MONTHLY') {
    const meses = (+hoy.slice(0, 4) - +inicioDia.slice(0, 4)) * 12 + (+hoy.slice(5, 7) - +inicioDia.slice(5, 7))
    ok = hoy.slice(8, 10) === inicioDia.slice(8, 10) && meses % intervalo === 0
    ocurrenciasHastaHoy = Math.floor(meses / intervalo) + 1
  }
  if (ok && r.COUNT && ocurrenciasHastaHoy > parseInt(r.COUNT, 10)) return false
  return ok
}

/** Bloque de objetivos.md: meta del mes, foco de la semana y casillas del día. */
export function objetivosDeHoy(texto: string | null | undefined, hoy: string) {
  const out: { mes: string | null; foco: string | null; pendientes: string[] } = { mes: null, foco: null, pendientes: [] }
  if (!texto) return out
  const sinComentarios = texto.replace(/<!--[\s\S]*?-->/g, '')
  const y = +hoy.slice(0, 4), m = +hoy.slice(5, 7), d = +hoy.slice(8, 10)
  const tituloMes = `${MESES[m - 1]} ${y}`
  let enMes = false, enSemana = false, enDia = false
  for (const linea of sinComentarios.split('\n')) {
    const l = linea.trim()
    let g
    if ((g = l.match(/^##\s+(.+)$/)) && !l.startsWith('###')) { enMes = g[1].trim().toLowerCase() === tituloMes; enSemana = enDia = false; continue }
    if (!enMes) continue
    if ((g = l.match(/^###\s+Semana\s+(\d+)\s*-\s*(\d+)/i)) && !l.startsWith('####')) { const a = +g[1], b = +g[2]; enSemana = a <= b ? d >= a && d <= b : d >= a || d <= b; enDia = false; continue }
    if ((g = l.match(/^####\s+(\S+)\s+(\d+)/))) { enDia = +g[2] === d; continue }
    if ((g = l.match(/^\*\*Mes:\*\*\s*(.+)$/))) { out.mes = g[1]; continue }
    if (enSemana && (g = l.match(/^\*\*Foco:\*\*\s*(.+)$/))) { out.foco = g[1]; continue }
    if (enDia && (g = l.match(/^- \[ \]\s+(.+)$/))) out.pendientes.push(g[1])
  }
  return out
}

export function generarFicha({ calendario, objetivos, ahora = new Date(), zona = zonaDelSistema() }: {
  calendario: CalendarioFicha | null | undefined; objetivos: string | null | undefined; ahora?: Date; zona?: string
}): string {
  const p = partes(ahora, zona)
  const hoy = p.dia
  const lineas = [`Actualizada el ${DIAS[p.wd]} ${p.d} de ${MESES[p.m - 1]} a las ${p.hh}:${p.mm}.`]

  const eventos = (Array.isArray(calendario?.eventos) ? calendario.eventos : []).filter((e) => ocurreHoy(e, hoy, zona))
    .map((e) => ({ hora: e.todoElDia ? null : (() => { const q = partes(new Date(e.inicio as string), zona); return `${q.hh}:${q.mm}` })(), titulo: corta(e.titulo, 70) }))
    .sort((a, b) => (a.hora ?? '00:00').localeCompare(b.hora ?? '00:00'))
  const tareas = (Array.isArray(calendario?.tareas) ? calendario.tareas : []).filter((t) => t && !t.hecha)
  const urgentes = tareas.filter((t) => t.prioridad === 1 || (t.fecha && String(t.fecha).slice(0, 10) < hoy))
  const deHoy = tareas.filter((t) => t.fecha && String(t.fecha).slice(0, 10) === hoy && t.prioridad !== 1)
  const obj = objetivosDeHoy(objetivos, hoy)

  // Agenda: lo que falta del día primero; si ya pasó todo, se dice.
  const ahoraHM = `${p.hh}:${p.mm}`
  const quedan = eventos.filter((e) => !e.hora || e.hora >= ahoraHM)
  if (eventos.length === 0) lineas.push('Hoy no tienes nada en la agenda.')
  else if (quedan.length === 0) lineas.push(`Hoy tuviste ${eventos.length} ${eventos.length === 1 ? 'cosa' : 'cosas'} en la agenda y ya pasaron todas.`)
  else {
    lineas.push(`Te ${quedan.length === 1 ? 'queda una cosa' : `quedan ${quedan.length} cosas`} en la agenda de hoy.`)
    for (const e of quedan.slice(0, 4)) lineas.push(e.hora ? `A las ${e.hora}: ${e.titulo}.` : `Todo el día: ${e.titulo}.`)
  }

  if (urgentes.length) {
    const nombres = urgentes.slice(0, 2).map((t) => corta(t.titulo, 60)).join('; y ')
    lineas.push(`Lo urgente: ${nombres}${urgentes.length > 2 ? `, y ${urgentes.length - 2} más` : ''}.`)
  } else lineas.push('No hay nada marcado como urgente.')

  const pend = [...obj.pendientes.map((x) => corta(x, 60)), ...deHoy.map((t) => corta(t.titulo, 60))]
  if (pend.length) lineas.push(`Pendientes de hoy: ${pend.slice(0, 3).join('; ')}${pend.length > 3 ? `, y ${pend.length - 3} más` : ''}.`)
  else lineas.push('No tienes pendientes anotados para hoy.')

  if (obj.foco) lineas.push(`Foco de la semana: ${corta(obj.foco, 90)}.`)
  if (obj.mes) lineas.push(`Meta del mes: ${corta(obj.mes, 90)}.`)

  return lineas.slice(0, MAX_LINEAS).map((l) => l.replace(/\.\.$/, '.')).join('\n') + '\n'
}
