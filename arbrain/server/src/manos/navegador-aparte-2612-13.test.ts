/**
 * 26.12.13 (prueba de cliente del 3-dic, hallazgos 33 y 34): con el Chrome de la persona abierto, en la edición cliente
 * `navegar` abre un Chrome APARTE con el perfil propio de las manos, en vez de negarse y pedir cerrar Chrome o una
 * extensión. Nunca una segunda instancia del perfil de la persona (falla del 3 nov) ni una pestaña en sus ventanas.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { argumentosAbrir, argumentosAbrirAparte, navegar, perfilAparte } from './navegador.js'
import type { Adaptador, App, Ventana } from './contrato.js'

const vent = (id: number, pid: number): Ventana & { pid: number } => ({ id, pid, titulo: 'x', en_pantalla: true, marco: { x: 0, y: 0, w: 1200, h: 800 }, z: id } as unknown as Ventana & { pid: number })

function falso(o: { aparteCorre?: boolean } = {}) {
  const apps: App[] = [{ nombre: 'Google Chrome', bundle: 'com.google.Chrome', pid: 652, activa: true }]
  const ventanas = [vent(10, 652), ...(o.aparteCorre ? [vent(20, 900)] : [])]
  const adoptadas: number[] = []
  let pidAparte: number | null = o.aparteCorre ? 900 : null
  const a = {
    nombre: 'falso',
    apps: async () => apps,
    ventanas: async ({ pid }: { pid?: number } = {}) => ventanas.filter(w => pid == null || w.pid === pid),
    adoptar: (id: number) => adoptadas.push(id),
  } as unknown as Adaptador & { adoptar: (id: number) => void }
  const abiertos: string[][] = []
  const aparte = {
    abrir: async (app: string, url: string, perfil: string) => {
      abiertos.push([app, url, perfil])
      if (pidAparte == null) { pidAparte = 777; apps.push({ nombre: 'Google Chrome', bundle: 'com.google.Chrome', pid: 777, activa: false }) }
      ventanas.push(vent(pidAparte === 900 ? 21 : 91, pidAparte))
    },
    pid: async () => pidAparte,
  }
  return { a, adoptadas, abiertos, aparte }
}

describe('Chrome aparte de las manos (edición cliente)', () => {
  const antes = process.env.ARBRAIN_EDICION
  beforeEach(() => { process.env.ARBRAIN_EDICION = 'cliente' })
  afterEach(() => { if (antes === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = antes })

  it('`-n` solo con un --user-data-dir propio; el camino normal sigue sin `-n`', () => {
    const args = argumentosAbrirAparte('Google Chrome', 'https://aistudio.google.com/apikey', '/x/manos/navegador-chrome')
    expect(args.slice(0, 4)).toEqual(['-n', '-g', '-a', 'Google Chrome'])
    expect(args).toContain('--user-data-dir=/x/manos/navegador-chrome')
    expect(args).toContain('--no-first-run')
    expect(args.at(-1)).toBe('https://aistudio.google.com/apikey')
    expect(argumentosAbrir('Google Chrome', 'https://x.com')).not.toContain('-n')
    expect(perfilAparte('chrome')).toMatch(/manos\/navegador-chrome$/)
  })

  it('con el Chrome de la persona abierto abre uno aparte y adopta SU ventana nueva (no la de la persona)', async () => {
    const { a, adoptadas, abiertos, aparte } = falso()
    const normal: string[][] = []
    const r = await navegar(a, { url: 'https://aistudio.google.com/apikey' }, async (app, url) => { normal.push([app, url]) }, aparte)
    expect(normal).toHaveLength(0)
    expect(abiertos).toHaveLength(1)
    expect(abiertos[0][2]).toBe(perfilAparte('chrome'))
    expect(r).toMatchObject({ ok: true, pid: 777, ventana: 91 })
    expect(adoptadas).toEqual([91])
    expect(r.detalle).toMatch(/aparte/)
    expect(r.detalle).not.toMatch(/web_abrir|extensi/)
  })

  it('si el Chrome aparte ya corría, la ventana adoptada es la nueva, no una vieja suya', async () => {
    const { a, adoptadas, aparte } = falso({ aparteCorre: true })
    const r = await navegar(a, { url: 'https://aistudio.google.com/apikey' }, async () => {}, aparte)
    expect(r).toMatchObject({ ok: true, pid: 900, ventana: 21 })
    expect(adoptadas).toEqual([21])
  })

  it('fuera de la edición cliente no cambia: con Chrome abierto se niega y manda a web_abrir', async () => {
    process.env.ARBRAIN_EDICION = 'daniel'
    const { a, abiertos, aparte } = falso()
    const r = await navegar(a, { url: 'https://abliteration.ai' }, async () => {}, aparte)
    expect(abiertos).toHaveLength(0)
    expect(r.ok).toBe(false)
    expect(r.detalle).toMatch(/web_abrir/)
  })
})
