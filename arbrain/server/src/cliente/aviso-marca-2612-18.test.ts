/**
 * 26.12.18 (ronda 12): la tarjeta de guardar en la memoria, junto a «Permitir siempre», decía «cuando Levy acaba de leer
 * algo de afuera». En la edición cliente nombra a su asistente.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { avisoPatron } from './frase-humana.js'

const previo = process.env.ARBRAIN_EDICION
afterEach(() => { if (previo === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = previo })

describe('el aviso de «Permitir siempre» en tu memoria', () => {
  it('en la edición cliente no dice «Levy»', () => {
    process.env.ARBRAIN_EDICION = 'cliente'
    const a = avisoPatron('.claude/memory/**', 'Edit')
    expect(a).toMatch(/vale también cuando \S+ acaba de leer algo de afuera/)
    expect(a).not.toMatch(/Levy/)
  })
})
