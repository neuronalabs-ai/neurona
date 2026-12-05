/**
 * 26.12.18 (familia C de la ronda 11): las tres lecturas que todavía pedían tarjeta. La auditoría de su sistema
 * (`os_audit.py`), los ayudantes de negocio en sus órdenes de leer (números, finanzas, radiografía, mapa, contacto en
 * frío) y su Todoist (antes un `curl` con el token en una variable; ahora `todoist.mjs`, que lo busca solo).
 *
 * Toma los comandos tal como los escriben los documentos y los pasa por la guardia de la edición cliente, con los
 * scripts reales firmados en un cerebro de prueba: ninguno pide clic. Escribir sigue pidiéndolo.
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { argsTodoist, decidirHerramienta, fuenteExterna, type ContextoPolitica } from './politica-agentes.js'
// @ts-expect-error: módulo .mjs de la skill, sin tipos.
import { pedido, token } from '../../../../.claude/skills/habit-system/todoist.mjs'

const REPO = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..'))
const doc = (r: string) => readFileSync(join(REPO, r), 'utf8')
const S = '.claude/skills'
const FIRMADOS = [
  `${S}/os-audit/scripts/os_audit.py`, '.claude/hooks/memory-recall.py', '.claude/hooks/intent-context.py', '.claude/hooks/codex-context.py',
  `${S}/business-intelligence/scripts/numeros.py`, `${S}/finance-os/scripts/finanzas.py`, `${S}/radiografia/scripts/radiografia.py`,
  `${S}/mapa-vivo/scripts/mapa.py`, `${S}/canvas/scripts/lienzo_vivo.py`, `${S}/contacto-en-frio/scripts/frio.py`, `${S}/habit-system/todoist.mjs`,
]

let raiz = '', usuario = '', home = '', datos = ''
const previo = process.env.ARBRAIN_EDICION
const git = (...a: string[]) => { const s = spawnSync('git', ['-C', home, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }); if (s.status) throw new Error(s.stderr); return s.stdout }

beforeAll(() => {
  process.env.ARBRAIN_EDICION = 'cliente'
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-lecturas18-')))
  usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
  mkdirSync(datos, { recursive: true })
  for (const r of FIRMADOS) { mkdirSync(dirname(join(home, r)), { recursive: true }); copyFileSync(join(REPO, r), join(home, r)) }
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'v'); git('switch', '-q', '-c', 'mi-arbrain')
})
afterAll(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo; rmSync(raiz, { recursive: true, force: true }) })

const ctx = (): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo: 'preguntar', reglas: [] })
const bash = (cmd: string) => decidirHerramienta('Bash', { command: cmd }, ctx())
const A = `python3 ${S}/os-audit/scripts/os_audit.py`
const N = `python3 ${S}/business-intelligence/scripts/numeros.py`
const F = `python3 ${S}/finance-os/scripts/finanzas.py`
const FR = `python3 ${S}/contacto-en-frio/scripts/frio.py`
const T = `node ${S}/habit-system/todoist.mjs`

/** [documento, texto que el documento trae, comando con valores reales]. */
const LECTURAS: Array<[string, string, string]> = [
  [`${S}/os-audit/SKILL.md`, `${A}            # markdown a stdout`, A],
  [`${S}/os-audit/SKILL.md`, `${A} --json`, `${A} --json`],
  [`${S}/os-audit/SKILL.md`, `${A} --check organos`, `${A} --check organos`],
  [`${S}/business-intelligence/SKILL.md`, `${N} columnas store/numeros/pagos.csv`, `${N} columnas store/numeros/pagos.csv`],
  [`${S}/business-intelligence/SKILL.md`, 'scripts/numeros.py comparar', `${N} comparar store/numeros/pagos.csv --fecha created --monto amount --moneda currency --dias 30`],
  [`${S}/business-intelligence/SKILL.md`, 'numeros.py', `${N} resumen store/numeros/pagos.csv --fecha=created --monto amount --centavos --por mes --zona America/Mexico_City`],
  [`${S}/finance-os/SKILL.md`, `${F} bascula `, `${F} bascula`],
  [`${S}/finance-os/SKILL.md`, `${F} resumen `, `${F} resumen`],
  [`${S}/finance-os/SKILL.md`, 'finanzas.py', `${F} bascula --desde 2026-10-01 --hasta 2026-11-01`],
  [`${S}/radiografia/SKILL.md`, `python3 ${S}/radiografia/scripts/radiografia.py revisar <slug>`, `python3 ${S}/radiografia/scripts/radiografia.py revisar ferreteria-la-tuerca`],
  [`${S}/mapa-vivo/SKILL.md`, `python3 ${S}/mapa-vivo/scripts/mapa.py revisar <slug>`, `python3 ${S}/mapa-vivo/scripts/mapa.py revisar floreria-marta`],
  [`${S}/contacto-en-frio/SKILL.md`, `${FR} existe --correo hola@ejemplo.com`, `${FR} existe --correo hola@ejemplo.com`],
  [`${S}/contacto-en-frio/SKILL.md`, `${FR} numeros`, `${FR} numeros`],
  [`${S}/contacto-en-frio/SKILL.md`, `${FR} revisar borradores/correo-1.txt --primer-correo`, `${FR} revisar borradores/correo-1.txt --primer-correo`],
  [`${S}/habit-system/references/automatizaciones-y-todoist.md`, `${T} estado`, `${T} estado`],
  [`${S}/habit-system/references/automatizaciones-y-todoist.md`, `${T} proyectos`, `${T} proyectos`],
  [`${S}/habit-system/references/automatizaciones-y-todoist.md`, `${T} tareas [PROJECT_ID]`, `${T} tareas 6Jf8VQXxpwv56VQ7`],
  [`${S}/habit-system/references/automatizaciones-y-todoist.md`, `${T} tarea TASK_ID`, `${T} tarea 6X7rM8997g3RQmvh`],
  ['arbrain/cerebro/manuales/todoist.md', `${T} estado`, `${T} estado`],
]

