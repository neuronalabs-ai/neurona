import { beforeEach, describe, expect, it } from 'vitest'
import { fraseDe, leerPermisosManos, olvidarUltimo, pedirPermisosManos, type PermisoMac, type Sistema } from './permisos-mac.js'
import { OPS_CON_ACCESIBILIDAD, SIN_ACCESIBILIDAD } from './adaptadores/casa.js'

function falso(estado: { ax: boolean; pantalla: boolean }, opciones: { existe?: boolean } = {}) {
  const hechos: string[] = []
  const marcas = new Set<string>()
  const s: Sistema = {
    app: () => '/casa/Applications/Neurona Manos.app',
    existe: () => opciones.existe ?? true,
    huella: () => 'h1',
    identificador: () => 'ai.neuronalabs.manos',
    manos: async (op) => {
      hechos.push(op)
      return { accesibilidad: estado.ax, grabacion_pantalla: estado.pantalla, ...(op === 'pedir_permisos' ? { paneles_abiertos: [!estado.ax && 'Accesibilidad', !estado.pantalla && 'Grabación de pantalla'].filter(Boolean) } : {}) }
    },
    reiniciarManos: async () => { hechos.push('reiniciar') },
    ejecutar: async (cmd, args) => { hechos.push(`${cmd} ${args.join(' ')}`); return { ok: true, salida: '' } },
    yaReiniciado: (h, p: PermisoMac) => marcas.has(`${h}:${p}`),
    marcarReiniciado: (h, p: PermisoMac) => { marcas.add(`${h}:${p}`) },
  }
  return { s, hechos }
}

describe('permisos de Neurona Manos (26.12.12)', () => {
  beforeEach(() => olvidarUltimo())

  it('con los dos permisos no toca nada de macOS', async () => {
    const { s, hechos } = falso({ ax: true, pantalla: true })
    const r = await pedirPermisosManos(s)
    expect(r.ok).toBe(true)
    expect(hechos).toEqual(['salud'])
  })

  it('faltan: borra el registro viejo una sola vez por versión, reinicia y pide desde la app de manos', async () => {
    const { s, hechos } = falso({ ax: false, pantalla: false })
    const r = await pedirPermisosManos(s)
    expect(hechos).toContain('tccutil reset Accessibility ai.neuronalabs.manos')
    expect(hechos).toContain('tccutil reset ScreenCapture ai.neuronalabs.manos')
    expect(hechos.at(-1)).toBe('pedir_permisos')
    expect(r.reiniciados).toEqual(['accesibilidad', 'pantalla'])
    expect(r.paneles).toEqual(['accesibilidad', 'pantalla'])
    expect(r.frase).toMatch(/Accesibilidad: enciende «Neurona Manos»/)
    hechos.length = 0
    await pedirPermisosManos(s)
    expect(hechos.some(h => h.startsWith('tccutil'))).toBe(false)
  })

  it('tras faltar Grabación de pantalla, la siguiente lectura reinicia las manos (macOS solo se lo reconoce a un proceso nuevo)', async () => {
    const e = { ax: true, pantalla: false }
    const { s, hechos } = falso(e)
    await leerPermisosManos(s)
    expect(hechos).toEqual(['salud'])
    e.pantalla = true
    const r = await leerPermisosManos(s)
    expect(hechos).toEqual(['salud', 'reiniciar', 'salud'])
    expect(r.ok).toBe(true)
    hechos.length = 0
    await leerPermisosManos(s)
    expect(hechos).toEqual(['salud'])
  })

  it('sin app de manos lo dice y no llama a nada', async () => {
    const { s, hechos } = falso({ ax: false, pantalla: false }, { existe: false })
    const r = await pedirPermisosManos(s)
    expect(r.disponible).toBe(false)
    expect(hechos).toEqual([])
    expect(fraseDe({ disponible: true, accesibilidad: false, pantalla: true })).toMatch(/Accesibilidad/)
  })

  it('regla dura: leer por dentro, clic y teclas exigen Accesibilidad; la lista de ventanas no', () => {
    for (const op of ['observar', 'actuar', 'pegar', 'clic_xy', 'contexto']) expect(OPS_CON_ACCESIBILIDAD.has(op)).toBe(true)
    for (const op of ['ventanas', 'apps', 'salud', 'abrir']) expect(OPS_CON_ACCESIBILIDAD.has(op)).toBe(false)
    expect(SIN_ACCESIBILIDAD).toMatch(/no escribo a ciegas/)
    expect(SIN_ACCESIBILIDAD).toMatch(/Dar permisos a Neurona Manos/)
  })
})
