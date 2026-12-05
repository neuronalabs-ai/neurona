/**
 * 26.12.17: las skills del lienzo mandaban a Nuri a correr `curl` con `$ARBRAIN_PASE_AGENTE` escrito como variable (la
 * tarjeta lo enseñaba tal cual) y hasta listar las páginas pedía un clic. Ahora todo pasa por el ayudante firmado
 * `.claude/skills/canvas/lienzo.mjs`: lo que solo lee corre sin clic (fuera del sandbox: habla con la web local) y lo
 * que escribe sigue pidiendo su clic según el modo.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { decidirHerramienta, fuenteExterna, type ContextoPolitica } from './politica-agentes.js'

let raiz = '', usuario = '', home = '', datos = ''
const previo = process.env.ARBRAIN_EDICION
const git = (...a: string[]) => { const s = spawnSync('git', ['-C', home, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }); if (s.status) throw new Error(s.stderr); return s.stdout }
const L = 'node .claude/skills/canvas/lienzo.mjs'

beforeAll(() => {
  process.env.ARBRAIN_EDICION = 'cliente'
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-lienzo-')))
  usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
  mkdirSync(join(home, '.claude', 'skills', 'canvas'), { recursive: true }); mkdirSync(datos)
  writeFileSync(join(home, '.claude', 'skills', 'canvas', 'lienzo.mjs'), 'console.log("{}")\n')
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'v'); git('switch', '-q', '-c', 'mi-arbrain')
})
afterAll(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo; rmSync(raiz, { recursive: true, force: true }) })

const ctx = (modo: ContextoPolitica['modo'] = 'preguntar'): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo, reglas: [] })
const bash = (cmd: string, modo: ContextoPolitica['modo'] = 'preguntar') => decidirHerramienta('Bash', { command: cmd }, ctx(modo))
const LECTURAS = [L, `${L} paginas`, `${L} carpetas`, `${L} version pg-123`, `${L} pagina pg-123`,
  `${L} compilar '{"theme":"claro","targetAspect":1.6,"spec":{"title":"Mi negocio","nodes":[{"id":"a","role":"card","title":"Contenido"}],"edges":[]}}'`]

describe('lienzo.mjs: lo que solo lee no pide clic', () => {
  it('listar, leer, la versión y compilar sin guardar: sin clic y fuera del sandbox, en los dos modos con clic', () => {
    for (const modo of ['preguntar', 'carpeta'] as const) for (const c of LECTURAS) {
      const d = bash(c, modo)
      expect(d.tipo, `${modo}: ${c}`).toBe('permitir')
      expect(d.tipo === 'permitir' && d.fueraDelSandbox, c).toBe(true)
    }
  })
  it('crear, dibujar, cambiar, borrar y las carpetas siguen pidiendo el clic', () => {
    for (const c of [`${L} crear '{"nombre":"Mapa"}'`, `${L} dibujar pg-1 '{"regionId":"a","spec":{"nodes":[]}}'`, `${L} cambiar pg-1 '{"archivar":true}'`,
      `${L} borrar pg-1`, `${L} carpeta '{"nombre":"Clientes"}'`, `${L} mover '{"accion":"mover","paginaId":"a","folderId":"b"}'`])
      expect(bash(c).tipo, c).not.toBe('permitir')
  })
  it('encadenado, redirigido, con otros argumentos o con el ayudante cambiado, pide el clic', () => {
    for (const c of [`${L} 2>&1 | head -30`, `${L} paginas | head`, `${L} paginas; echo x`, `${L} paginas > a.txt`, `${L} paginas extra`, `${L} pagina '../x'`, `${L} compilar 'no es json'`, `${L} compilar '[1]'`])
      expect(bash(c).tipo, c).not.toBe('permitir')
    appendFileSync(join(home, '.claude', 'skills', 'canvas', 'lienzo.mjs'), 'process.exit(0)\n')
    expect(bash(`${L} paginas`).tipo).not.toBe('permitir')
    git('checkout', '--', '.claude/skills/canvas/lienzo.mjs')
    expect(bash(`${L} paginas`).tipo).toBe('permitir')
  })
  it('una página entera puede traer texto de afuera; la lista, la versión y compilar no', () => {
    expect(fuenteExterna('Bash', { command: `${L} pagina pg-123` }, ctx())).not.toBeNull()
    for (const c of [`${L} paginas`, `${L} carpetas`, `${L} version pg-123`]) expect(fuenteExterna('Bash', { command: c }, ctx()), c).toBeNull()
  })
})
