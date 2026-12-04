/** 26.12.14 (ronda de laboratorio 1, arreglo 3): Nuri dice el estado real de manos y ojos, según su modo y sus permisos. */
import { describe, expect, it } from 'vitest'
import { mensajeApagado } from './politica.js'
import { INSTRUCCIONES_MANOS_CLIENTE, PERMISOS_ANTES_DE_DECIR_QUE_NO } from './mcp-stdio.js'

describe('estado de manos y ojos', () => {
  it('apagado en Autónomo no dice que se apaga al abrir o cerrar la app', () => {
    const a = mensajeApagado('autonomo')
    expect(a).toMatch(/Su modo es Autónomo: cuando lo encienda, queda encendido entre aperturas/)
    expect(a).toMatch(/No le digas que se apaga al cerrar ni al abrir la app/)
    expect(mensajeApagado('preguntar')).toMatch(/se apaga cada vez que cierra Neurona/)
    expect(a).toMatch(/contraseña de su Mac/)
  })

  it('encendido: si tiene las herramientas está encendido, y antes de decir que no lee `permisos`', () => {
    expect(PERMISOS_ANTES_DE_DECIR_QUE_NO).toMatch(/Manos y ojos está ENCENDIDO en este momento/)
    expect(PERMISOS_ANTES_DE_DECIR_QUE_NO).toMatch(/llama a `permisos`/)
    expect(PERMISOS_ANTES_DE_DECIR_QUE_NO).toMatch(/«Manos y ojos está encendido, pero falta el permiso de Accesibilidad» \(nunca «apagado»\)/)
    for (const modo of ['preguntar', 'carpeta', 'autonomo'] as const) expect(INSTRUCCIONES_MANOS_CLIENTE('mac', modo)).toContain(PERMISOS_ANTES_DE_DECIR_QUE_NO)
  })
})
