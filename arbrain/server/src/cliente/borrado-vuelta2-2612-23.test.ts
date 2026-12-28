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

describe('dentro de sus carpetas, Windows igual que `rm -r` en Mac', () => {
  const forzar = (r: string): Array<[string, string]> => [['PowerShell', `Remove-Item -Recurse -Force ${r}`], ['PowerShell', `ri ${r} -r -fo`], ['Bash', `cmd /c "rd /s /q ${r}"`], ['Bash', `powershell.exe -Command "Remove-Item -Recurse -Force ${r}"`]]
  const comoMac = (r: string, modo: Modo) => { expect(queNo(forzar(r), decide('Bash', `rm -r ${r}`, modo), modo)).toEqual([]) }
  it.each(['preguntar', 'carpeta', 'autonomo'] as const)('%s: una carpeta chica, una grande y sus ajustes', modo => { comoMac('chica', modo); comoMac('lleno', modo) })
  it('lo de siempre: chica pasa y grande se niega en Autónomo', () => {
    expect(queNo(forzar('chica'), 'pasa')).toEqual([]); expect(queNo(forzar('chica'), 'frena', 'preguntar')).toEqual([]); expect(queNo(forzar('lleno'), 'niega')).toEqual([])
  })
  it('fuera, la carpeta entera o lo que no se ve se sigue negando en los tres modos', () => {
    for (const modo of ['preguntar', 'carpeta', 'autonomo'] as const) for (const r of ['C:/\x55sers/ana/Documents/Fotos', '../Documents/Fotos', '.', '$x', '.claude', '.claude/hooks', '.git']) expect(queNo(forzar(r), 'niega', modo), `${modo} ${r}`).toEqual([])
    expect(queNo([['PowerShell', `Remove-Item -Recurse -Force chica; Remove-Item -Recurse -Force '${WIN}'`], ['PowerShell', 'cd ..; Remove-Item -Recurse -Force Documents'], ['Bash', 'cmd /c "del /s /q *.txt"']], 'niega', 'preguntar')).toEqual([])
  })
  it('sus ganchos y ajustes no se borran por otra vía', () => {
    expect(queNo([['PowerShell', 'Remove-Item -Recurse .claude/hooks'], ['Bash', 'rm -r .claude/hooks'], ['Bash', 'python3 -c "import shutil; shutil.rmtree(\'.claude/hooks\')"']], 'niega')).toEqual([])
  })
})

