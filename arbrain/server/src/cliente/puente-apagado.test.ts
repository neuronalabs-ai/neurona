/**
 * Ajuste de entrega `ARBRAIN_PUENTE=apagado`: el puente con arbrain.ai no existe para este cerebro. Con el ajuste no
 * sale ninguna petición por ningún camino (envío diario, expediente, camino, vínculo de un clic, pegar el token),
 * tampoco con un token que ya estuviera guardado. Sin el ajuste, los mismos pasos sí salen (control). Datos inventados.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { Progreso, puenteApagado } from './progreso.js'

const ANTES = { edicion: process.env.ARBRAIN_EDICION, puente: process.env.ARBRAIN_PUENTE }
const poner = (k: string, v: string | undefined) => { if (v === undefined) delete process.env[k]; else process.env[k] = v }
afterEach(() => { poner('ARBRAIN_EDICION', ANTES.edicion); poner('ARBRAIN_PUENTE', ANTES.puente); vi.unstubAllGlobals() })

const BASE = 'https://arbrain.ai/api/progreso'
const TOKEN = 'arb_prueba_0123456789abcdef'

/** Un cerebro de cliente con un token YA guardado (el peor caso) y una red que anota todo lo que se le pide. */
function armar() {
  const raiz = mkdtempSync(join(tmpdir(), 'cerebro-puente-'))
  for (const d of ['.claude/memory/user', '.claude/memory/project', '.claude/plan']) mkdirSync(join(raiz, d), { recursive: true })
  const datos = mkdtempSync(join(tmpdir(), 'datos-puente-'))
  writeFileSync(join(datos, 'progreso.json'), JSON.stringify({ token: TOKEN, url: BASE, compartirTexto: true }), { mode: 0o600 })
  const pedidos: string[] = []
  const red = (async (url: unknown) => {
    pedidos.push(String(url))
    if (String(url).endsWith('/vincular')) return new Response(JSON.stringify({ codigo_dispositivo: 'dev_' + 'a1'.repeat(20), codigo_usuario: 'KX7P-2M9Q', url: '/conectar?codigo=KX7P-2M9Q', intervalo: 2, expira_en: 600 }), { status: 200 })
    if (String(url).endsWith('/vincular/token')) return new Response(JSON.stringify({ estado: 'pendiente' }), { status: 202 })
    return new Response(JSON.stringify({ ok: true }), { status: 200 })
  }) as typeof fetch
  // La red de verdad también queda vigilada: si algún camino no usara la que se le pasa, se vería aquí.
  vi.stubGlobal('fetch', red)
  const p = new Progreso(new Database(':memory:'), datos, () => raiz, () => new Date(2026, 10, 17, 9).getTime())
  return { p, datos, pedidos, red }
}

/** Todo lo que la app, el reloj del daemon o una persona pueden pedirle al puente. */
async function todosLosCaminos({ p, red }: ReturnType<typeof armar>) {
  await p.enviar(true, red)
  await p.enviar(false, red)
  await p.traerExpediente(true, red)
  await p.traerCamino(true, red)
  await p.vincular(undefined, red)
  await p.vincular('https://otro-sitio.example/api/progreso', red)
  await p.sondearVinculo(red)
  await p.esperarVinculo(red, async () => { p.cancelarVinculo() })
  p.conectar('arb_' + 'x'.repeat(43))
  p.conectar('arb_' + 'x'.repeat(43), 'https://otro-sitio.example/api/progreso', true)
  p.ajustes({ url: 'https://otro-sitio.example/api/progreso', compartir_texto: true })
  await p.enviar(true)
  await p.traerExpediente(true)
  await p.traerCamino(true)
  await p.vincular()
  p.resumen()
  p.adoptar()
}

describe('puente con arbrain.ai apagado por ajuste', () => {
  it('Neurona local: apagado de fábrica; solo «encendido» lo prende', () => {
    expect(puenteApagado({})).toBe(true)
    expect(puenteApagado({ ARBRAIN_PUENTE: '' })).toBe(true)
    expect(puenteApagado({ ARBRAIN_PUENTE: 'encendido' })).toBe(false)
    expect(puenteApagado({ ARBRAIN_PUENTE: ' Encendido\n' })).toBe(false)
    expect(puenteApagado({ ARBRAIN_PUENTE: 'apagado' })).toBe(true)
    expect(puenteApagado({ ARBRAIN_PUENTE: ' Apagado\n' })).toBe(true)
  })

  it('con el ajuste no sale ninguna petición, ni con un token ya guardado', async () => {
    process.env.ARBRAIN_EDICION = 'cliente'
    process.env.ARBRAIN_PUENTE = 'apagado'
    const m = armar()
    await todosLosCaminos(m)
    expect(m.pedidos).toEqual([])
    expect((await m.p.enviar(true, m.red)).resultado).toBe('no_cliente')
    expect((await m.p.vincular(undefined, m.red)).resultado).toBe('no_cliente')
    expect(m.p.conectar('arb_' + 'x'.repeat(43))).toEqual({ ok: false, error: expect.any(String) })
    const r = m.p.resumen()
    expect(r.apagado).toBe(true)
    expect(r.conectado).toBe(false)
    expect(r.pista).toBeNull()
    expect(r.vinculo).toBeNull()
    expect(m.pedidos).toEqual([])
    // Quitar un token viejo sí se puede: borra el archivo y no habla con nadie.
    m.p.desconectar()
    expect(existsSync(join(m.datos, 'progreso.json'))).toBe(false)
    expect(m.pedidos).toEqual([])
  })

  it('control: con «encendido» los mismos pasos sí salen (la prueba de arriba no pasa por vacía)', async () => {
    process.env.ARBRAIN_EDICION = 'cliente'
    process.env.ARBRAIN_PUENTE = 'encendido'
    const m = armar()
    expect(m.p.resumen().apagado).toBe(false)
    await todosLosCaminos(m)
    expect(m.pedidos.length).toBeGreaterThanOrEqual(6)
    expect(m.pedidos).toContain(BASE)
    expect(m.pedidos).toContain(`${BASE}/expediente`)
    expect(m.pedidos).toContain(`${BASE}/camino`)
    expect(m.pedidos).toContain(`${BASE}/vincular`)
    expect(m.pedidos).toContain('https://otro-sitio.example/api/progreso/vincular')
  })

  it('Neurona local: sin ningún ajuste tampoco sale nada', async () => {
    process.env.ARBRAIN_EDICION = 'cliente'
    delete process.env.ARBRAIN_PUENTE
    const m = armar()
    expect(m.p.resumen().apagado).toBe(true)
    await todosLosCaminos(m)
    expect(m.pedidos).toEqual([])
  })
})
