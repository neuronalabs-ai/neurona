/**
 * 26.12.17 (ronda 11): cero tarjetas por solo leer. Los manuales y las skills mandaban a Nuri a leer con comandos que la
 * guardia no entiende (`--account "$A"`, `P=…; python3 $P`, llaves `{…}`, here-docs, `npx tsx … ver`) o que no son
 * lecturas firmadas (`gog …`, `python3 …`), y cada uno pedía un clic sin cambiar nada; las verificaciones de la memoria
 * (`memory-recall.py --selftest`, `codex-context.py --check`, `intent-context.py --find`) hasta se negaban.
 *
 * Esta prueba toma las lecturas TAL COMO las escriben los documentos (comprueba que el texto sigue ahí) y las pasa por la
 * guardia de la edición cliente, con los scripts reales del repo firmados en un cerebro de prueba: ninguna pide clic.
 * Las escrituras de esos mismos documentos siguen pidiéndolo.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { argsLeerGoogle, decidirHerramienta, fuenteExterna, type ContextoPolitica } from './politica-agentes.js'
// @ts-expect-error: módulo .mjs de la skill, sin tipos.
import { ordenGog, preparar, separarCuenta, SOLO_LEER } from '../../../../.claude/skills/google-workspace/leer.mjs'

const REPO = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..'))
const doc = (r: string) => readFileSync(join(REPO, r), 'utf8')
const FIRMADOS = [
  '.claude/skills/clase/clase.mjs', '.claude/skills/clase/clases.json', '.claude/skills/google-workspace/estado.mjs',
  '.claude/skills/google-workspace/leer.mjs', '.claude/skills/respaldo-github/respaldo.mjs', '.claude/skills/diagnostico/revisor.mjs',
  '.claude/skills/artificial-brain/rutinas.mjs', '.claude/skills/canvas/lienzo.mjs', '.claude/hooks/memory-budget.sh',
  '.claude/skills/bajar-a-tierra/scripts/plan.py', '.claude/skills/memory-manager/scripts/rotar-indice.py',
  '.claude/hooks/memory-recall.py', '.claude/hooks/intent-context.py', '.claude/hooks/codex-context.py',
]

let raiz = '', usuario = '', home = '', datos = ''
const previo = process.env.ARBRAIN_EDICION
const git = (...a: string[]) => { const s = spawnSync('git', ['-C', home, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }); if (s.status) throw new Error(s.stderr); return s.stdout }

beforeAll(() => {
  process.env.ARBRAIN_EDICION = 'cliente'
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-lecturas-')))
  usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
  mkdirSync(datos, { recursive: true })
  for (const r of FIRMADOS) { mkdirSync(dirname(join(home, r)), { recursive: true }); copyFileSync(join(REPO, r), join(home, r)) }
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'v'); git('switch', '-q', '-c', 'mi-arbrain')
})
afterAll(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo; rmSync(raiz, { recursive: true, force: true }) })

const ctx = (): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo: 'preguntar', reglas: [] })
const bash = (cmd: string) => decidirHerramienta('Bash', { command: cmd }, ctx())
const L = 'node .claude/skills/google-workspace/leer.mjs'

/** [documento, texto que el documento trae, comando con valores reales]. */
const LECTURAS: Array<[string, string, string]> = [
  ['.claude/skills/google-workspace/SKILL.md', '`agenda hoy`', `${L} agenda hoy`],
  ['.claude/skills/google-workspace/SKILL.md', '`agenda manana`, `agenda semana`, `agenda dias 3`', `${L} agenda dias 3`],
  ['.claude/skills/google-workspace/SKILL.md', '`agenda 2026-11-05T00:00:00-06:00 2026-11-12T00:00:00-06:00`', `${L} agenda 2026-11-05T00:00:00-06:00 2026-11-12T00:00:00-06:00`],
  ['.claude/skills/google-workspace/SKILL.md', '`conflictos hoy`', `${L} conflictos semana --cuenta ana@gmail.com`],
  ['.claude/skills/google-workspace/SKILL.md', '`buscar-evento "dentista" dias 90`', `${L} buscar-evento "dentista" dias 90`],
  ['.claude/skills/google-workspace/SKILL.md', '`calendarios`', `${L} calendarios`],
  ['.claude/skills/google-workspace/SKILL.md', '`correo nuevos`', `${L} correo nuevos`],
  ['.claude/skills/google-workspace/SKILL.md', "`correo buscar '<consulta>' 50`", `${L} correo buscar 'from:laura@ejemplo.com newer_than:7d' 50`],
  ['.claude/skills/google-workspace/SKILL.md', '`hilo <threadId>`', `${L} hilo 18c2a9f0b1d2e3f4`],
  ['.claude/skills/google-workspace/SKILL.md', '`cabeceras <messageId>`', `${L} cabeceras 18c2a9f0b1d2e3f4`],
  ['.claude/skills/google-workspace/SKILL.md', "`correo contar '<consulta>'`", `${L} correo contar 'in:inbox -from:x'`],
  ['.claude/skills/google-workspace/SKILL.md', '`leer.mjs contactos "<nombre>"`', `${L} contactos "Laura Pérez"`],
  ['.claude/skills/google-workspace/SKILL.md', '`leer.mjs borradores`', `${L} borradores`],
  ['.claude/skills/google-workspace/SKILL.md', '`leer.mjs libre <desde> <hasta>`', `${L} libre 2026-11-05 2026-11-06`],
  ['.claude/skills/google-workspace/SKILL.md', '`node .claude/skills/google-workspace/leer.mjs zona`', `${L} zona`],
  ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', `${L} mensajes 'in:inbox after:2026/08/01 before:2026/09/01' todos`, `${L} mensajes 'in:inbox after:2026/08/01 before:2026/09/01' todos`],
  ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', `${L} correo contar 'in:sent to:alguien@ejemplo.com'`, `${L} correo contar 'in:sent to:alguien@ejemplo.com'`],
  ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', '`leer.mjs etiqueta TRASH`', `${L} etiqueta TRASH`],
  ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', '`leer.mjs etiqueta Archivado-2026-11-01`', `${L} etiqueta Archivado-2026-11-01`],
  ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', '`leer.mjs filtros`', `${L} filtros`],
  ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', '`leer.mjs etiquetas`', `${L} etiquetas`],
  ['.claude/skills/habit-system/references/tiempo-y-calendario.md', `${L} agenda 2026-10-12T00:00:00-05:00 2026-10-19T00:00:00-05:00`, `${L} agenda 2026-10-12T00:00:00-05:00 2026-10-19T00:00:00-05:00`],
  ['arbrain/cerebro/manuales/modo-monje.md', `${L} agenda semana`, `${L} agenda semana`],
  ['arbrain/cerebro/manuales/google-calendar-gmail.md', `${L} correo buscar 'newer_than:2d' 3`, `${L} correo buscar 'newer_than:2d' 3`],
  ['arbrain/cerebro/manuales/google-calendar-gmail.md', 'node .claude/skills/google-workspace/estado.mjs', 'node .claude/skills/google-workspace/estado.mjs'],
  ['arbrain/cerebro/manuales/now-sincronizado.md', 'node .claude/skills/google-workspace/estado.mjs', 'node .claude/skills/google-workspace/estado.mjs'],
  ['.claude/skills/bajar-a-tierra/SKILL.md', 'python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado', 'python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado'],
  ['.claude/skills/bajar-a-tierra/references/mi-camino.md', 'python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado', 'python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado'],
  ['arbrain/cerebro/manuales/memoria.md', 'python3 .claude/hooks/memory-recall.py --selftest', 'python3 .claude/hooks/memory-recall.py --selftest'],
  ['arbrain/cerebro/manuales/memoria.md', 'bash .claude/hooks/memory-budget.sh', 'bash .claude/hooks/memory-budget.sh'],
  ['arbrain/cerebro/manuales/memoria.md', 'python3 .claude/skills/memory-manager/scripts/rotar-indice.py ', 'python3 .claude/skills/memory-manager/scripts/rotar-indice.py'],
  ['arbrain/cerebro/manuales/memoria.md', 'rg -i "<tema>" .claude/memory/MEMORY-indice.md .claude/memory/MEMORY-user.md .claude/memory/MEMORY-archivo.md', 'rg -i "precios" .claude/memory/MEMORY-indice.md .claude/memory/MEMORY-user.md .claude/memory/MEMORY-archivo.md'],
  ['.claude/skills/memory-manager/SKILL.md', 'rg -i "<tema>" .claude/memory/MEMORY-indice.md .claude/memory/MEMORY-user.md .claude/memory/MEMORY-archivo.md', 'rg -i "precios" .claude/memory/MEMORY-indice.md .claude/memory/MEMORY-user.md .claude/memory/MEMORY-archivo.md'],
  ['.claude/references/cerebro-compartido.md', 'python3 .claude/hooks/codex-context.py --check', 'python3 .claude/hooks/codex-context.py --check'],
  ['.claude/references/cerebro-compartido.md', 'python3 .claude/hooks/memory-recall.py --selftest', 'python3 .claude/hooks/memory-recall.py --selftest'],
  ['.claude/references/operacion-por-intencion.md', "python3 .claude/hooks/intent-context.py --find 'tema o intención'", "python3 .claude/hooks/intent-context.py --find 'precios de consulta'"],
  ['.claude/skills/os-audit/SKILL.md', 'node .claude/skills/artificial-brain/rutinas.mjs', 'node .claude/skills/artificial-brain/rutinas.mjs'],
  ['arbrain/cerebro/manuales/preparar-tu-computadora.md', 'which git python3 brew', 'which git python3 brew'],
  ['arbrain/cerebro/manuales/preparar-tu-computadora.md', '`which python`', 'which python'],
  ['.claude/skills/ideal-funnels/references/mercado-json.md', 'jq empty .claude/memory/project/mi-negocio/mercado.json', 'jq empty .claude/memory/project/mi-negocio/mercado.json'],
  // Las que ya pasaban (barrido de la ronda 11): que sigan pasando.
  ['arbrain/cerebro/manuales/estratega.md', 'head -3 CLAUDE.md', 'head -3 CLAUDE.md'],
  ['arbrain/cerebro/manuales/retrato.md', 'wc -c .claude/memory/RETRATO.md', 'wc -c .claude/memory/RETRATO.md'],
  ['arbrain/cerebro/manuales/cirujano-del-cerebro.md', 'git status --short', 'git status --short'],
  ['.claude/skills/knowledge-search/SKILL.md', "rg -n -i -m 30 'termino|sinonimo' .claude/knowledge/index.md", "rg -n -i -m 30 'termino|sinonimo' .claude/knowledge/index.md"],
  ['.claude/skills/habit-system/references/planning.md', 'ls .claude/diario/', 'ls .claude/diario/'],
  ['.claude/skills/clase/SKILL.md', 'node .claude/skills/clase/clase.mjs <orden>', 'node .claude/skills/clase/clase.mjs ficha 8'],
  ['arbrain/cerebro/manuales/rutinas.md', 'node .claude/skills/artificial-brain/rutinas.mjs', 'node .claude/skills/artificial-brain/rutinas.mjs'],
  ['.claude/skills/canvas/SKILL.md', 'node .claude/skills/canvas/lienzo.mjs paginas', 'node .claude/skills/canvas/lienzo.mjs paginas'],
]