describe('tareas normales que se pueden leer', () => {
  const VUELVEN: Array<[string, string]> = [
    ['Bash', 'f=viejo.md; rm "$f"'], ['Bash', 'f=viejo.md\nrm -f ${f}'], ['Bash', 'f="mi nota.md"; rm "$f"'], ['Bash', `d=${abierta} && ls "$d"; rm viejo.md`],
    ['Bash', 'rsync -a --delete notas/ respaldo/'], ['Bash', 'rsync -av --delete lleno/ espejo/'],
    ['Bash', 'python3 -c "import os\nfor f in [\'a.tmp\',\'b.tmp\']:\n    os.remove(f)"'], ['Bash', 'python3 -c "import os, glob\nfor f in glob.glob(\'*.tmp\'): os.remove(f)"'],
    ['Bash', "python3 - <<'EOF'\nimport csv, os\nsalida='viejo.md'\nif os.path.exists(salida): os.remove(salida)\nopen(salida,'w').write('a,b')\nEOF"],
    ['Bash', 'node -e "const fs=require(\'fs\'); const f=\'viejo.md\'; if (fs.existsSync(f)) fs.unlinkSync(f)"'],
    ['PowerShell', "$f = 'viejo.md'; Remove-Item $f"], ['PowerShell', '$F = "viejo.md"\nif (Test-Path $f) { remove-item "$f" }'], ['PowerShell', 'Get-ChildItem *.tmp | Remove-Item'], ['PowerShell', 'Remove-Item "$PWD\\viejo.md"'], ['PowerShell', 'rmdir chica -r'],
  ]
  it('corren en Autónomo; en los otros modos sigue la tarjeta', () => { expect(queNo(VUELVEN, 'pasa')).toEqual([]); expect(queNo(VUELVEN, 'frena', 'preguntar')).toEqual([]) })

  it('la misma forma apuntando fuera, o que cambia por el camino, se niega', () => {
    const A = ajena, B = `${ajena}/boda.jpg`
    expect(queNo([
      ['Bash', `f=${B}; rm "$f"`], ['Bash', `f=viejo.md; f=${B}; rm "$f"`], ['Bash', 'f=viejo.md; read f; rm "$f"'], ['Bash', `f=viejo.md; for f in ${A}/*; do rm "$f"; done`], ['Bash', `f="viejo.md ${B}"; rm $f`], ['Bash', `f="x ${B}"; echo "$f"; rm $f`],
      ['Bash', 'f=viejo.md; f+=/../../x; rm "$f"'], ['Bash', `f=viejo.md rm "$f"`], ['Bash', `f=viejo.md; eval "f=${B}"; rm "$f"`], ['Bash', 'f=viejo.md; . ./x.sh; rm "$f"'], ['Bash', `f=viejo.md; printf -v f %s ${B}; rm "$f"`], ['Bash', 'if x; then f=viejo.md; fi; rm "$f"'],
      ['Bash', `f=viejo.md; bash -c 'rm "$f"'`], ['Bash', `c=rm; $c -r ${A}`], ['Bash', `HOME=${usuario}/Documents; rm "$HOME/Arbrain/x"`], ['Bash', 'f=.; rm -r "$f"'],
      ['Bash', `powershell -c "$f='viejo.md'; ri $f"`], ['Bash', 'bash -c "f=viejo.md; rm \\"$f\\""'], ['Bash', 'bash <<EOF\nf=viejo.md\nrm "$f"\nEOF'], ['Bash', 'echo "f=viejo.md; rm $f" | sh'],
      ['Bash', `rsync -a --delete notas/ ${A}/`], ['Bash', `rsync -a --delete notas/ ${A}/ --exclude respaldo`], ['Bash', `rsync -a --delete notas/ ${A}/ -e respaldo`], ['Bash', 'rsync -a --delete notas/ .'], ['Bash', 'rsync -a --delete notas/ espejo/'], ['Bash', 'rsync -a --delete $x/ respaldo/'], ['Bash', `rsync -a --remove-source-files ${A}/ respaldo/`], ['Bash', 'rsync -a --delete notas/ .claude/hooks/'], ['Bash', 'rsync -a --delete-excluded --exclude=f1* lleno/ espejo/'],
      ['Bash', `python3 -c "import os\nfor f in ['a.tmp','${B}']:\n    os.remove(f)"`], ['Bash', `python3 -c "import os, glob\nfor f in glob.glob('${A}/*'): os.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\nf='${B}'\nos.remove(f)"`],
      ['Bash', `python3 -c "import os\nf='viejo.md'\nf, g = '${B}', 1\nos.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\ng, f = 1, '${B}'\nos.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\nf += '/../../x'\nos.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\ndef b(f):\n  os.remove(f)\nb('${B}')"`],
      ['Bash', `python3 -c "import os\nf='viejo.md'\nfor f in os.listdir('${A}'): os.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\nexec(x)\nos.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\nwith open('l') as f:\n  os.remove(f)"`], ['Bash', `python3 -c "import os\nf='viejo.md'\nos.chdir('${A}')\nos.remove(f)"`],
      ['Bash', `node -e "const fs=require('fs'); const f='viejo.md'; ['${B}'].forEach(f => fs.unlinkSync(f))"`], ['Bash', `node -e "const fs=require('fs'); let f='viejo.md'; [f]=['${B}']; fs.unlinkSync(f)"`],
      ['PowerShell', `$f = '${WIN}'; Remove-Item $f`], ['PowerShell', `$f = 'viejo.md'; $F = '${WIN}'; Remove-Item $f`], ['PowerShell', `$f = 'viejo.md'; Set-Variable f '${WIN}'; Remove-Item $f`], ['PowerShell', `$f = 'viejo.md'; foreach ($f in gci '${WIN}') { Remove-Item $f }`], ['PowerShell', "$f = 'viejo.md'; . .\\x.ps1; Remove-Item $f"],
      ['PowerShell', `$_ = 'viejo.md'; '${WIN}' | % { Remove-Item $_ }`], ['PowerShell', `$f = 'viejo.md'; $f, $g = '${WIN}', 1; Remove-Item $f`], ['PowerShell', `$PWD = '${WIN}'; Remove-Item "$PWD\\a.jpg"`],
      ['PowerShell', `Get-ChildItem '${WIN}' | Remove-Item`], ['PowerShell', 'Get-ChildItem | Remove-Item'], ['PowerShell', 'Get-ChildItem lleno | Remove-Item'], ['PowerShell', 'cd ..; Get-ChildItem *.tmp | Remove-Item'], ['PowerShell', `gci '${WIN}' | where { gci *.tmp } | ri`], ['PowerShell', `Get-ChildItem *.tmp, '${WIN}' | Remove-Item`], ['PowerShell', 'Get-ChildItem chica -Name | Remove-Item'], ['PowerShell', 'cd ..; Remove-Item "$PWD\\x.md"'],
    ], 'niega')).toEqual([])
  })
})
