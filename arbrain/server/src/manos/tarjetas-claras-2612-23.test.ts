/**
 * 26.12.23: las tarjetas de «Preguntar» dicen en palabras simples qué va a pasar. En vivo (Windows, 27 dic) borrar una
 * carpeta decía «Correr un comando que no reconozco» y enviar un mensaje enseñaba `manos:click ["Chat de prueba",…]`.
 */
import { createServer, type Server } from 'node:http'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { Confirmaciones, pedidoManos } from '../cliente/confirmaciones.js'
import { fraseComando, fraseHumana } from '../cliente/frase-humana.js'
import { fijarIdiomaPrueba } from '../i18n/tr.js'
import { Freno } from './freno.js'
import { _politicaParaPruebas, registrarVoz } from './politica.js'
import type { Adaptador, ContextoAccion, PedidoActuar } from './contrato.js'

const NET = (r: string) => `Add-Type -AssemblyName Microsoft.VisualBasic; [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory('${r}','OnlyErrorDialogs','SendToRecycleBin')`
const ps = (command: string) => fraseHumana('PowerShell', `PowerShell ${JSON.stringify({ command })}`, 'Ejecutar un comando (PowerShell)')

const real = process.platform
const fingir = (p: string) => Object.defineProperty(process, 'platform', { value: p, configurable: true })

