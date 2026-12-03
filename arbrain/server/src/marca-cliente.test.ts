/**
 * E2-E5 (26.12.5, clientes de mentira): en la edición cliente, lo que el daemon le dice al modelo o pinta fuera de la
 * ventana no dice «Arbrain», «ARBRAIN ·» ni «Levy» (Nuri los repetía: «es Arbrain mismo el que te está esperando»,
 * «built by Levy at Neurona Labs»). Las rutas y los nombres de archivo sí se quedan.
 */
import Database from 'better-sqlite3'
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { Confirmaciones } from './cliente/confirmaciones.js'
import { fraseComando } from './cliente/frase-humana.js'
import { generarNow } from './cliente/now-alumno.js'
import type { ContextoPolitica } from './cliente/politica-agentes.js'
import { conGuardia, _contaminadasParaPruebas } from './guardia-agentes.js'
import { MENSAJE_APAGADO, MENSAJE_NO_DISPONIBLE } from './manos/politica.js'
import { conMarca } from './manos/mcp-stdio.js'
import * as asistente from './neurona-asistente.js'

const AJENOS = /\bArbrain\b(?![/\\._-])|\bARBRAIN ·|\bLevy\b|\bDaniel\b/
let raiz = '', usuario = '', home = '', datos = ''
const previo = { config: process.env.ARBRAIN_CONFIG_DIR, edicion: process.env.ARBRAIN_EDICION }

beforeAll(() => {
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-marca-')))
  usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
  for (const d of [home, datos, join(usuario, '.ssh'), join(home, '.claude', 'plan')]) mkdirSync(d, { recursive: true })
  process.env.ARBRAIN_CONFIG_DIR = join(datos, 'config')
  process.env.ARBRAIN_EDICION = 'cliente'
})
afterAll(() => {
  for (const [k, v] of [['ARBRAIN_CONFIG_DIR', previo.config], ['ARBRAIN_EDICION', previo.edicion]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  _contaminadasParaPruebas().clear()
  rmSync(raiz, { recursive: true, force: true })
})

const ctx = (): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: false, modo: 'preguntar', reglas: [] })
type Salida = { hookSpecificOutput?: { permissionDecision?: string; permissionDecisionReason?: string } }

describe('E2: la guardia le habla al modelo con la marca', () => {
  it('una acción negada dice «Guardia de Neurona», no «de Arbrain»', async () => {
    const store = new Confirmaciones(new Database(':memory:'))
    const [m] = conGuardia({}, () => {}, { confirmaciones: () => store, hayQuienConfirme: () => true, esperaMs: 50, contexto: ctx }).PreToolUse!
    const r = await m.hooks[0]({ hook_event_name: 'PreToolUse', tool_name: 'Read', tool_input: { file_path: join(usuario, '.ssh', 'id_ed25519') }, tool_use_id: 't1', session_id: 's', cwd: home } as never, undefined, { signal: new AbortController().signal }) as Salida
    expect(r.hookSpecificOutput?.permissionDecision).toBe('deny')
    expect(r.hookSpecificOutput?.permissionDecisionReason).toMatch(/Neurona/)
    expect(r.hookSpecificOutput?.permissionDecisionReason).not.toMatch(AJENOS)
  })

  it('una acción que queda en la cola dice «cola de aprobaciones de Neurona» y «Neurona te escribe»', async () => {
    const store = new Confirmaciones(new Database(':memory:'))
    const [m] = conGuardia({}, () => {}, { confirmaciones: () => store, hayQuienConfirme: () => true, esperaMs: 50, contexto: ctx, conversacion: { owner: 'yo', account: 'principal', conversationId: 'c1' } }).PreToolUse!
    const r = await m.hooks[0]({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'npm test' }, tool_use_id: 't2', session_id: 's', cwd: home } as never, undefined, { signal: new AbortController().signal }) as Salida
    expect(r.hookSpecificOutput?.permissionDecisionReason).toMatch(/cola de aprobaciones de Neurona/)
    expect(r.hookSpecificOutput?.permissionDecisionReason).not.toMatch(AJENOS)
  })

  it('el aviso que entra a la conversación y la nota «ARBRAIN ·» salen con la marca; las rutas no se tocan', () => {
    const marca = (asistente as Record<string, unknown>).marcaCliente as ((t: string, c?: boolean) => string) | undefined
    expect(typeof marca).toBe('function')
    const aviso = '[Aviso de Arbrain d1 · tu cola de aprobaciones]\nLa persona no escribió este mensaje: lo escribe Arbrain con su decisión. ARBRAIN · La persona aprobó. Pídeselo a Levy. Abre ~/Arbrain/.claude y Arbrain.app.'
    const t = marca!(aviso, true)
    expect(t).not.toMatch(AJENOS)
    expect(t).toMatch(/^\[Aviso de Neurona d1/)
    expect(t).toMatch(/NEURONA · La persona aprobó/)
    expect(t).toContain('~/Arbrain/.claude')
    expect(t).toContain('Arbrain.app')
    expect(marca!(aviso, false)).toBe(aviso)
  })
})

describe('E3, E4: la tarjeta y las manos', () => {
  it('E3: un comando que no se puede leer entero no nombra a Arbrain', () => {
    expect(fraseComando('echo "sin cerrar')).toMatch(/no se puede leer por completo/)
    expect(fraseComando('echo "sin cerrar')).not.toMatch(AJENOS)
  })

  it('E4: manos apagadas dice el menú real (Ajustes › Esta computadora › Manos y ojos) y nunca «Mac y sistema»', () => {
    expect(MENSAJE_APAGADO).toMatch(/Ajustes › Esta computadora › Manos y ojos/)
    for (const t of [MENSAJE_APAGADO, MENSAJE_NO_DISPONIBLE]) { expect(t).not.toMatch(AJENOS); expect(t).not.toMatch(/Mac y sistema/) }
  })

  it('E4: lo que responden las manos al modelo pasa por la marca (instrucciones y cada texto)', () => {
    const r = conMarca({ id: 1, result: { instructions: 'Manos de Arbrain: observa antes de actuar.', content: [{ type: 'text', text: 'La herramienta x no existe en esta versión de Arbrain.' }, { type: 'image', data: 'Arbrain' }] } }, true) as { result: { instructions: string; content: Array<{ text?: string; data?: string }> } }
    expect(r.result.instructions).toBe('Manos de Neurona: observa antes de actuar.')
    expect(r.result.content[0].text).toBe('La herramienta x no existe en esta versión de Neurona.')
    expect(r.result.content[1].data).toBe('Arbrain')
  })
})

describe('E5: now.md no nombra a Arbrain ni a Levy', () => {
  it('sin objetivos, el now.md generado no lleva nombres del autor', () => {
    const now = generarNow(home, new Date('2026-12-02T15:00:00Z'), 'America/Mexico_City')
    expect(now).toMatch(/tu Neurona/)
    expect(now).not.toMatch(AJENOS)
  })
})
