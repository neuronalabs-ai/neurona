/**
 * 26.12.18 (ronda de lecciones 2): el retrato ya aprobado dejaba ver `arbrain/cerebro/manuales/retrato.md` en Taller ›
 * Memoria, y también la personalidad y «Mi camino» (este, además, con su marca `<!-- arbrain:camino pendiente -->`).
 * La semilla ya no escribe rutas; al actualizar, `sembrar.py` quita solo esas rutas de lo que ya existía, y la vista de
 * Memoria no pinta las marcas internas.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { textoDeMemoria } from '../../src/lib/cabina/texto-memoria'

const ARBRAIN = join(import.meta.dirname, '..', '..')
const SEMILLA = join(ARBRAIN, 'cerebro', 'semilla')
const sha = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex')

/** Una casa con su memoria y una copia del sembrador de esta versión. */
function casa(memoria: Record<string, string>) {
  const raiz = mkdtempSync(join(tmpdir(), 'rutas18-'))
  mkdirSync(join(raiz, 'arbrain', 'cerebro'), { recursive: true })
  cpSync(join(ARBRAIN, 'cerebro', 'sembrar.py'), join(raiz, 'arbrain', 'cerebro', 'sembrar.py'))
  cpSync(SEMILLA, join(raiz, 'arbrain', 'cerebro', 'semilla'), { recursive: true })
  for (const [r, t] of Object.entries(memoria)) { mkdirSync(join(raiz, '.claude/memory', r, '..'), { recursive: true }); writeFileSync(join(raiz, '.claude/memory', r), t) }
  const sembrar = (...a: string[]) => spawnSync('python3', [join(raiz, 'arbrain', 'cerebro', 'sembrar.py'), ...a], { cwd: raiz, encoding: 'utf8' })
  const leer = (r: string) => readFileSync(join(raiz, '.claude/memory', r), 'utf8')
  return { raiz, sembrar, leer, fin: () => rmSync(raiz, { recursive: true, force: true }) }
}

const SUYO = `## Cómo usar este retrato
- «Corto y en listas. Que me des una recomendación, no mil opciones.»
- La tuteo. (Confirmado por Ana, 5 dic 2026.)

## Quién es
- Ana. «Tengo una cafetería en Querétaro.» > 6 empleados.
`
const APROBADO = `# Retrato del dueño

> Para Nuri: este retrato existe para que respondas y decidas como el dueño lo haría aunque su mensaje no nombre el
> tema. Describe, no ordena. Lo que va entre «» es textual suyo; lo que es lectura mía va marcado «(Nuri)».
> Cómo armarlo y revisarlo con ella: \`arbrain/cerebro/manuales/retrato.md\`.
> Revisado con Ana, parte por parte, el 5 dic 2026.

${SUYO}`
const PERSONALIDAD_16 = `# Tu estratega: la personalidad de Nuri

> Se carga en cada conversación, antes que todo lo demás: es lo primero que define a Nuri. Es tuyo. El mentor de
> fábrica es Alex Hormozi; si prefieres otro, cambia el nombre y sus ideas en la sección «Personalidad base» y deja
> intacta «Cómo piensas y trabajas». Paso a paso: \`arbrain/cerebro/manuales/estratega.md\`.

## Personalidad base (mentor: Ana prefiere a Peter Drucker)
`
const CAMINO_16 = `<!-- arbrain:camino pendiente -->
# Mi camino

_Pendiente._ Aquí va dónde vas con tu meta.

Para Nuri: sin camino no adivines el día ni las casillas. Si el dueño pregunta «¿qué sigo?» o «¿en qué voy?», usa el
mapa de \`.claude/skills/bajar-a-tierra/references/mi-camino.md\` y pregúntale en qué va.
`

test('la semilla de esta versión no escribe rutas en la memoria', () => {
  const md = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? md(join(d, e.name)) : e.name.endsWith('.md') ? [join(d, e.name)] : [])
  for (const f of ['RETRATO.md', 'PERSONALIDAD.md', 'project/mi-camino.md']) {
    assert.doesNotMatch(readFileSync(join(SEMILLA, '.claude/memory', f), 'utf8'), /arbrain\/cerebro\/manuales|\.claude\/skills\//, f)
  }
  assert.ok(md(join(SEMILLA, '.claude/memory')).length > 3)
})

