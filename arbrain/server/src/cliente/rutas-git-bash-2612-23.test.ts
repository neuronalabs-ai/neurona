/**
 * 26.12.23, tercera vuelta: en Windows, `rm -r "/c/…/Arbrain/x"` se negaba dentro de su propia carpeta porque `/c/…` se leía
 * como `C:\c\…`. Aquí la política se carga como en Windows (rutas de `path.win32`), sin tocar un disco de Windows.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ContextoPolitica } from './politica-agentes.js'

vi.mock('node:path', async original => { const p = await original<typeof import('node:path')>(); return { ...p.win32, default: p.win32 } })
const real = process.platform
let P: typeof import('./politica-agentes.js')
beforeAll(async () => { Object.defineProperty(process, 'platform', { value: 'win32', configurable: true }); P = await import('./politica-agentes.js') })
afterAll(() => { Object.defineProperty(process, 'platform', { value: real, configurable: true }) })

const usuario = 'C:\\Users\\ana', home = `${usuario}\\Arbrain`, CASA = '/c/\x55sers/ana'
const ctx: ContextoPolitica = { home, cwd: home, usuario, protegidas: [], lecturaExtra: [], abiertas: ['D:\\Obra'], sandbox: false, modo: 'autonomo', voz: ['borra eso'], reglas: [] }
const decide = (h: string, command: string) => ({ permitir: 'pasa', confirmar: 'frena', negar: 'niega' })[P.decidirHerramienta(h, { command }, ctx).tipo]

describe('rutas de Git Bash en Windows', () => {
  it('la unidad es la primera carpeta', () => {
    const e = (r: string) => P.expandirRuta(r, ctx)
    expect(e(`${CASA}/Arbrain/tres`)).toBe(`${home}\\tres`)
    expect([e('/D/Obra/a.txt'), e('/c'), e('/c/'), e('/x//y')]).toEqual(['D:\\Obra\\a.txt', 'C:\\', 'C:\\', 'X:\\y'])
    expect([e('/tmp/a'), e('/cosa/a'), e('viejo.md')]).toEqual([expect.stringMatching(/\\tmp\\a$/), expect.stringMatching(/\\cosa\\a$/), `${home}\\viejo.md`])
  })
  it('dentro borra; fuera, la carpeta entera o lo protegido se niegan', () => {
    for (const c of [`rm -r "${CASA}/Arbrain/tres"`, `rm ${CASA}/Arbrain/a.txt`, `cd ${CASA}/Arbrain && rm -r tres`, 'rm -r /d/Obra/vieja', `rm -r "${CASA.toUpperCase()}/ARBRAIN/tres"`]) expect(decide('Bash', c), c).toBe('pasa')
    for (const c of [`rm -r "${CASA}/Documents/Fotos"`, `rm -r ${CASA}/Arbrain`, `rm -r ${CASA}/Arbrain/../Documents`, `rm -r ${CASA}/Arbrain/.claude/hooks`, 'rm -r /d/Obra', 'rm -r /d/Otra', 'rm -r /e/Obra/vieja', 'rm -r /c']) expect(decide('Bash', c), c).toBe('niega')
  })
  it('PowerShell, Python y Node no entienden `/c/…`: ahí no cuenta como dentro', () => {
    for (const [h, c] of [['PowerShell', `Remove-Item ${CASA}/Arbrain/a.txt`], ['Bash', `python -c "import os; os.remove('${CASA}/Arbrain/a.txt')"`], ['Bash', `node -e "require('fs').unlinkSync('${CASA}/Arbrain/a.txt')"`]]) expect(decide(h, c), c).toBe('niega')
  })
  it('leer sus llaves o la sesión de Claude por esa ruta tampoco pasa', () => {
    for (const r of ['.ssh/id_rsa', '.claude/projects/x.jsonl']) expect(P.decidirHerramienta('Read', { file_path: `${CASA}/${r}` }, ctx).tipo, r).toBe('negar')
  })
})
