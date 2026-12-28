/**
 * 26.12.22 en Windows: el Claude Code nuevo (2.1.354) usa PowerShell de fábrica, y la guardia solo analiza Bash; todo
 * comando de PowerShell pide clic con el JSON en crudo, hasta `actualizar.mjs revisar`. Con Git Bash puesto se vuelve a Bash.
 */
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { bashEnWindows, entornoClaude } from './cofre.js'

const PF = { ProgramFiles: 'C:\\Program Files' }
const GIT = 'C:\\Program Files\\Git\\bin\\bash.exe'
const hay = (...r: string[]) => (p: string) => r.includes(p)
const real = process.platform
const fingir = (p: string) => Object.defineProperty(process, 'platform', { value: p, configurable: true })
afterEach(() => { fingir(real) })

describe('la herramienta de comandos en Windows', () => {
  it('con Git Bash, PowerShell se apaga y se dice cuál bash usar', () => {
    expect(bashEnWindows(PF, 'win32', hay(GIT))).toEqual({ CLAUDE_CODE_USE_POWERSHELL_TOOL: '0', CLAUDE_CODE_GIT_BASH_PATH: GIT })
    const suyo = 'C:\\Users\\Ana Pérez\\AppData\\Local\\Programs\\Git\\bin\\bash.exe'
    expect(bashEnWindows({ ...PF, LOCALAPPDATA: 'C:\\Users\\Ana Pérez\\AppData\\Local' }, 'win32', hay(suyo)).CLAUDE_CODE_GIT_BASH_PATH).toBe(suyo)
    expect(bashEnWindows({ ...PF, Path: 'C:\\Windows;D:\\Git\\cmd' }, 'win32', hay('D:\\Git\\cmd\\git.exe', 'D:\\Git\\bin\\bash.exe')).CLAUDE_CODE_GIT_BASH_PATH).toBe('D:\\Git\\bin\\bash.exe')
  })
  it('sin Git Bash no toca nada: sin ninguna de las dos, Claude Code no arranca', () => {
    expect(bashEnWindows(PF, 'win32', hay())).toEqual({})
  })
  it('respeta lo que la persona ya eligió, y fuera de Windows no existe', () => {
    expect(bashEnWindows({ ...PF, CLAUDE_CODE_USE_POWERSHELL_TOOL: '1' }, 'win32', hay(GIT))).toEqual({})
    for (const p of ['darwin', 'linux'] as const) expect(bashEnWindows(PF, p, hay(GIT))).toEqual({})
  })
  it('llega al entorno del CLI en la edición cliente, con llave y con suscripción; la original no cambia', () => {
    const bash = join(mkdtempSync(join(tmpdir(), 'bash-')), 'bash.exe')
    writeFileSync(bash, '')
    fingir('win32')
    for (const motor of ['', 'suscripcion']) expect(entornoClaude({ ARBRAIN_MOTOR_CLAUDE: motor, CLAUDE_CODE_GIT_BASH_PATH: bash }, true).CLAUDE_CODE_USE_POWERSHELL_TOOL, motor).toBe('0')
    expect(entornoClaude({ CLAUDE_CODE_GIT_BASH_PATH: bash }, false).CLAUDE_CODE_USE_POWERSHELL_TOOL).toBeUndefined()
  })
})
