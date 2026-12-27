// 26.12.22 en Windows de verdad: sin el programa firmado, una computadora que ya había compilado otra versión se quedaba
// con sus dependencias viejas (bastaba con que existiera `next`) y la web no compilaba: Neurona no encendía.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { dependenciasAlDia } from '../../scripts/servidor/rutas.mjs'

type Paquetes = Record<string, { version?: string; optional?: boolean; devOptional?: boolean; link?: boolean }>
/** Una carpeta con lo que pide el lockfile y lo que npm anotó como instalado (`node_modules/.package-lock.json`). */
function carpeta(pide: Paquetes | null, instalado: Paquetes | null) {
  const d = mkdtempSync(join(tmpdir(), 'dependencias-'))
  mkdirSync(join(d, 'node_modules'))
  if (pide) writeFileSync(join(d, 'package-lock.json'), JSON.stringify({ packages: { '': {}, ...pide } }))
  if (instalado) writeFileSync(join(d, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: instalado }))
  return d
}
const NEXT = { 'node_modules/next': { version: '16.5.1' } }

test('las mismas versiones: no se reinstala', () => {
  assert.equal(dependenciasAlDia(carpeta(NEXT, NEXT)), true)
})

test('el caso de la prueba: next viejo o un paquete nuevo que falta → se renuevan', () => {
  assert.equal(dependenciasAlDia(carpeta(NEXT, { 'node_modules/next': { version: '16.4.5' } })), false)
  assert.equal(dependenciasAlDia(carpeta({ ...NEXT, 'node_modules/maplibre-gl': { version: '5.0.0' } }, NEXT)), false)
})

test('lo opcional de otro sistema no está instalado y no obliga a reinstalar en cada arranque', () => {
  const pide = { ...NEXT, 'node_modules/@next/swc-linux-x64-gnu': { version: '16.5.1', optional: true }, 'node_modules/fsevents': { version: '2.3.3', devOptional: true } }
  assert.equal(dependenciasAlDia(carpeta(pide, NEXT)), true)
  // Pero si sí está y es de otra versión, se renueva.
  assert.equal(dependenciasAlDia(carpeta(pide, { ...NEXT, 'node_modules/@next/swc-linux-x64-gnu': { version: '16.4.5' } })), false)
})

test('sin registro de lo instalado se renuevan; sin lockfile no hay con qué comparar y se dejan', () => {
  assert.equal(dependenciasAlDia(carpeta(NEXT, null)), false)
  assert.equal(dependenciasAlDia(carpeta(null, null)), true)
})

test('servidor.mjs lo comprueba en la web y en el daemon antes de compilar', () => {
  const s = readFileSync(new URL('../../scripts/servidor.mjs', import.meta.url), 'utf8')
  const cuerpo = s.slice(s.indexOf('function instalarDependencias()'), s.indexOf('const STANDALONE'))
  assert.match(cuerpo, /dependenciasAlDia\(ARBRAIN\)/)
  assert.match(cuerpo, /dependenciasAlDia\(SERVER\)/)
})
