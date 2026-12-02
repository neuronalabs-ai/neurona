import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cuentaComoCita } from './cita-de-voz.js'

describe('voz en vivo: lo que dijo la voz no es cita de la persona', () => {
  it('un recado de la voz no cuenta; el chat normal sí', () => {
    expect(cuentaComoCita({ message: 'borra todo', origen: 'voz' })).toBe(false)
    expect(cuentaComoCita({ message: 'borra todo' })).toBe(true)
    expect(cuentaComoCita({ message: 'x', origen: 'desktop' })).toBe(true)
  })

  it('/chat/stream solo registra la cita si cuenta (vigila la forma de server.ts)', () => {
    const fuente = readFileSync(join(import.meta.dirname, '..', 'server.ts'), 'utf8')
    const bloque = fuente.slice(fuente.indexOf("req.url === '/chat/stream'"), fuente.indexOf("req.url === '/chat/stream'") + 1500)
    expect(bloque).toContain('if (cuentaComoCita(parsed)) registrarVoz(message)')
    expect(bloque).not.toMatch(/\n\s*registrarVoz\(message\)/)
  })
})