describe('26.12.18: auditoría, ayudantes de negocio y Todoist leen sin clic', () => {
  it.each(LECTURAS)('%s: %s', (archivo, texto, cmd) => {
    expect(doc(archivo), `${archivo} ya no dice ${texto}`).toContain(texto)
    const d = bash(cmd)
    expect(d.tipo, `${cmd} → ${JSON.stringify(d)}`).toBe('permitir')
  })

  it('escribir, encadenar o salir de su carpeta siguen pidiendo el clic', () => {
    for (const c of [
      `${A} --write`, `${A} --cron`, `${A} --check nada`, `${A} --json; echo x`, `${A} > a.md`,
      `${N} columnas /etc/x.csv`, `${N} columnas ../x.csv`, `${N} columnas -x.csv`, `${N} resumen a.csv --fecha --monto`, `${N} resumen a.csv --carpeta /tmp`,
      `${F} iniciar --moneda-base MXN`, `${F} movimiento --json x`, `${F} resumen --carpeta /tmp`, `${F} bascula --desde ayer`,
      `python3 ${S}/radiografia/scripts/radiografia.py armar ferreteria`, `python3 ${S}/radiografia/scripts/radiografia.py revisar --carpeta /tmp`,
      `python3 ${S}/mapa-vivo/scripts/mapa.py lienzo floreria`, `python3 ${S}/mapa-vivo/scripts/mapa.py revisar x --carpeta /tmp`,
      `${FR} agregar --correo a@b.c`, `${FR} marcar --correo a@b.c --estado enviado`, `${FR} --dir /tmp numeros`, `${FR} revisar /etc/passwd.txt`,
      `${FR} existe --correo -x`, `${FR} existe`,
      `${T} crear x`, `${T} tarea ../x`, `${T} tareas a b`, `${T} estado; echo x`,
      `curl -s "https://api.todoist.com/api/v1/tasks" -H "Authorization: Bearer $TODOIST_API_TOKEN"`,
    ]) expect(bash(c).tipo, c).not.toBe('permitir')
  })

  it('un script cambiado (o su dependencia) vuelve a pedir el clic', () => {
    for (const [r, cmd] of [[`${S}/os-audit/scripts/os_audit.py`, A], ['.claude/hooks/codex-context.py', A],
      [`${S}/canvas/scripts/lienzo_vivo.py`, `python3 ${S}/mapa-vivo/scripts/mapa.py revisar floreria`], [`${S}/habit-system/todoist.mjs`, `${T} estado`]] as const) {
      appendFileSync(join(home, r), '\n# cambiado\n')
      expect(bash(cmd).tipo, `${r} cambiado`).not.toBe('permitir')
      git('checkout', '--', r)
      expect(bash(cmd).tipo, r).toBe('permitir')
    }
  })

  it('lo que trae Todoist es de afuera; los ayudantes de negocio no', () => {
    expect(fuenteExterna('Bash', { command: `${T} tareas` }, ctx())).not.toBeNull()
    for (const c of [`${F} resumen`, `${FR} numeros`]) expect(fuenteExterna('Bash', { command: c }, ctx()), c).toBeNull()
  })

  it('ya no mandan a leer Todoist con curl', () => {
    const ref = doc(`${S}/habit-system/references/automatizaciones-y-todoist.md`)
    expect(ref).not.toMatch(/curl -s "\$TD\/(projects|tasks)" -H/)
  })
})

describe('todoist.mjs: misma gramática que la guardia, solo GET y el token nunca a la vista', () => {
  it('la guardia acepta exactamente lo que el ayudante sabe pedir', () => {
    for (const m of [['estado'], ['estado', 'x'], ['proyectos'], ['tareas'], ['tareas', 'abc_1'], ['tareas', 'a', 'b'], ['tareas', '../x'],
      ['tarea', 'abc'], ['tarea'], ['tarea', 'a?b'], ['crear', 'x'], []])
      expect(argsTodoist(m), m.join(' ')).toBe(!pedido(m[0], m.slice(1)).error)
  })
  it('solo pide rutas fijas de lectura', () => {
    expect(pedido('tareas', ['p1'])).toEqual({ ruta: '/tasks?project_id=p1', paginas: true })
    expect(pedido('tarea', ['t1'])).toEqual({ ruta: '/tasks/t1', paginas: false })
  })
  it('busca el token donde lo deja el manual', () => {
    expect(token({ TODOIST_API_TOKEN: ' abc ' }, 'darwin', () => { throw new Error('no debía') })).toBe('abc')
    expect(token({}, 'darwin', () => ({ status: 0, stdout: 'xyz\n' }))).toBe('xyz')
    expect(token({}, 'linux', () => ({ status: 1, stdout: '' }))).toBeNull()
  })
})
