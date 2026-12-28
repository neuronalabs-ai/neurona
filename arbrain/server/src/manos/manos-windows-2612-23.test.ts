/**
 * 26.12.23: lo que falló en las manos en vivo en Windows el 27 dic 2026 (evidencia/windows-manos). El helper real es C# y
 * solo corre en Windows: aquí se prueba lo que se le pide, lo que se hace con su respuesta y que el código trae la regla.
 */
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { AdaptadorWindows, DIR_FUENTE } from './adaptadores/windows.js'
import { navegar, perfilAparte } from './navegador.js'
import type { Adaptador } from './contrato.js'
import { Freno } from './freno.js'
import { CapaApps } from './permiso-app.js'
import { mismaApp, PermisosApp } from '../cliente/permisos-app.js'

const previo = { ...process.env }
beforeEach(() => { process.env.ARBRAIN_EDICION = 'cliente'; process.env.ARBRAIN_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'neurona-2612-23-')) })
afterEach(() => { for (const k of Object.keys(process.env)) if (!(k in previo)) delete process.env[k]; Object.assign(process.env, previo) })
const fuente = readFileSync(join(DIR_FUENTE(), 'ManosWindows.cs'), 'utf8')

/** Helper falso: contesta `abrir_url` como el real y anota lo que le llegó. */
function helper() {
  const dir = mkdtempSync(join(tmpdir(), 'mw-')), exe = join(dir, 'falso.mjs'), bitacora = join(dir, 'p.jsonl')
  writeFileSync(exe, `#!/usr/bin/env node
import { createInterface } from 'node:readline'
import { appendFileSync } from 'node:fs'
createInterface({ input: process.stdin }).on('line', l => { const p = JSON.parse(l); appendFileSync(${JSON.stringify(bitacora)}, l + '\\n')
  const v = { id: 5, pid: 9, app: 'Google Chrome', titulo: 'Ejemplo', marco: { x: 0, y: 0, w: 900, h: 700 }, en_pantalla: true, z: 1 }
  const r = p.op === 'abrir_url' ? { pid: 9, ventanas: [v], ...(p.perfiles ? { aparte: 'Google Chrome' } : {}) } : p.op === 'pagina' ? { ventana: 5, titulo_pagina: 'Ejemplo', url: 'https://ejemplo.test/' } : []
  process.stdout.write(JSON.stringify({ id: p.id, ok: true, r }) + '\\n') })
`)
  chmodSync(exe, 0o755)
  return { win: new AdaptadorWindows({ exe }), pedido: () => readFileSync(bitacora, 'utf8').trim().split('\n').map(l => JSON.parse(l)).find(p => p.op === 'abrir_url') }
}

