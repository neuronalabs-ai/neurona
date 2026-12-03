/**
 * Hallazgos 11 y 26 de la prueba de cliente (3-dic-2026, Neurona 26.12.12).
 *
 * 11: la tarjeta decía «¿Dejas que Nuri use com.apple.TextEdit?» → nombre visible de la app.
 * 26: «Solo esta conversación» no debe valer en otra conversación. El almacén REAL del daemon (`cliente/permisos-app.ts`)
 *     detrás de la capa, con dos procesos de manos (uno por conversación, como los lanza el chat). Además se cierran dos
 *     vías por las que una llamada entraba SIN tarjeta: una ventana que no aparece en la lista y las ventanas de una app
 *     que ya corría cuando el agente la «abrió» escrita de otra forma (quedaban como propias del freno).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PermisosApp } from '../cliente/permisos-app.js'
import { CapaApps, _olvidarNombres, nombreDeBundle, nombreDeRespaldo, pareceBundle, textoPendiente, type DaemonPermisos, type Ejecutar } from './permiso-app.js'
import { Freno } from './freno.js'
import type { Adaptador, App, Ventana } from './contrato.js'

const previo = { ...process.env }
beforeEach(() => {
  process.env.ARBRAIN_EDICION = 'cliente'
  process.env.ARBRAIN_CONFIG_DIR = mkdtempSync(join(tmpdir(), 'neurona-2612-12-'))
  _olvidarNombres()
})
afterEach(() => { for (const k of Object.keys(process.env)) if (!(k in previo)) delete process.env[k]; Object.assign(process.env, previo) })

/** El daemon en el mismo proceso: mismas llamadas que `/manos/apps/pedir` y `/manos/apps/<id>`. */
function daemonDe(store: PermisosApp, anotar: Array<{ nombre: string; conversacion: string | null }> = []): DaemonPermisos {
  return {
    pedir: async (p) => { anotar.push({ nombre: p.app.nombre, conversacion: p.conversacion }); return store.pedir(p) },
    estado: async (id) => store.estadoDe(id) ?? { estado: 'vencida' },
  }
}

/** TextEdit corriendo (pid 9) con una ventana «Sin título» (90) de la persona. */
function textEdit(op: { corre?: boolean } = {}) {
  const llego: string[] = []
  const corre = op.corre ?? true
  const apps: App[] = corre ? [{ nombre: 'Editor de Texto', bundle: 'com.apple.TextEdit', pid: 9, activa: false }] : []
  const ventanas: Ventana[] = corre ? [{ id: 90, pid: 9, app: 'Editor de Texto', titulo: 'Sin título', en_pantalla: true, marco: { x: 0, y: 0, w: 600, h: 400 }, z: 1 }] : []
  const a: Adaptador = {
    nombre: 'falso',
    observar: async (p) => { llego.push(`observar:${p.ventana ?? p.pid ?? p.app}`); return { app: 'Editor de Texto', pid: 9, ventana: 90, elementos: [], texto: '', total_elementos: 0 } },
    actuar: async (p) => { llego.push(`actuar:${p.accion}:${p.ventana ?? ''}`); return { ok: true, efecto: 'confirmado' } },
    verificar: async () => ({ cumple: true, detalle: '' }),
    apps: async () => apps,
    ventanas: async () => ventanas,
    abrir: async () => { llego.push('abrir'); return { pid: 9, ventanas: [{ id: 90, pid: 9, app: 'Editor de Texto', titulo: 'Sin título', en_pantalla: true, marco: { x: 0, y: 0, w: 600, h: 400 }, z: 1 }] } },
    cursor: async () => ({ x: 0, y: 0 }),
    salud: async () => ({ ok: true, detalle: '' }),
    cerrar: async () => {},
  }
  return { a, llego }
}

