import test from 'node:test'
import assert from 'node:assert/strict'
import { Window } from 'happy-dom'
import { act, createElement } from 'react'
import { fijarMarcaVigente } from '../../src/lib/marca-vigente'
import { SeccionGoogle } from '../../src/features/google/SeccionGoogle'
import { crearCliente } from '../../src/features/google/lib/cliente'
import { CLAVE_RECORRIDO, escribirRecorrido } from '../../src/features/google/lib/recorrido'
import { abrirVentana } from '../../src/features/cabina/panel/ventanas'

// Los dos destinos quedan fuera del DOM donde se aplica el cambio de marca.
test('Google copia el nombre mostrado en el paso 3, con o sin personalización', async t => {
  const w = new Window({ url: 'https://example.invalid/' })
  const navegador = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: w.navigator })
  Object.assign(globalThis, { window: w, document: w.document, localStorage: w.localStorage, IS_REACT_ACT_ENVIRONMENT: true })
  t.after(() => {
    if (navegador) Object.defineProperty(globalThis, 'navigator', navegador)
    else Reflect.deleteProperty(globalThis, 'navigator')
    for (const key of ['window', 'document', 'localStorage', 'IS_REACT_ACT_ENVIRONMENT']) Reflect.deleteProperty(globalThis, key)
    w.close()
  })
  const { createRoot } = await import('react-dom/client')
  const cliente = crearCliente(async () => Response.json({ cliente: 'falta' }))
  let nombre: string | null = null
  t.mock.method(globalThis, 'fetch', async () => Response.json({ nombre }))
  for (nombre of [null, 'Clínica Sol']) {
    const destino = w.document.createElement('div')
    w.document.body.appendChild(destino)
    w.localStorage.setItem(CLAVE_RECORRIDO, escribirRecorrido({ seleccion: [], confirmados: [], pedidos: [], appHechos: 2 }))
    const root = createRoot(destino as unknown as HTMLElement)
    try {
      await act(async () => root.render(createElement<{ cliente: typeof cliente }>(SeccionGoogle, { cliente })))
      const codigo = destino.querySelector('[data-google-app-paso="3"] code')
      assert.equal(codigo?.textContent, nombre ?? 'Neurona')
      await act(async () => { codigo?.parentElement?.querySelector('button')?.click() })
      assert.equal(await w.navigator.clipboard.readText(), nombre ?? 'Neurona')
    } finally {
      await act(async () => root.unmount())
      destino.remove()
    }
  }
})

test('el título que recibe el escritorio usa la marca de la instalación', async t => {
  const titulos: string[] = []
  const invoke = (cmd: string, args: { titulo: string }) => {
    assert.equal(cmd, 'abrir_ventana')
    titulos.push(args.titulo)
  }
  Object.assign(globalThis, { window: { __TAURI_INTERNALS__: { invoke } } })
  t.after(() => { fijarMarcaVigente(null); Reflect.deleteProperty(globalThis, 'window') })
  for (const marca of [null, { nombre: 'Clínica Sol', asistente: 'Luna' }]) {
    fijarMarcaVigente(marca)
    assert.equal(await abrirVentana('prueba', '/panel', 'Arbrain', undefined, false, { ancho: 980, alto: 700 }), true)
  }
  assert.deepEqual(titulos, ['Neurona', 'Clínica Sol'])
})
