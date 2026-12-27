/**
 * Rutinas por OpenRouter con tope EN LA COMPUTADORA (Neurona local, 2 dic 2026). Un OpenRouter falso en 127.0.0.1 hace
 * de `GET /api/v1/key`; ninguna llave real, ningún `claude` real.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createServer, type Server } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fijarSecreto, vaciarCofreParaPruebas } from './cofre.js'
import { MARCA_TOPE, MODELO_RUTINAS, rutinasConLlaveTope } from './rutinas-llave.js'
import { asegurarTopeRutinas, comprobarTopeOpenRouter, leerTope, MENSAJE_SIN_TOPE, mensajeRutinasSinTope, VIGENCIA_TOPE_MS } from './rutinas-tope.js'
import { MENSAJE_RUTINAS } from './suscripcion.js'
import { configuredCronEnvironment } from '../cron-account.js'

const OR = 'sk-or-v1-' + 'q'.repeat(40)
let respuesta: { status: number; cuerpo: unknown } = { status: 200, cuerpo: { data: { limit: 5, limit_remaining: 4.5 } } }
let pedidos: Array<string | undefined> = []
let srv: Server
let base = ''

beforeAll(async () => {
  srv = createServer((req, res) => {
    pedidos.push(req.headers.authorization)
    res.writeHead(respuesta.status, { 'content-type': 'application/json' })
    res.end(JSON.stringify(respuesta.cuerpo))
  })
  await new Promise<void>(r => srv.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(srv.address() as { port: number }).port}`
})
afterAll(() => new Promise<void>(r => srv.close(() => r())))

const guardado = { ...process.env }
beforeEach(() => { vaciarCofreParaPruebas(); pedidos = []; respuesta = { status: 200, cuerpo: { data: { limit: 5, limit_remaining: 4.5 } } } })
afterEach(() => { vaciarCofreParaPruebas(); for (const k of Object.keys(process.env)) if (!(k in guardado)) delete process.env[k]; Object.assign(process.env, guardado) })

function casa(): { d: string; env: NodeJS.ProcessEnv } {
  const d = mkdtempSync(join(tmpdir(), 'tope-'))
  mkdirSync(join(d, 'config'), { recursive: true })
  return { d, env: { ARBRAIN_EDICION: 'cliente', ARBRAIN_MOTOR_CLAUDE: 'suscripcion', ARBRAIN_DATA_DIR: d, ARBRAIN_CONFIG_DIR: join(d, 'config'), ARBRAIN_OPENROUTER_API: base } as NodeJS.ProcessEnv }
}
const marca = (d: string) => join(d, 'config', MARCA_TOPE)

describe('leerTope', () => {
  it('solo un «limit» numérico mayor que cero cuenta', () => {
    expect(leerTope({ data: { limit: 10, limit_remaining: 3 } })).toEqual({ ok: true, tope: 10, restante: 3 })
    for (const limit of [null, undefined, 0, -1, 'mucho']) expect(leerTope({ data: { limit } })).toEqual({ ok: false, motivo: 'sin_tope' })
    expect(leerTope(null)).toEqual({ ok: false, motivo: 'respuesta_rara' })
  })
})

describe('comprobarTopeOpenRouter (en la computadora)', () => {
  it('con tope: escribe la marca 0600 sin la llave y las rutinas pasan a OpenRouter', async () => {
    const { d, env } = casa()
    expect(rutinasConLlaveTope(env, OR)).toBe(false)
    const r = await comprobarTopeOpenRouter({ env, llave: OR })
    expect(r).toEqual({ estado: 'con_tope', tope: 5, restante: 4.5 })
    expect(pedidos).toEqual([`Bearer ${OR}`])
    const texto = readFileSync(marca(d), 'utf8')
    expect(texto).not.toContain(OR)
    expect(JSON.parse(texto)).toMatchObject({ tope: 5, restante: 4.5, origen: 'local' })
    expect(statSync(marca(d)).mode & 0o777).toBe(0o600)
    expect(rutinasConLlaveTope(env, OR)).toBe(true)
  })
  it('sin tope: borra una marca vieja y las rutinas dejan de correr', async () => {
    const { d, env } = casa()
    await comprobarTopeOpenRouter({ env, llave: OR })
    respuesta = { status: 200, cuerpo: { data: { limit: null } } }
    expect(await comprobarTopeOpenRouter({ env, llave: OR })).toEqual({ estado: 'sin_tope', motivo: 'sin_tope' })
    expect(existsSync(marca(d))).toBe(false)
    expect(rutinasConLlaveTope(env, OR)).toBe(false)
  })
  it('llave rechazada (401): también borra la marca', async () => {
    const { d, env } = casa()
    await comprobarTopeOpenRouter({ env, llave: OR })
    respuesta = { status: 401, cuerpo: {} }
    expect((await comprobarTopeOpenRouter({ env, llave: OR })).estado).toBe('sin_tope')
    expect(existsSync(marca(d))).toBe(false)
  })
  it('OpenRouter caído (500) o sin red: no toca la última comprobación', async () => {
    const { d, env } = casa()
    await comprobarTopeOpenRouter({ env, llave: OR })
    respuesta = { status: 500, cuerpo: {} }
    expect((await comprobarTopeOpenRouter({ env, llave: OR })).estado).toBe('sin_comprobar')
    expect(existsSync(marca(d))).toBe(true)
    expect((await comprobarTopeOpenRouter({ env: { ...env, ARBRAIN_OPENROUTER_API: 'http://127.0.0.1:1' }, llave: OR })).estado).toBe('sin_comprobar')
    expect(existsSync(marca(d))).toBe(true)
  })
  it('sin llave no pregunta nada', async () => {
    const { env } = casa()
    expect(await comprobarTopeOpenRouter({ env, llave: undefined })).toEqual({ estado: 'sin_llave' })
    expect(pedidos).toEqual([])
  })
  it('una dirección que no es 127.0.0.1 no reemplaza a OpenRouter (solo pruebas)', async () => {
    const { env } = casa()
    const vistos: string[] = []
    const fetchFn = (async (url: string) => { vistos.push(String(url)); return new Response(JSON.stringify({ data: { limit: 1 } }), { status: 200 }) }) as unknown as typeof fetch
    await comprobarTopeOpenRouter({ env: { ...env, ARBRAIN_OPENROUTER_API: 'https://otro.example' }, llave: OR, fetchFn })
    expect(vistos).toEqual(['https://openrouter.ai/api/v1/key'])
  })
})

describe('asegurarTopeRutinas', () => {
  it('pregunta si falta la marca o tiene más de un día; si está fresca, no', async () => {
    const { env } = casa()
    const t0 = Date.parse('2026-12-02T12:00:00Z')
    expect((await asegurarTopeRutinas({ env, llave: OR, ahora: () => t0 }))?.estado).toBe('con_tope')
    expect(await asegurarTopeRutinas({ env, llave: OR, ahora: () => t0 + 60_000 })).toBeNull()
    expect(pedidos.length).toBe(1)
    expect((await asegurarTopeRutinas({ env, llave: OR, ahora: () => t0 + VIGENCIA_TOPE_MS + 1 }))?.estado).toBe('con_tope')
    expect(pedidos.length).toBe(2)
  })
  it('fuera de la edición cliente o sin llave no hace nada', async () => {
    const { env } = casa()
    expect(await asegurarTopeRutinas({ env: { ...env, ARBRAIN_EDICION: 'original' }, llave: OR })).toBeNull()
    expect(await asegurarTopeRutinas({ env, llave: '' })).toBeNull()
    expect(pedidos).toEqual([])
  })
})

describe('el mensaje cuando no corren', () => {
  it('con llave sin tope pide el tope; sin llave pide conectarla', () => {
    expect(mensajeRutinasSinTope(OR)).toBe(MENSAJE_SIN_TOPE)
    expect(mensajeRutinasSinTope(undefined)).toBe(MENSAJE_RUTINAS)
  })
})

describe('el programador de la computadora, de punta a punta (entorno real del daemon)', () => {
  it('chat con suscripción + llave de OpenRouter con tope comprobada aquí: la rutina va por OpenRouter con Haiku, nunca por el plan', async () => {
    const { d, env } = casa()
    Object.assign(process.env, env)
    fijarSecreto('OPENROUTER_API_KEY', OR)
    expect((await asegurarTopeRutinas())?.estado).toBe('con_tope')
    const e = configuredCronEnvironment()
    expect(e.ANTHROPIC_BASE_URL).toBe('https://openrouter.ai/api')
    expect(e.ANTHROPIC_AUTH_TOKEN).toBe(OR)
    expect(e.ANTHROPIC_MODEL).toBe(MODELO_RUTINAS)
    expect(e.CLAUDE_CONFIG_DIR).toBe(join(d, 'claude'))
    expect(e.CLAUDECLAW_SOURCE).toBe('cron')
  })
  it('chat con llave de Anthropic + OpenRouter con tope: la rutina prefiere OpenRouter (con techo de gasto)', async () => {
    const { env } = casa()
    Object.assign(process.env, { ...env, ARBRAIN_MOTOR_CLAUDE: 'llave' })
    fijarSecreto('OPENROUTER_API_KEY', OR)
    fijarSecreto('ANTHROPIC_API_KEY', 'sk-ant-api03-' + 'a'.repeat(40))
    await asegurarTopeRutinas()
    const e = configuredCronEnvironment()
    expect(e.ANTHROPIC_BASE_URL).toBe('https://openrouter.ai/api')
    expect(e.ANTHROPIC_API_KEY).toBe('')
    expect(JSON.stringify(e)).not.toContain('sk-ant-api03-')
  })
  it('sin tope comprobado, con la llave de Anthropic la rutina sigue por esa llave (como antes)', () => {
    const { env } = casa()
    Object.assign(process.env, { ...env, ARBRAIN_MOTOR_CLAUDE: 'llave' })
    fijarSecreto('OPENROUTER_API_KEY', OR)
    const anth = 'sk-ant-api03-' + 'b'.repeat(40)
    fijarSecreto('ANTHROPIC_API_KEY', anth)
    writeFileSync(join(env.ARBRAIN_DATA_DIR!, 'config', 'otra.json'), '{}')
    expect(configuredCronEnvironment().ANTHROPIC_API_KEY).toBe(anth)
  })
})
