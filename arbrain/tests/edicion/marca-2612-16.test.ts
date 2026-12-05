// 26.12.16 (pendiente de la 26.12.15): «Arbrain»/«Levy» que todavía podían verse fuera de la capa de marca de la ventana.
// Cada superficie arreglada, con su candado: si vuelve el nombre del autor, esta prueba falla.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { tituloConMarca } from '../../src/lib/titulo-marca'
import { marcaCliente } from '../../server/src/neurona-asistente'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')
/** «Arbrain» como nombre (no como ruta: `~/Arbrain`, `arbrain/`, `Arbrain.app`, `ai.arbrain.*`). */
const NOMBRE = /(?<![/~\\._-])\bArbrain\b(?![/\\_-]|\.\w)/

/** Las líneas que imprimen o registran algo para la persona (la terminal que Claude le repite y la pantalla de carga). */
function salidas(texto: string): string[] {
  return texto.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && /\b(registrar|console\.(log|error)|linea|di|log|fallar)\(|QUIEN =/.test(l))
}

test('lo que imprimen el supervisor, el teléfono, los reintentos y la actualización dice Neurona', () => {
  for (const r of ['scripts/servidor.mjs', 'scripts/servidor/telefono.mjs', 'scripts/servidor/reintentos.mjs', 'scripts/actualizar.mjs']) {
    const malas = salidas(fuente(r)).filter((l) => NOMBRE.test(l) || /\bLevy\b/.test(l))
    assert.deepEqual(malas, [], `${r} todavía imprime el nombre del autor`)
  }
  const s = fuente('scripts/servidor.mjs')
  assert.match(s, /Neurona está corriendo en \$\{url\}/)
  assert.match(s, /'\[arbrain\] Abrí tu Neurona en su app\.'/)
  assert.match(fuente('scripts/servidor/reintentos.mjs'), /El motor de Neurona \(daemon\)/)
})

test('la app de escritorio: sus mensajes de error no dicen «tu carpeta Arbrain» ni la ruta ~/Arbrain', () => {
  // 26.12.17: sin el módulo de pruebas del final (busca justo esos nombres para asegurar que no salen).
  const rs = fuente('escritorio/src/main.rs').split('#[cfg(test)]')[0]
  const literales = rs.split('\n').filter((l) => !/^\s*\/\//.test(l) && /"[^"]*"/.test(l))
  assert.deepEqual(literales.filter((l) => /Arbrain/.test(l)), [])
  assert.equal((rs.match(/tu carpeta de Neurona y dile/g) ?? []).length, 3)
})

test('el aviso push sin título (o con datos que no son JSON) sale como Neurona', () => {
  const sw = fuente('public/sw.js')
  assert.doesNotMatch(sw, /title: 'Arbrain'|\?\? 'Arbrain'/)
  const oyentes: Record<string, (e: unknown) => void> = {}
  const mostradas: { titulo: string }[] = []
  const self = {
    addEventListener: (t: string, f: (e: unknown) => void) => { oyentes[t] = f },
    registration: { showNotification: (titulo: string) => { mostradas.push({ titulo }); return Promise.resolve() } },
    clients: { matchAll: () => Promise.resolve([]), claim: () => Promise.resolve() },
    location: { origin: 'http://127.0.0.1:4312' },
    skipWaiting: () => Promise.resolve(),
  }
  runInNewContext(sw, { self, caches: {}, fetch: () => Promise.reject(new Error('sin red')), URL, Headers, Response, console, setTimeout })
  const esperas: Promise<unknown>[] = []
  oyentes.push({ data: { json: () => { throw new Error('no es JSON') }, text: () => 'hola' }, waitUntil: (p: Promise<unknown>) => esperas.push(p) })
  oyentes.push({ data: { json: () => ({ body: 'sin título' }), text: () => '' }, waitUntil: (p: Promise<unknown>) => esperas.push(p) })
  assert.deepEqual(mostradas.map((m) => m.titulo), ['Neurona', 'Neurona'])
})

test('las tarjetas de la actualización y de las manos pasan por la marca del servidor', () => {
  assert.match(fuente('server/src/cliente/actualizar-arbrain.ts'), /const resumen = marcaCliente\(o\.orden === 'aplicar'/)
  assert.match(fuente('server/src/cliente/confirmaciones.ts'), /resumen: marcaCliente\(tr\('Levy usando tu computadora: \{accion\}'/)
  assert.equal(marcaCliente('Levy usando tu computadora: manos:pegar', true), 'Nuri usando tu computadora: manos:pegar')
  const r = marcaCliente('Actualizar Arbrain a la versión v26.12.16, firmada por el autor: … y reinicia Arbrain', true)
  assert.doesNotMatch(r, /Arbrain/)
})

test('el error del panel de una extensión (dentro del iframe, sin la capa de la ventana) lleva la marca', async () => {
  assert.match(fuente('src/app/api/extensiones/crudo/[token]/[...ruta]/route.ts'), /no\(502, await tituloConMarca\(tr\('Tu Arbrain local no responde\.'\)\)\)/)
  assert.doesNotMatch(await tituloConMarca('Tu Arbrain local no responde.', true), /Arbrain/)
})

test('lo que la instalación deja a la vista de la persona: su perfil, el autor de sus commits y su respaldo en GitHub', () => {
  assert.match(fuente('scripts/instalar/instalar.sh'), /git config --local user\.name "Mi Neurona"/)
  assert.match(fuente('scripts/actualizar.mjs'), /'user\.name', 'Mi Neurona'/)
  assert.match(fuente('scripts/instalar/requisitos.sh'), /# Neurona: Node 22/)
  const respaldo = fuente('scripts/instalar/respaldo-github.sh')
  assert.match(respaldo, /--description "Mi Neurona: respaldo privado"/)
  assert.doesNotMatch(respaldo, /falta "[^"]*\btu Arbrain\b/)
})