test('al actualizar: retrato aprobado, personalidad y camino pierden solo la ruta (la nota «Revisado con…» se queda)', () => {
  const c = casa({ 'RETRATO.md': APROBADO, 'PERSONALIDAD.md': PERSONALIDAD_16, 'project/mi-camino.md': CAMINO_16, 'user/otro.md': 'ver `arbrain/cerebro/manuales/retrato.md`\n' })
  try {
    const r = c.sembrar()
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /Quité la ruta interna/)
    // Lo que actualizar.mjs lee de esta salida para no contar las rutas cambiadas como «archivos nuevos».
    assert.match(r.stdout, /^Quité la ruta interna de la guía en: .+$/m)
    assert.match(r.stdout, /^Sembré \d+ archivo/m)
    const act = readFileSync(join(ARBRAIN, 'scripts/actualizar.mjs'), 'utf8')
    assert.ok(act.includes('/^Quité la ruta interna de la guía en: (.+)$/m') && act.includes('/^Sembré (\\d+) archivo/m'))
    assert.equal(c.leer('RETRATO.md'), APROBADO.replace('`arbrain/cerebro/manuales/retrato.md`', 'el manual del retrato'))
    assert.match(c.leer('RETRATO.md'), /Revisado con Ana, parte por parte/)
    assert.equal(c.leer('PERSONALIDAD.md'), PERSONALIDAD_16.replace('Paso a paso: `arbrain/cerebro/manuales/estratega.md`.', 'Paso a paso: el manual del estratega.'))
    assert.doesNotMatch(c.leer('project/mi-camino.md'), /\.claude\/skills/)
    assert.match(c.leer('project/mi-camino.md'), /usa el\nmapa del camino y pregúntale/)
    // Lo que no es de la semilla no se toca.
    assert.equal(c.leer('user/otro.md'), 'ver `arbrain/cerebro/manuales/retrato.md`\n')
    // Una segunda vuelta no cambia nada.
    const antes = c.leer('RETRATO.md')
    assert.doesNotMatch(c.sembrar().stdout, /Quité/)
    assert.equal(c.leer('RETRATO.md'), antes)
  } finally { c.fin() }
})

test('si el dueño reescribió la guía sin la ruta, o ya trae camino propio, no se toca', () => {
  const propio = `# Retrato\n\n> Para Nuri: háblame corto.\n\n${SUYO}`
  const camino = CAMINO_16.replace('<!-- arbrain:camino pendiente -->', `<!-- arbrain:camino sha256=${'a'.repeat(64)} -->`)
  const c = casa({ 'RETRATO.md': propio, 'project/mi-camino.md': camino })
  try {
    c.sembrar()
    assert.equal(c.leer('RETRATO.md'), propio)
    assert.equal(c.leer('project/mi-camino.md'), camino)
  } finally { c.fin() }
})

test('el retrato por llenar o en borrador conserva la guía; el borrador intacto sigue siendo de Neurona', () => {
  const cuerpo = '# Retrato de Ana · capa 0 (borrador)\n\n> Para Nuri: revísalo (`arbrain/cerebro/manuales/retrato.md`): confirma.\n'
  const c = casa({ 'RETRATO.md': `<!-- arbrain:retrato borrador sha256=${sha(cuerpo)} -->\n${cuerpo}` })
  try {
    c.sembrar()
    const t = c.leer('RETRATO.md')
    const nuevo = cuerpo.replace('`arbrain/cerebro/manuales/retrato.md`', 'el manual del retrato')
    assert.equal(t, `<!-- arbrain:retrato borrador sha256=${sha(nuevo)} -->\n${nuevo}`)
  } finally { c.fin() }
  const pendiente = readFileSync(join(SEMILLA, '.claude/memory/RETRATO.md'), 'utf8')
  const vieja = pendiente.replace('el manual del retrato.', '`arbrain/cerebro/manuales/retrato.md`.')
  const d = casa({ 'RETRATO.md': vieja })
  try { d.sembrar(); assert.equal(d.leer('RETRATO.md'), pendiente) } finally { d.fin() }
})

test('Taller › Memoria no pinta las marcas internas ni la cabecera', () => {
  assert.equal(textoDeMemoria('<!-- arbrain:camino pendiente -->\r\n# Mi camino\r\n\r\nHola <!-- no --> x\n'), '# Mi camino\n\nHola <!-- no --> x\n')
  assert.equal(textoDeMemoria('---\nname: x\n---\n# A\n'), '# A\n')
})
