/** 26.12.13 (hallazgo 31): la herramienta `permisos` solo lee la salud de la app de manos; no toca ninguna ventana. */
import { describe, expect, it } from 'vitest'
import { ejecutarManos, MANOS_TOOLS } from './herramientas.js'
import { HERRAMIENTAS_CLIENTE } from './freno-cliente.js'
import type { Adaptador } from './contrato.js'

const manosFalsas = (ok: boolean) => {
  const tocadas: string[] = []
  const a = new Proxy({ nombre: 'falso', salud: async () => ({ ok, detalle: `ArbrainManos 1 · Accesibilidad ${ok ? 'OK' : 'FALTA'} · Grabación de pantalla OK` }) } as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : (tocadas.push(k), async () => { throw new Error(`no debía llamar ${k}`) })),
  }) as unknown as Adaptador
  return { a, tocadas }
}

describe('permisos', () => {
  it('es de solo lectura, existe en la edición cliente y no pide app', () => {
    const t = MANOS_TOOLS.find(x => x.name === 'permisos')!
    expect(t.annotations.readOnlyHint).toBe(true)
    expect(Object.keys(t.inputSchema.properties)).toEqual([])
    expect(t.description).toMatch(/nunca abras ni observes Configuración del Sistema/)
    expect(HERRAMIENTAS_CLIENTE.has('permisos')).toBe(true)
  })

  it('devuelve lo que dice la app de manos y, si falta algo, el botón de Ajustes', async () => {
    const mal = manosFalsas(false)
    const r = await ejecutarManos('permisos', {}, mal.a, () => { throw new Error('sin decisor') })
    expect(r.error).toBeUndefined()
    const j = JSON.parse(r.text)
    expect(j).toMatchObject({ ok: false })
    expect(j.detalle).toMatch(/Accesibilidad FALTA/)
    expect(j.que_hacer).toMatch(/Dar permisos a Neurona Manos/)
    expect(mal.tocadas.filter(k => ['observar', 'actuar', 'abrir', 'mostrar'].includes(k))).toEqual([])
    const bien = JSON.parse((await ejecutarManos('permisos', {}, manosFalsas(true).a, () => { throw new Error('x') })).text)
    expect(bien).toMatchObject({ ok: true })
    expect(bien.que_hacer).toBeUndefined()
  })
})