describe('borrar dice qué borra', () => {
  beforeEach(() => fingir('darwin'))
  afterEach(() => { fingir(real); fijarIdiomaPrueba('es') })
  it('en Windows la papelera se llama como allá, también en inglés', () => {
    fingir('win32')
    expect(ps(NET('C:\\Users\\ana\\Documents\\Prueba'))).toBe('Borrar la carpeta «Prueba» de «Documents» con todo lo que tiene (va a la Papelera de reciclaje)')
    fijarIdiomaPrueba('en')
    expect(ps(NET('C:\\Users\\ana\\Documents\\Prueba'))).toMatch(/\(goes to the Recycle Bin\)$/)
    expect(ps("Remove-Item 'C:\\Users\\ana\\a.txt'")).toMatch(/\(does not go to the Recycle Bin\)$/)
    expect(fraseComando('rm notas.txt')).toMatch(/\(they don't go to the Recycle Bin\)$/)
    fingir('darwin')
    expect(ps("Remove-Item 'C:\\Users\\ana\\a.txt'")).toMatch(/\(does not go to the Trash\)$/)
  })
  it('la carpeta de la prueba en vivo, desde Bash y directo en PowerShell', () => {
    const dice = 'Borrar la carpeta «Prueba» de «Documents» con todo lo que tiene (va a la Papelera)'
    expect(fraseComando(`powershell.exe -NoProfile -Command "${NET('C:/\x55sers/ana/Documents/Prueba')}"`)).toBe(dice)
    expect(ps(NET('C:\\Users\\ana\\Documents\\Prueba'))).toBe(dice)
  })
  it.each([
    ["powershell -c 'Remove-Item C:/\x55sers/ana/Documents/a.txt'", 'Borrar «a.txt» de «Documents» (no va a la Papelera)'],
    ['cmd /c "rd /s C:\\Users\\ana\\Fotos"', 'Borrar la carpeta «Fotos» de «ana» con todo lo que tiene (no va a la Papelera)'],
    [`osascript -e 'tell application "Finder" to delete POSIX file "/\x55sers/ana/Desktop/Viejo"'`, 'Borrar la carpeta «Viejo» de «Desktop» con todo lo que tiene (va a la Papelera)'],
    ['ls | xargs rm', 'Borrar algo que no se alcanza a ver: el comando no dice qué archivo o carpeta es. Si no lo sabes, di que no y pide que te diga cuál'],
  ])('%s', (cmd, dice) => { expect(fraseComando(cmd)).toBe(dice) })

  it('si además hace otra cosa, lo dice; nunca parece solo un borrado', () => {
    expect(ps("Remove-Item C:\\x\\a.txt; Start-Process raro.exe")).toMatch(/^Borrar «a\.txt».*y hacer algo más: revisa el texto exacto/)
    expect(fraseComando(`python3 -c "import os; os.remove('/\x55sers/ana/a.txt'); otra()"`)).toMatch(/y hacer algo más/)
  })
  it('no enseña carpetas internas y lo que ya se decía bien no cambia', () => {
    expect(ps("Remove-Item 'C:\\Users\\ana\\Arbrain\\.claude\\memory\\x.md'")).not.toMatch(/claude|Arbrain/i)
    expect(fraseComando('rm notas.txt')).toBe('Borrar notas.txt (no van a la papelera)')
    expect(ps('Get-Process')).toMatch(/no reconozco/)
  })
})

describe('una herramienta conectada dice a quién y qué', () => {
  it('enviar, publicar y borrar', () => {
    const f = (h: string, i: unknown) => fraseHumana(h, `${h} ${JSON.stringify(i)}`, `Enviar: ${h}`)
    expect(f('mcp__whatsapp__send_message', { to: 'Ana', text: 'Llego a\nlas 5' })).toBe('Va a enviar este mensaje a Ana: «Llego a las 5»')
    expect(f('mcp__x__post_tweet', { text: 'Hola' })).toBe('Va a publicar esto: «Hola»')
    expect(f('mcp__notas__delete_note', { title: 'Compras' })).toBe('Va a borrar «Compras»')
    expect(f('mcp__x__send_message', { n: 1 })).toBe('Enviar: mcp__x__send_message')
  })
})

describe('las manos enseñan el mensaje antes de enviarlo', () => {
  const previo = { ...process.env }
  const pedidos: Array<Record<string, unknown>> = []
  let decision: 'permitir' | 'rechazar' = 'permitir'
  let servidor: Server
  beforeAll(async () => {
    const store = new Confirmaciones(new Database(':memory:'))
    servidor = createServer((req, res) => {
      let b = ''; req.on('data', d => { b += d }); req.on('end', () => {
        const cuerpo = b ? JSON.parse(b) : {}, p = pedidoManos(cuerpo)
        const r = (() => {
          if ('error' in p) return p
          if (req.url === '/confirmaciones/consumir') return { ok: store.consumir(p.huella) }
          pedidos.push(cuerpo)
          const c = store.pedir({ origen: 'manos', categoria: p.categoria, resumen: p.resumen, detalle: p.detalle, literal: p.literal, herramienta: p.herramienta, huella: p.huella, creadaPor: 'peticion', ...(p.frase ? { frase: p.frase } : {}) })
          frases.push(c.frase ?? ''); store.resolver(c.id, decision)
          return { ...c, estado: decision === 'permitir' ? 'permitida' : 'rechazada' }
        })()
        res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(r))
      })
    })
    await new Promise<void>(ok => servidor.listen(0, '127.0.0.1', ok))
    Object.assign(process.env, { ARBRAIN_EDICION: 'cliente', ARBRAIN_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'tc-')), MC_SERVER_PORT: String((servidor.address() as { port: number }).port), ARBRAIN_PASE_AGENTE: 'x'.repeat(32) })
    _politicaParaPruebas({ fuenteLocal: true, modo: 'preguntar' })
    registrarVoz('mándale a Ana que mejor llego a las 6', { forzar: true })
  })
  afterAll(() => { servidor.close(); _politicaParaPruebas(); for (const k of Object.keys(process.env)) if (!(k in previo)) delete process.env[k]; Object.assign(process.env, previo) })
  const frases: string[] = []
  const campo: ContextoAccion = { app: 'Chat de prueba', bundle: 'chatdeprueba', ventana: { titulo: 'Chat con Ana' }, elemento: { rol: 'AXTextField', titulo: 'Mensaje' } }
  const boton: ContextoAccion = { ...campo, elemento: { rol: 'AXButton', titulo: 'Enviar' } }
  const manos = () => new Freno({ nombre: 'falso', apps: async () => [], ventanas: async () => [], contexto: async (p: { ref?: string }) => p.ref === 'e4' ? boton : campo, actuar: async () => ({ ok: true, efecto: 'confirmado' }) } as unknown as Adaptador)
  const enviar: PedidoActuar = { accion: 'click', ref: 'e4', ventana: 7, app: 'Chat de prueba', confirmacion: 'mándale a Ana que mejor llego a las 6' }

  it('la tarjeta dice el mensaje, la app y la ventana; el siguiente envío no repite el anterior', async () => {
    const m = manos()
    expect(await m.actuar({ accion: 'escribir', ref: 'e3', ventana: 7, app: 'Chat de prueba', texto: 'Mejor llego a las 6' })).toMatchObject({ ok: true })
    expect(await m.actuar(enviar)).toMatchObject({ ok: true })
    expect(frases.at(-1)).toBe('Va a enviar este mensaje en Chat de prueba («Chat con Ana»): «Mejor llego a las 6»')
    // El clic aprueba ESE texto: viaja en la acción y cambia la huella.
    expect((pedidos.at(-1)!.partes as unknown[])[3]).toBe('Mejor llego a las 6')
    await m.actuar(enviar)
    expect(frases.at(-1)).toBe('Va a enviar lo que está escrito en Chat de prueba («Chat con Ana»)')
  })
  it('si después de escribir pasó otra cosa ahí, no cita un mensaje que quizá ya no es el que sale', async () => {
    for (const otra of [{ accion: 'click', ref: 'e9', ventana: 7 }, { accion: 'click', ref: 'e9' }, { accion: 'tecla', tecla: 'v', modificadores: ['cmd'], ventana: 7 }] as PedidoActuar[]) {
      const m = manos()
      await m.actuar({ accion: 'escribir', ref: 'e3', ventana: 7, app: 'Chat de prueba', texto: 'mensaje viejo' })
      expect(await m.actuar({ app: 'Chat de prueba', ...otra })).toMatchObject({ ok: true })
      await m.actuar(enviar)
      expect(frases.at(-1)).toBe('Va a enviar lo que está escrito en Chat de prueba («Chat con Ana»)')
    }
  })
  it('bajar por la conversación no cambia el mensaje, y un clic rechazado tampoco', async () => {
    const m = manos()
    await m.actuar({ accion: 'escribir', ref: 'e3', ventana: 7, app: 'Chat de prueba', texto: 'Mejor llego a las 6' })
    await m.actuar({ accion: 'scroll', ventana: 7, app: 'Chat de prueba' } as PedidoActuar)
    decision = 'rechazar'
    expect(await m.actuar(enviar)).toMatchObject({ ok: false })
    decision = 'permitir'
    await m.actuar(enviar)
    expect(frases.at(-1)).toMatch(/Mejor llego a las 6/)
  })
  it('lo escrito en otra ventana no se presenta como el mensaje', async () => {
    const m = manos()
    await m.actuar({ accion: 'escribir', ref: 'e3', ventana: 8, app: 'Chat de prueba', texto: 'otra cosa' })
    await m.actuar(enviar)
    expect(frases.at(-1)).not.toMatch(/otra cosa/)
  })
  it('borrar, publicar y en inglés', () => {
    const f = (categoria: string, partes: unknown[]) => { const p = pedidoManos({ herramienta: 'manos:click', categoria, partes, ventana: '' }); return 'frase' in p ? p.frase : null }
    expect(f('borrar', ['Notas', 'button «Eliminar»', 'Eliminar', null, null])).toBe('Va a borrar en Notas, con «Eliminar»')
    expect(f('publicar', ['X', 'm', 'Post', 'Hola', null])).toBe('Va a publicar esto en X: «Hola»')
    fijarIdiomaPrueba('en')
    try { expect(f('enviar', ['WhatsApp', 'm', 'Send', 'Hi', null])).toBe('About to send this message in WhatsApp: «Hi»') } finally { fijarIdiomaPrueba('es') }
  })
})
