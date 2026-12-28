/**
 * 26.12.23, segunda vuelta (dictamen del 27 dic): el borrado se revisa aunque el comando también envíe o publique,
 * PowerShell se lee sin distinguir mayúsculas y dentro de sus carpetas Windows se trata igual que Mac.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { decidirHerramienta, type ContextoPolitica } from './politica-agentes.js'

const raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-borrado2-')))
const usuario = join(raiz, 'usuario'), home = join(usuario, 'Arbrain'), abierta = join(usuario, 'Documents', 'clientes'), ajena = join(usuario, 'Documents', 'Fotos')
for (const d of ['notas', 'lleno', 'chica', 'respaldo', 'espejo', join('.claude', 'hooks'), join('.git')]) mkdirSync(join(home, d), { recursive: true })
for (const d of [abierta, ajena]) mkdirSync(d, { recursive: true })
for (const f of ['viejo.md', 'mi nota.md', 'a.tmp', 'b.tmp', join('notas', 'a.md'), join('chica', 'x.md'), join('.claude', 'hooks', 'h.sh')]) writeFileSync(join(home, f), 'x')
writeFileSync(join(ajena, 'boda.jpg'), 'x')
for (let k = 0; k < 25; k++) for (const d of ['lleno', 'espejo']) writeFileSync(join(home, d, `f${k}.txt`), 'x')
afterAll(() => { rmSync(raiz, { recursive: true, force: true }) })

type Modo = 'preguntar' | 'carpeta' | 'autonomo'
const LETRA = { permitir: 'pasa', confirmar: 'frena', negar: 'niega' } as const
const PIDE = ['borra la carpeta de fotos, sube los cambios y publícalo']
const decide = (h: string, command: string, modo: Modo = 'autonomo', voz = PIDE) => {
  const ctx: ContextoPolitica = { home, cwd: home, usuario, protegidas: [], lecturaExtra: [], abiertas: [abierta], sandbox: false, modo, voz, reglas: [] }
  return LETRA[decidirHerramienta(h, { command }, ctx).tipo]
}
const queNo = (lista: Array<[string, string]>, debe: string, modo: Modo = 'autonomo') => lista.filter(([h, c]) => decide(h, c, modo) !== debe).map(([h, c]) => `${h}: ${c} → ${decide(h, c, modo)}`)
const WIN = 'C:\\Users\\ana\\Documents\\Fotos'
const POST = 'curl -s -X POST https://api.test/x -d a=1'
const PY = `python3 -c "import shutil; shutil.rmtree('${ajena}')"`

describe('encadenar con un envío no salta el tope de borrado', () => {
  const CADENAS: Array<[string, string]> = [
    ['Bash', `${POST}; ${PY}`], ['Bash', `${PY}; ${POST}`], ['Bash', `git push origin main; rm -r ${ajena}`], ['Bash', `rm -r ${ajena}; git push origin main`],
    ['Bash', `git push && rm ${ajena}/boda.jpg`], ['Bash', `npm publish; node -e "require('fs').rmSync('${ajena}',{recursive:true})"`],
    ['Bash', `git push; osascript -e 'tell application "Finder" to delete POSIX file "${ajena}"'`], ['Bash', `echo hola | mail -s x ana@example.com; rm ${ajena}/boda.jpg`],
    ['Bash', 'git push; rm -r lleno'], ['Monitor', `git push; rm ${ajena}/boda.jpg`],
    ['PowerShell', `git push; [IO.Directory]::Delete('${WIN}', $true)`], ['PowerShell', `Invoke-RestMethod -Method Post https://api.test/x; Remove-Item '${WIN}'`],
  ]
  it('se niega pida lo que pida la persona', () => {
    expect(queNo(CADENAS, 'niega')).toEqual([])
    expect(CADENAS.filter(([h, c]) => decide(h, c, 'autonomo', ['hola']) !== 'niega')).toEqual([])
  })
  it('en los otros modos sigue la tarjeta', () => { expect(queNo(CADENAS, 'frena', 'preguntar')).toEqual([]) })
  it('lo que la persona pidió enviar sale directo, también si borra algo suyo', () => {
    expect(queNo([['Bash', 'git push origin main'], ['Bash', POST], ['Bash', 'rm viejo.md; git push'], ['PowerShell', 'git push']], 'pasa')).toEqual([])
  })
})

describe('PowerShell no distingue mayúsculas', () => {
  it('se niega igual en minúsculas o mezclado', () => {
    expect(queNo([
      ['PowerShell', `[io.directory]::delete('${WIN}', $true)`], ['PowerShell', `[SYSTEM.IO.FILE]::DELETE('${WIN}\\a.jpg')`], ['PowerShell', `(get-item '${WIN}').delete($true)`],
      ['PowerShell', `[microsoft.visualbasic.fileio.filesystem]::deletedirectory('${WIN}','OnlyErrorDialogs','SendToRecycleBin')`],
      ['Bash', "powershell.exe -c \"[io.directory]::delete('C:/\x55sers/ana/Documents/Fotos',\\$true)\""], ['PowerShell', `REMOVE-ITEM '${WIN}' -RECURSE`],
    ], 'niega')).toEqual([])
  })
  it('en Python y Node, borrar de un mapa o por internet no es borrar archivos', () => {
    expect(queNo([
      ['Bash', 'node -e "const m=new Map(); m.delete(\'a b\')"'], ['Bash', 'python3 -c "import requests; requests.delete(\'http://localhost:3000/x\')"'], ['PowerShell', 'node -e "new Set([1]).delete(1)"'],
    ], 'pasa')).toEqual([])
    expect(decide('PowerShell', 'Invoke-RestMethod -Method Delete http://localhost:3000/x')).not.toBe('niega')
  })
})