describe('11 · la tarjeta dice el nombre de la app, no su bundle id', () => {
  it('pareceBundle y el respaldo sin sistema', () => {
    expect(pareceBundle('com.apple.TextEdit')).toBe(true)
    expect(pareceBundle('Editor de Texto')).toBe(false)
    expect(pareceBundle('TextEdit')).toBe(false)
    expect(nombreDeRespaldo('com.apple.TextEdit')).toBe('TextEdit')
  })

  it('en la Mac usa el nombre visible de Spotlight (en el idioma de la Mac); si falla, el último tramo', async () => {
    const llamadas: string[] = []
    const ejecutar: Ejecutar = async (cmd, args) => {
      llamadas.push(`${cmd} ${args.join(' ')}`)
      if (cmd.endsWith('mdfind')) return '/System/Applications/TextEdit.app\n'
      return 'Editor de Texto'
    }
    expect(await nombreDeBundle('com.apple.TextEdit', ejecutar, 'darwin')).toBe('Editor de Texto')
    expect(llamadas[0]).toContain("kMDItemCFBundleIdentifier == 'com.apple.TextEdit'")
    // Recuerda lo hallado: no vuelve a preguntar al sistema.
    expect(await nombreDeBundle('com.apple.textedit', async () => { throw new Error('no debía llamar') }, 'darwin')).toBe('Editor de Texto')
    _olvidarNombres()
    expect(await nombreDeBundle('com.apple.TextEdit', async () => '', 'darwin')).toBe('TextEdit')
    _olvidarNombres()
    expect(await nombreDeBundle('com.apple.TextEdit', async () => { throw new Error('no en Windows') }, 'win32')).toBe('TextEdit')
  })

  it('abrir por bundle id una app que no corre: la tarjeta lleva «Editor de Texto»', async () => {
    const store = new PermisosApp(() => join(process.env.ARBRAIN_CONFIG_DIR!, 'siempre.json'))
    const vistos: Array<{ nombre: string; conversacion: string | null }> = []
    const { a } = textEdit({ corre: false })
    const capa = new CapaApps(a, { daemon: daemonDe(store, vistos), conversacion: () => 'conv-a', esperaMs: () => 0, nombreDeBundle: async () => 'Editor de Texto' })
    await expect(capa.abrir('com.apple.TextEdit')).rejects.toThrow(textoPendiente('Editor de Texto'))
    expect(vistos[0]).toEqual({ nombre: 'Editor de Texto', conversacion: 'conv-a' })
    expect(store.pendientes()[0].app).toEqual({ clave: 'com.apple.textedit', nombre: 'Editor de Texto' })
  })
})

describe('26 · «Solo esta conversación» solo vale en esa conversación', () => {
  it('dos conversaciones (dos procesos de manos) y el almacén real del daemon', async () => {
    const store = new PermisosApp(() => join(process.env.ARBRAIN_CONFIG_DIR!, 'siempre.json'))
    const uno = textEdit(), dos = textEdit()
    const capaA = new CapaApps(new Freno(uno.a), { daemon: daemonDe(store), conversacion: () => 'conv-a', esperaMs: () => 0 })
    const capaB = new CapaApps(new Freno(dos.a), { daemon: daemonDe(store), conversacion: () => 'conv-b', esperaMs: () => 0 })

    await expect(capaA.observar({ pid: 9 })).rejects.toThrow('PERMISO_PENDIENTE')
    const [tarjeta] = store.pendientes()
    expect(store.resolver(tarjeta.id, 'conversacion').ok).toBe(true)
    await capaA.observar({ pid: 9 })
    expect(uno.llego).toEqual(['observar:9'])

    // Chat nuevo: vuelve a preguntar y no toca nada.
    await expect(capaB.observar({ pid: 9 })).rejects.toThrow('PERMISO_PENDIENTE')
    await expect(capaB.observar({ ventana: 90 })).rejects.toThrow('PERMISO_PENDIENTE')
    expect(dos.llego).toEqual([])
    expect(store.pendientes().map(p => p.conversacion)).toEqual(['conv-b'])
    // «Siempre» sí vale en todas.
    expect(store.resolver(store.pendientes()[0].id, 'siempre').ok).toBe(true)
    await capaB.observar({ pid: 9 })
    expect(dos.llego).toEqual(['observar:9'])
  })

  it('una ventana que no aparece en la lista ya no entra sin tarjeta', async () => {
    const store = new PermisosApp(() => join(process.env.ARBRAIN_CONFIG_DIR!, 'siempre.json'))
    const { a, llego } = textEdit()
    const capa = new CapaApps(a, { daemon: daemonDe(store), conversacion: () => 'conv-a', esperaMs: () => 0 })
    await expect(capa.observar({ ventana: 12345 })).rejects.toThrow('No encontré la ventana 12345')
    expect(llego).toEqual([])
    expect(store.pendientes()).toEqual([])
  })

  it('«abrir» una app que ya corría, escrita en minúsculas, no adopta las ventanas de la persona', async () => {
    const store = new PermisosApp(() => join(process.env.ARBRAIN_CONFIG_DIR!, 'siempre.json'))
    const { a } = textEdit()
    const freno = new Freno(a)
    const capa = new CapaApps(freno, { daemon: daemonDe(store), conversacion: () => 'conv-a', esperaMs: () => 0 })
    await expect(capa.abrir('com.apple.textedit')).rejects.toThrow('PERMISO_PENDIENTE')
    store.resolver(store.pendientes()[0].id, 'conversacion')
    await capa.abrir('com.apple.textedit')
    // Antes: «ya» comparaba exacto («com.apple.TextEdit» ≠ «com.apple.textedit») y la ventana 90 de la persona quedaba propia.
    expect(freno.propias.has(90)).toBe(false)
  })

  it('una app que no corría sí adopta sus ventanas nuevas (como siempre)', async () => {
    const { a } = textEdit({ corre: false })
    const freno = new Freno(a)
    await freno.abrir('com.apple.TextEdit')
    expect(freno.propias.has(90)).toBe(true)
  })
})
