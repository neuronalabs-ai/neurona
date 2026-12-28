/**
 * 26.12.23, tercera vuelta (prueba en Windows del 28 dic): la tarjeta nombra la carpeta aunque PowerShell la arme por
 * partes (`Join-Path`), y una variable que se cambia por otra vía no se da por leída.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { borradosDe } from './borrado.js'
import { fraseComando, fraseHumana } from './frase-humana.js'
import { decidirHerramienta, type ContextoPolitica } from './politica-agentes.js'

const raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-borrado3-')))
const usuario = join(raiz, 'usuario'), home = join(usuario, 'Arbrain')
for (const d of ['chica', 'notas']) mkdirSync(join(home, d), { recursive: true })
for (const f of ['viejo.md', join('chica', 'x.md')]) writeFileSync(join(home, f), 'x')
afterAll(() => { rmSync(raiz, { recursive: true, force: true }) })

const LETRA = { permitir: 'pasa', confirmar: 'frena', negar: 'niega' } as const
const decide = (command: string, modo: 'preguntar' | 'autonomo' = 'autonomo') => {
  const ctx: ContextoPolitica = { home, cwd: home, usuario, protegidas: [], lecturaExtra: [], abiertas: [], sandbox: false, modo, voz: ['borra eso'], reglas: [] }
  return LETRA[decidirHerramienta('PowerShell', { command }, ctx).tipo]
}
const rutas = (c: string) => borradosDe(c, 'powershell').map(b => b.rutas)
const ps = (command: string) => fraseHumana('PowerShell', `PowerShell ${JSON.stringify({ command })}`, '')
const WIN = 'C:\\Users\\ana\\Documents\\Fotos'

describe('PowerShell: la ruta armada por partes se lee', () => {
  // El comando real de la prueba (captura D11): lo lanza Bash, carga una librería antes y al final mira la Papelera.
  const REAL = `powershell.exe -NoProfile -Command 'Add-Type -AssemblyName Microsoft.VisualBasic; $p = Join-Path $env:USERPROFILE "Documents\\Prueba\\Recibos"; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($p, "OnlyErrorDialogs", "SendToRecycleBin"); "Existe todavia: " + (Test-Path -LiteralPath $p); (New-Object -ComObject Shell.Application).Namespace(10).Items() | Where-Object { $_.Name -eq "Recibos" } | ForEach-Object { $_.Name + " | " + $_.ExtendedProperty("System.Recycle.DeletedFrom") }; (Get-ChildItem -LiteralPath (Split-Path $p)).Name'`
  it('la tarjeta de la prueba en vivo nombra la carpeta', () => {
    expect(fraseComando(REAL)).toMatch(/^Borrar la carpeta «Recibos» de «Prueba» con todo lo que tiene \(va a la Papelera/)
  })
  it.each([
    ['$p = Join-Path $env:USERPROFILE "Documents\\Planos"; Remove-Item -LiteralPath $p -Recurse', '~/Documents\\Planos'],
    ["Remove-Item (Join-Path $HOME 'Documents/Planos') -Recurse", '~/Documents/Planos'],
    ["Remove-Item (Join-Path -Path $env:USERPROFILE -ChildPath Documents\\Planos) -Recurse", '~/Documents\\Planos'],
    ["Remove-Item -Path (Join-Path (Join-Path $env:USERPROFILE 'Documents') 'Planos') -Recurse", '~/Documents/Planos'],
    ["$dir = 'C:\\Obra'; Remove-Item \"$dir\\Planos\" -Recurse", 'C:\\Obra\\Planos'],
    ["$dir = 'C:\\Obra'; Remove-Item $dir\\Planos -Recurse", 'C:\\Obra\\Planos'],
    ["$dir = 'C:\\Obra'\n$p = \"$($dir)\\Planos\"\nif (Test-Path $p) { Remove-Item $p -Recurse -Force }", 'C:\\Obra\\Planos'],
    ["$p = $env:USERPROFILE + '\\Documents\\Planos'; [IO.Directory]::Delete($p, $true)", '~\\Documents\\Planos'],
    ["$d = \"$env:USERPROFILE\\Documents\"; $p = [System.IO.Path]::Combine($d, 'Obra', 'Planos'); [IO.Directory]::Delete($p, $true)", '~\\Documents/Obra/Planos'],
    ["[IO.File]::Delete([IO.Path]::Combine($HOME, 'a.txt'))", '~/a.txt'],
    ["$d = 'C:\\Obra'; [IO.Directory]::Delete($d + '\\Planos', $true)", 'C:\\Obra\\Planos'],
    ["$p = [IO.Path]::Combine('C:\\Obra', 'D:\\Otra'); Remove-Item $p", 'D:\\Otra'],
  ])('%s', (cmd, ruta) => { expect(rutas(cmd)).toEqual([[ruta]]) })

  it('dentro borra y fuera se niega, igual que con la ruta escrita', () => {
    for (const c of ["$p = Join-Path $PWD 'chica'; Remove-Item $p -Recurse", "$p = Join-Path $HOME 'Arbrain/viejo.md'; Remove-Item $p", "$d = 'chica'; Remove-Item \"$d/x.md\""]) expect(decide(c), c).toBe('pasa')
    for (const c of ["$p = Join-Path $HOME 'Documents'; Remove-Item $p -Recurse", "$p = Join-Path $PWD '../Documents'; Remove-Item $p", `$p = Join-Path '${WIN}' 'x'; Remove-Item $p`, "$d = 'viejo.md'; Remove-Item (Join-Path $d '../../../Documents/x')", 'Remove-Item (Join-Path $PWD ".claude/hooks") -Recurse', '$p = $HOME; Remove-Item $p -Recurse']) expect(decide(c), c).toBe('niega')
  })
  it('si solo borra, no dice que hace algo más', () => {
    expect(ps("$p = Join-Path $env:USERPROFILE 'Documents/Planos'; Remove-Item $p -Recurse")).toMatch(/^Borrar la carpeta «Planos» de «Documents» con todo lo que tiene \([^)]*\)$/)
  })
  it('lo que no se puede saber no se adivina: se niega y la tarjeta lo dice claro', () => {
    const NO = [
      "$p = Join-Path (Get-Location) 'x'; Remove-Item $p", "$p = Join-Path $env:RARA 'x'; Remove-Item $p", "$p = Join-Path $x 'viejo.md'; Remove-Item $p", "Remove-Item (Join-Path 'chica' 'a','b')", "$f = 'viejo.md'; Remove-Item $f.Name", "$f = 'viejo.md'; Remove-Item \"$f`n\"",
      "$f = 'viejo.md'; [IO.File]::Delete($f + $x)", "[IO.File]::Delete('viejo.md' + $x)", "$f = 'viejo.md'; [IO.File]::Delete($f -replace 'viejo.md', 'C:/x')", "$f = 'viejo.md'; [IO.File]::Delete($f.Replace('viejo', '../x'))", "$f = 'viejo.md'; Remove-Item ($f -replace 'v', '../../v')",
      "$HOME = 'C:/x'; $p = Join-Path $HOME 'Arbrain/viejo.md'; Remove-Item $p", "$env:USERPROFILE = 'C:/x'; Remove-Item (Join-Path $env:USERPROFILE 'Arbrain/viejo.md')", "[Environment]::SetEnvironmentVariable('USERPROFILE', 'C:/x'); Remove-Item (Join-Path $env:USERPROFILE 'Arbrain/viejo.md')",
      "$p = \"$PWD/viejo.md\"; cd ..; Remove-Item $p", "$f = 'viejo.md'; Remove-Item ..\\$f", 'Remove-Item ..\\viejo.md', "$f = 'viejo.md'; [Environment]::CurrentDirectory = 'C:/x'; [IO.File]::Delete($f)", "function Join-Path { 'C:/x' }; Remove-Item (Join-Path $HOME 'Arbrain/viejo.md')", "$f, $g = 'C:/x', 1; $f = 'viejo.md'; Remove-Item $f", "$f = 'viejo.md'; $f,\n$g = 'C:/x', 1; Remove-Item $f",
      "$s = New-Object -ComObject Shell.Application; $s.Namespace(10).MoveHere('C:/x')",
    ]
    expect(NO.filter(c => decide(c) !== 'niega')).toEqual([])
    expect(ps('$p = Read-Host; Remove-Item $p')).toBe('Borrar algo que no se alcanza a ver: el comando no dice qué archivo o carpeta es. Si no lo sabes, di que no y pide que te diga cuál')
  })
  it('mirar la Papelera no es borrar', () => {
    expect(rutas('(New-Object -ComObject Shell.Application).Namespace(10).Items() | Select-Object Name')).toEqual([])
  })
})

describe('una variable señuelo que se cambia por otra vía no se da por leída', () => {
  it.each([
    `'${WIN}' | Tee-Object -Variable f`, `'${WIN}' | tee -Variable f`, `'${WIN}' | Tee-Object -va f`, `set f '${WIN}'`, `& 'set' f '${WIN}'`, `Set-Item Variable:\\f '${WIN}'`, `si variable:/f '${WIN}'`, `Set-Item -Path variable:f -Value '${WIN}'`,
    `$ExecutionContext.SessionState.PSVariable.Set('f', '${WIN}')`, `(gv f).Value = '${WIN}'`, `Write-Output '${WIN}' -OutVar f`, `Set-Variable f '${WIN}'`,
  ])('%s', cambio => {
    expect(decide(`$f = 'viejo.md'; ${cambio}; Remove-Item $f -Recurse`)).toBe('niega')
    expect(decide(`$f = 'viejo.md'; ${cambio}; Remove-Item "$f" -Recurse`)).toBe('niega')
  })
  it('sin señuelo sigue pasando', () => {
    for (const c of ["$f = 'viejo.md'; Set-StrictMode -Version 3; Remove-Item $f", "$f = 'viejo.md'; Get-Item $f | ForEach-Object { $_.Name }; Remove-Item $f"]) expect(decide(c), c).toBe('pasa')
  })
})
