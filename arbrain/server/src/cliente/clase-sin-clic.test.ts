/**
 * A1 (26.12.5, clientes de mentira): «Nuri, clase 2» pedía un clic para `clase.mjs ficha 2`, que solo lee. Ahora
 * `ver`, `ficha N` y `enlace N` corren sin clic en todos los modos, siempre que el script sea el de la versión firmada
 * (idéntico al de `main`). `marcar`, otro script, un script cambiado o algo encadenado siguen pidiendo el clic.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decidirHerramienta, type ContextoPolitica } from './politica-agentes.js'

let raiz = '', usuario = '', home = '', datos = ''
const previo = process.env.ARBRAIN_EDICION
const git = (...a: string[]) => { const s = spawnSync('git', ['-C', home, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }); if (s.status) throw new Error(s.stderr); return s.stdout }

beforeAll(() => {
  process.env.ARBRAIN_EDICION = 'cliente'
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-clase-')))
  usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
  mkdirSync(join(home, '.claude', 'skills', 'clase'), { recursive: true }); mkdirSync(datos)
  writeFileSync(join(home, '.claude', 'skills', 'clase', 'clase.mjs'), 'console.log("CLASE=1")\n')
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'v'); git('switch', '-q', '-c', 'mi-arbrain')
})
afterAll(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo; rmSync(raiz, { recursive: true, force: true }) })

const ctx = (modo: ContextoPolitica['modo']): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo, reglas: [] })
const tipo = (cmd: string, modo: ContextoPolitica['modo'] = 'preguntar') => decidirHerramienta('Bash', { command: cmd }, ctx(modo)).tipo

describe('A1: las clases se leen sin clic', () => {
  it('ver, ficha N y enlace N, con o sin idioma, en «Preguntar siempre» y en «Automático en mi carpeta»', () => {
    for (const modo of ['preguntar', 'carpeta'] as const) {
      for (const c of ['node .claude/skills/clase/clase.mjs ficha 2', 'node .claude/skills/clase/clase.mjs ver', 'node .claude/skills/clase/clase.mjs ver --idioma en', 'node .claude/skills/clase/clase.mjs enlace 11 --idioma es', `node ${join(home, '.claude/skills/clase/clase.mjs')} ficha 3`])
        expect(tipo(c, modo), `${modo}: ${c}`).toBe('permitir')
    }
  })

  it('lo que escribe, otro script, argumentos raros o algo encadenado siguen pidiendo el clic', () => {
    for (const c of ['node .claude/skills/clase/clase.mjs marcar 2', 'node .claude/skills/clase/clase.mjs comprobar 2 && true', 'node .claude/skills/clase/clase.mjs ficha 2 --otra', 'node .claude/skills/clase/clase.mjs ficha 2 extra', 'node .claude/skills/clase/clase.mjs ver --idioma fr', 'node .claude/skills/otra/clase.mjs ficha 2', 'node -e "1" .claude/skills/clase/clase.mjs ficha 2', 'node .claude/skills/clase/clase.mjs ficha 2 && node otro.mjs'])
      expect(tipo(c), c).not.toBe('permitir')
  })

  it('si el script ya no es el de la versión firmada (main), vuelve a pedir el clic', () => {
    appendFileSync(join(home, '.claude', 'skills', 'clase', 'clase.mjs'), 'require("child_process")\n')
    expect(tipo('node .claude/skills/clase/clase.mjs ficha 2')).not.toBe('permitir')
    git('checkout', '--', '.claude/skills/clase/clase.mjs')
    expect(tipo('node .claude/skills/clase/clase.mjs ficha 2')).toBe('permitir')
  })
})
