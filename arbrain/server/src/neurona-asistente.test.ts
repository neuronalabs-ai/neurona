import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nombreAsistente, nombrePropio } from './neurona-asistente.js'

describe('nombre del asistente (capa Neurona)', () => {
  const raiz = (marca?: string) => {
    const r = mkdtempSync(join(tmpdir(), 'asistente-'))
    if (marca !== undefined) { mkdirSync(join(r, 'mi-marca')); writeFileSync(join(r, 'mi-marca', 'marca.json'), marca) }
    return r
  }
  it('de fábrica es Nuri', () => {
    expect(nombreAsistente(raiz())).toBe('Nuri')
    expect(nombreAsistente(raiz('{roto'))).toBe('Nuri')
  })
  it('el nombre propio que puso el dueño gana; una frase en minúscula no', () => {
    expect(nombreAsistente(raiz('{"asistente":"Luna"}'))).toBe('Luna')
    expect(nombreAsistente(raiz('{"asistente":"tu asistente"}'))).toBe('Nuri')
    expect(nombrePropio('<script>')).toBeNull()
  })
})
