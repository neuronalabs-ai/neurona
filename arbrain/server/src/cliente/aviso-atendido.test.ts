/**
 * A2 (26.12.5, clientes de mentira, cliente 4): el aviso de una aprobación volvía a la conversación con cada mensaje
 * de la persona («[Retomo: este aviso se pausó…]», 3 veces) y, como la aprobación ya se había usado, abría otra tarjeta
 * del mismo paso. Ahora un aviso cuya aprobación ya se usó no vuelve a la fila; uno todavía pendiente sí vuelve.
 * Y después de «Nuri, clase N», «recuerda que…» no pide ningún clic (la lectura de la clase no marca la conversación).
 */
import Database from 'better-sqlite3'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ChatJournal } from '../chat-runtime/journal.js'
import * as cola from './cola.js'
import { Confirmaciones } from './confirmaciones.js'
import { decidirHerramienta, fuenteExterna, type ContextoPolitica } from './politica-agentes.js'
import { guardiaHooks, _contaminadasParaPruebas } from '../guardia-agentes.js'

const id = { owner: 'yo', account: 'principal', conversationId: 'c1', turnId: 'turn-persona' }
const aviso = (turnId: string, cf: string) => ({ ...id, turnId, input: { message: `[Aviso de Neurona d-1]\nLa persona APROBÓ en su cola (${cf})`, despertador: { id: 'd-1', texto: `La persona APROBÓ en su cola de Neurona la acción que te quedó pendiente (${cf}): «x».`, programadoPara: 1, disparo: 1 } } })

describe('A2: un aviso ya atendido no vuelve a la fila', () => {
  const vigente = (cola as Record<string, unknown>).avisoSigueVigente as ((i: unknown, e: (id: string) => string | null | undefined) => boolean) | undefined

  it('la aprobación ya usada: el aviso se interrumpe y no vuelve; una todavía permitida sí vuelve', () => {
    expect(typeof vigente).toBe('function')
    for (const [estado, vuelve] of [['usada', false], ['permitida', true], ['rechazada', true]] as const) {
      const journal = new ChatJournal(new Database(':memory:'))
      const a = aviso(`turn-aviso-${estado}`, 'cf_45dba3c3a6a6')
      journal.accept(a, a.input); journal.claim(a, 'external')
      journal.accept(id, { message: 'oye, otra cosa' })
      const r = (journal.cederADaniel as (h: typeof id, n: () => string, v?: (i: unknown) => boolean) => { reencolado: unknown } | null)(id, () => 'turn-reencolado', i => vigente!(i, () => estado))
      expect(r, estado).not.toBeNull()
      expect(!!r!.reencolado, estado).toBe(vuelve)
      expect(!!journal.get({ ...id, turnId: 'turn-reencolado' }), estado).toBe(vuelve)
    }
  })

  it('los demás turnos sintéticos (subagente, despertador sin aprobación) siempre vuelven', () => {
    expect(vigente!({ despertador: { tipo: 'subagente', texto: 'cf_45dba3c3a6a6' } }, () => 'usada')).toBe(true)
    expect(vigente!({ despertador: { texto: 'recuérdale tomar agua' } }, () => 'usada')).toBe(true)
    expect(vigente!({ message: 'hola' }, () => 'usada')).toBe(true)
  })
})

describe('A2: «recuerda que…» después de una clase, sin clics', () => {
  let raiz = '', usuario = '', home = '', datos = ''
  const previo = process.env.ARBRAIN_EDICION
  const git = (...a: string[]) => { const s = spawnSync('git', ['-C', home, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }); if (s.status) throw new Error(s.stderr) }
  beforeAll(() => {
    process.env.ARBRAIN_EDICION = 'cliente'
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-recuerda-')))
    usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
    for (const d of ['.claude/skills/clase', '.claude/hooks', '.claude/memory/user']) mkdirSync(join(home, d), { recursive: true })
    mkdirSync(datos)
    writeFileSync(join(home, '.claude/skills/clase/clase.mjs'), 'console.log("CLASE=2")\n')
    writeFileSync(join(home, '.claude/hooks/memory-budget.sh'), 'echo ok\n')
    writeFileSync(join(home, '.claude/memory/MEMORY-indice.md'), '# Índice\n')
    git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'v'); git('switch', '-q', '-c', 'mi-arbrain')
  })
  afterAll(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo; _contaminadasParaPruebas().clear(); rmSync(raiz, { recursive: true, force: true }) })
  const ctx = (): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo: 'preguntar', reglas: [] })

  it('la lectura de la clase no cuenta como algo de afuera; la verificación de la memoria corre sin clic', () => {
    expect(fuenteExterna('Bash', { command: 'node .claude/skills/clase/clase.mjs ficha 2' }, ctx())).toBeNull()
    expect(decidirHerramienta('Bash', { command: 'bash .claude/hooks/memory-budget.sh' }, ctx()).tipo).toBe('permitir')
    expect(fuenteExterna('Bash', { command: 'node otro.mjs' }, ctx())).not.toBeNull()
  })

  it('en «Preguntar siempre»: clase 2 y luego guardar en la memoria y su índice → 0 tarjetas', async () => {
    const store = new Confirmaciones(new Database(':memory:'))
    const g = guardiaHooks(() => {}, { confirmaciones: () => store, hayQuienConfirme: () => true, esperaMs: 50, contexto: ctx, conversacion: { owner: 'yo', account: 'principal', conversationId: 'c-recuerda' } })
    const llamar = async (ev: 'PreToolUse' | 'PostToolUse', tool_name: string, tool_input: unknown) => {
      const [m] = g[ev]
      return m.hooks[0]({ hook_event_name: ev, tool_name, tool_input, tool_response: 'CLASE=2', tool_use_id: `t-${Math.random()}`, session_id: 's-recuerda', cwd: home } as never, undefined, { signal: new AbortController().signal }) as Promise<{ hookSpecificOutput?: { permissionDecision?: string } }>
    }
    const clase = { command: 'node .claude/skills/clase/clase.mjs ficha 2' }
    expect((await llamar('PreToolUse', 'Bash', clase)).hookSpecificOutput?.permissionDecision).not.toBe('deny')
    await llamar('PostToolUse', 'Bash', clase)
    for (const [h, i] of [['Write', { file_path: join(home, '.claude/memory/user/jefe.md'), content: 'Su jefe se llama Carlos.' }], ['Edit', { file_path: join(home, '.claude/memory/MEMORY-indice.md'), old_string: '# Índice', new_string: '# Índice\n- jefe' }], ['Bash', { command: 'bash .claude/hooks/memory-budget.sh' }]] as const)
      expect((await llamar('PreToolUse', h, i)).hookSpecificOutput?.permissionDecision, h).not.toBe('deny')
    expect(store.pendientes()).toHaveLength(0)
  })
})