describe('ronda 11: lo que los documentos mandan leer no pide clic', () => {
  it.each(LECTURAS)('%s: %s', (archivo, texto, cmd) => {
    expect(doc(archivo), `${archivo} ya no dice ${texto}`).toContain(texto)
    const d = bash(cmd)
    expect(d.tipo, `${cmd} → ${JSON.stringify(d)}`).toBe('permitir')
  })

  it('los documentos ya no mandan a leer con comandos que la guardia no entiende', () => {
    for (const [archivo, malo] of [
      ['.claude/skills/google-workspace/SKILL.md', 'gog calendar events'], ['.claude/skills/google-workspace/SKILL.md', '--account "$A"'],
      ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', '"$A"'], ['.claude/skills/google-workspace/references/ordenar-la-bandeja.md', 'gog gmail labels get'],
      ['.claude/skills/habit-system/references/tiempo-y-calendario.md', '$A'], ['.claude/skills/bajar-a-tierra/SKILL.md', '$P'],
      ['.claude/skills/habit-system/references/habitos-y-ritual.md', '$H'], ['arbrain/cerebro/manuales/modo-monje.md', '$H'],
      ['.claude/skills/memory-manager/SKILL.md', 'MEMORY-{'], ['arbrain/cerebro/manuales/retrato.md', "python3 - <<'PY'"],
      ['.claude/skills/habit-system/references/gobierno-del-tiempo.md', 'drip-cli.ts ver'], ['.claude/skills/os-audit/SKILL.md', 'schedule-cli.ts list'],
      ['arbrain/cerebro/manuales/preparar-tu-computadora.md', '(brew --version'], ['arbrain/cerebro/manuales/now-sincronizado.md', 'gog auth list'],
      ['arbrain/cerebro/manuales/google-calendar-gmail.md', 'gog gmail search'], ['.claude/skills/ideal-funnels/references/mercado-json.md', 'python3 -c'],
    ] as const) expect(doc(archivo), `${archivo}: ${malo}`).not.toContain(malo)
  })

  it('escribir, encadenar, redirigir u otros argumentos siguen pidiendo el clic', () => {
    for (const c of [
      'gog calendar create primary --account ana@gmail.com --summary "Bloque" --from 2026-11-05T09:00:00-06:00 --to 2026-11-05T11:00:00-06:00 --json',
      'gog gmail search in:inbox --max 20 --account ana@gmail.com --json',
      'python3 .claude/skills/bajar-a-tierra/scripts/plan.py mes --texto "100 clientes"',
      'python3 .claude/skills/memory-manager/scripts/rotar-indice.py --aplicar',
      `echo '{"action":"catalog"}' | python3 .claude/skills/habit-system/scripts/habit_record.py`,
      `echo '{"prompt":"hola"}' | python3 .claude/hooks/memory-recall.py`,
      "python3 .claude/hooks/intent-context.py --find '-x'",
      `${L} agenda hoy; echo x`, `${L} agenda hoy > a.txt`, `${L} agenda hoy 2>&1 | head`, `${L} agenda ayer`,
      `${L} correo buscar '--max=9999'`, `${L} hilo ../x`, `${L} agenda hoy --cuenta "$A"`, `${L} agenda hoy --cuenta ana@gmail.com extra`,
    ]) expect(bash(c).tipo, c).not.toBe('permitir')
  })

  it('un leer.mjs o un gancho cambiado vuelve a pedir el clic', () => {
    for (const [r, cmd] of [['.claude/skills/google-workspace/leer.mjs', `${L} agenda hoy`], ['.claude/skills/google-workspace/estado.mjs', `${L} agenda hoy`],
      ['.claude/hooks/intent-context.py', 'python3 .claude/hooks/memory-recall.py --selftest'], ['.claude/skills/bajar-a-tierra/scripts/plan.py', 'python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado']] as const) {
      appendFileSync(join(home, r), '\n// cambiado\n')
      expect(bash(cmd).tipo, `${r} cambiado`).not.toBe('permitir')
      git('checkout', '--', r)
      expect(bash(cmd).tipo, r).toBe('permitir')
    }
  })

  it('lo que trae leer.mjs es de afuera; el plan y la memoria no', () => {
    expect(fuenteExterna('Bash', { command: `${L} correo nuevos` }, ctx())).not.toBeNull()
    for (const c of ['python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado', 'python3 .claude/hooks/memory-recall.py --selftest'])
      expect(fuenteExterna('Bash', { command: c }, ctx()), c).toBeNull()
  })
})