describe.skipIf(process.platform === 'win32')('Windows abre el navegador aparte, como promete el manual', () => {
  it('manda la carpeta de perfiles de las manos y Nuri sabe que es una ventana aparte', async () => {
    const { win, pedido } = helper()
    const r = await navegar(win as Adaptador, { url: 'https://ejemplo.test/' })
    win.cerrar()
    expect(pedido().perfiles).toBe(dirname(perfilAparte('chrome')))
    expect(r).toMatchObject({ ok: true, ventana: 5 })
    expect(r.detalle).toMatch(/perfil propio de las manos.*no se tocan/)
  })
  it('fuera de la edición cliente no cambia', async () => {
    process.env.ARBRAIN_EDICION = 'original'
    const { win, pedido } = helper()
    const r = await navegar(win as Adaptador, { url: 'https://ejemplo.test/' })
    win.cerrar()
    expect(pedido().perfiles).toBeUndefined()
    expect(r.detalle).toBeUndefined()
  })
  it('el helper usa un perfil por navegador, con el mismo nombre que en macOS', () => {
    expect(fuente).toMatch(/Path\.Combine\(perfiles, "navegador-" \+ exe\)/)
    expect(fuente).toMatch(/"--user-data-dir=\\"" \+ perfil/)
    expect(perfilAparte('msedge')).toMatch(/navegador-msedge$/)
    // Ningún camino abre el navegador sin pasar por ahí.
    expect(fuente.match(/Abrir\((?:"chrome\.exe"|"msedge\.exe"|"brave\.exe")/g)).toBeNull()
  })
})

describe('una app, un permiso', () => {
  const corriendo = { nombre: 'Calculator', bundle: 'calculatorapp', pid: 9104, activa: false }
  const calc = { id: 1, pid: 9104, app: 'Calculator', titulo: 'Calculadora', marco: { x: 0, y: 0, w: 500, h: 800 }, en_pantalla: true, z: 1 }

  it('abrir «Calculadora» y luego usarla pregunta una sola vez, también con «Siempre» en otra conversación', async () => {
    const store = new PermisosApp(() => join(mkdtempSync(join(tmpdir(), 'pa-')), 'siempre.json'))
    const tarjetas: string[] = []
    let apps: Array<typeof corriendo> = []
    const interno = { nombre: 'falso', apps: async () => apps, ventanas: async () => apps.length ? [calc] : [], abrir: async () => { apps = [corriendo]; return { pid: 9104, ventanas: [calc] } }, observar: async () => ({ app: 'Calculator', pid: 9104, ventana: 1, elementos: [], texto: '', total_elementos: 0 }) } as unknown as Adaptador
    const daemon = { pedir: async (p: Parameters<PermisosApp['pedir']>[0]) => { const r = store.pedir(p); if (r.estado !== 'pendiente') return r; tarjetas.push(p.app.nombre); store.resolver(r.id, 'siempre'); return { estado: 'permitida' as const } }, estado: async () => ({ estado: 'vencida' as const }) }
    const manos = (c: string) => new CapaApps(interno, { cliente: () => true, daemon, conversacion: () => c })
    await manos('a').abrir('Calculadora')
    await manos('a').observar({ pid: 9104 })
    await manos('b').observar({ app: 'Calculator' })
    expect(tarjetas).toEqual(['Calculadora'])
  })
  it('«No» a la app también vale con su otro nombre', () => {
    const store = new PermisosApp(() => '/no/existe')
    const r = store.pedir({ app: { clave: 'calculadora', nombre: 'Calculadora' }, conversacion: 'a' })
    store.resolver((r as { id: string }).id, 'no')
    expect(store.pedir({ app: { clave: 'calculatorapp', nombre: 'Calculator' }, conversacion: 'a' }).estado).toBe('negada')
  })
  it('en Mac: pedida por su nombre y ya corriendo con su bundle, es la misma; dos apps distintas no se mezclan', () => {
    expect(mismaApp({ clave: 'editor de texto', nombre: 'Editor de Texto' }, { clave: 'com.apple.textedit', nombre: 'Editor de Texto' })).toBe(true)
    expect(mismaApp({ clave: 'app-uno', nombre: 'Electron' }, { clave: 'app-dos', nombre: 'Electron' })).toBe(false)
    expect(mismaApp({ clave: 'calculatorapp', nombre: 'Calculator' }, { clave: 'systemsettings', nombre: 'Configuración' })).toBe(false)
  })
})

describe('las ventanas que se listan y la que se abre', () => {
  it('el navegador de la persona no enseña su título y dice por qué; lo demás sale igual', async () => {
    const v = (id: number, app: string, titulo: string) => ({ id, pid: id, app, titulo, marco: { x: 0, y: 0, w: 900, h: 700 }, en_pantalla: true })
    const vs = await new Freno({ nombre: 'falso', ventanas: async () => [v(1, 'Google Chrome', 'Mi banco: $1,000'), v(2, 'Explorador de Windows', 'Documentos')] } as unknown as Adaptador).ventanas()
    expect(vs[0].titulo).toBeUndefined()
    expect(vs[0].titulo_oculto).toMatch(/privacidad/)
    expect(JSON.stringify(vs)).not.toMatch(/banco/)
    expect(vs[1]).toMatchObject({ titulo: 'Documentos' })
    expect(vs[1].titulo_oculto).toBeUndefined()
  })
  it('el helper ya no toma cualquier ventana nueva ni lista apps dormidas o capas del sistema', () => {
    expect(fuente).toMatch(/if \(!Reglas\.EsDeLaApp\(/)
    expect(fuente).toMatch(/real == W32\.Pid\(h\)\) continue;/)
    expect(fuente).toMatch(/Reglas\.EsDeLaTienda\(c\) && W32\.Tapada\(h\)/)
  })
})
