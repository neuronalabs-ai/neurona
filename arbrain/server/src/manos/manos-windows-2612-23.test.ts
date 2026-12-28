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