describe('leer.mjs: solo lectura y la misma gramática que la guardia', () => {
  const MUESTRAS = [
    ['agenda', 'hoy'], ['agenda', 'manana'], ['agenda', 'semana'], ['agenda', 'ayer'], ['agenda', 'dias', '3'], ['agenda', 'dias', '0'], ['agenda', 'dias', '32'],
    ['agenda', '2026-11-05', '2026-11-06'], ['agenda', '2026-11-05T09:00:00-06:00', '2026-11-05T11:00Z'], ['agenda', '2026-11-05T09:00', 'x'],
    ['conflictos', 'hoy'], ['conflictos', 'manana'], ['libre', '2026-11-05', '2026-11-06'], ['buscar-evento', 'dentista'], ['buscar-evento', 'dentista', 'dias', '90'],
    ['buscar-evento', '-x'], ['calendarios'], ['calendarios', 'x'], ['zona'], ['correo', 'nuevos'], ['correo', 'buscar', 'in:inbox'], ['correo', 'buscar', 'in:inbox', '100'],
    ['correo', 'buscar', 'in:inbox', '101'], ['correo', 'contar', 'in:sent'], ['correo', 'borrar', 'x'], ['mensajes', 'label:X', 'todos'], ['mensajes', 'label:X', '500'],
    ['mensajes', 'label:X', '501'], ['hilo', '18c2a'], ['hilo', '-x'], ['hilo', '../x'], ['cabeceras', 'abc'], ['contactos', 'Laura Pérez'], ['contactos', 'a\nb'],
    ['etiquetas'], ['etiqueta', 'INBOX'], ['filtros'], ['borradores'], ['enviar'], [],
    ['agenda', 'hoy', '--cuenta', 'ana@gmail.com'], ['agenda', 'hoy', '--cuenta', '-x@y'], ['--cuenta', 'ana@gmail.com', 'agenda', 'hoy'], ['agenda', 'hoy', '--cuenta'],
  ]
  it('la guardia acepta exactamente lo que el script sabe leer', () => {
    for (const m of MUESTRAS) {
      const s = separarCuenta(m)
      const script = !!(s && ordenGog(s.resto))
      expect(argsLeerGoogle(m), m.join(' ')).toBe(script)
    }
  })
  it('toda llamada a gog va con --readonly y --wrap-untrusted, con la cuenta resuelta', () => {
    const gog = join(raiz, 'gog'); copyFileSync(join(REPO, '.claude/skills/google-workspace/leer.mjs'), gog)
    const lista = (cuentas: unknown) => () => ({ status: 0, stdout: JSON.stringify({ accounts: cuentas }) })
    const una = preparar(['agenda', 'hoy'], { rutas: [gog], correr: lista([{ email: 'ana@gmail.com', client: 'default' }]) })
    expect(una.args.slice(0, SOLO_LEER.length)).toEqual(SOLO_LEER)
    expect(SOLO_LEER).toEqual(expect.arrayContaining(['--readonly', '--wrap-untrusted']))
    expect(una.args.slice(SOLO_LEER.length)).toEqual(['--account', 'ana@gmail.com', 'calendar', 'events', '--all', '--today'])
    const dos = lista([{ email: 'ana@gmail.com' }, { email: 'ana@ejemplo.com', client: 'trabajo' }])
    expect(preparar(['correo', 'nuevos'], { rutas: [gog], correr: dos })).toMatchObject({ error: 'ELIGE_CUENTA' })
    expect(preparar(['correo', 'nuevos', '--cuenta', 'ANA@ejemplo.com'], { rutas: [gog], correr: dos }).args).toEqual(expect.arrayContaining(['--account', 'ana@ejemplo.com', '--client', 'trabajo']))
    expect(preparar(['correo', 'nuevos', '--cuenta', 'otra@ejemplo.org'], { rutas: [gog], correr: dos })).toMatchObject({ error: 'CUENTA_DESCONOCIDA' })
    expect(preparar(['agenda', 'hoy'], { rutas: [join(raiz, 'no-existe')], correr: dos })).toMatchObject({ error: 'SIN_GOG' })
    expect(preparar(['enviar'], { rutas: [gog], correr: dos })).toMatchObject({ error: 'USO' })
  })
})
