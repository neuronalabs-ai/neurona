import { afterAll, beforeAll, expect, it } from 'vitest'
import { createServer, type Server } from 'node:net'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Una app de manos de mentira, sin Accesibilidad: la lista de ventanas sí, lo demás jamás debe llegarle.
const dir = mkdtempSync(join(tmpdir(), 'casa-ax-'))
const sock = join(dir, 's.sock')
const recibidos: string[] = []
let servidor: Server

beforeAll(async () => {
  process.env.ARBRAIN_EDICION = 'cliente'
  process.env.ARBRAIN_CONFIG_DIR = dir
  writeFileSync(join(dir, 'tok'), 'b'.repeat(64))
  servidor = createServer((c) => {
    let buf = ''
    c.on('data', (d) => {
      buf += d
      let i
      while ((i = buf.indexOf('\n')) >= 0) {
        const p = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1)
        recibidos.push(p.op)
        const r = p.op === 'salud' ? { accesibilidad: false, grabacion_pantalla: true } : p.op === 'ventanas' ? [{ id: 1, pid: 2, app: 'Editor de Texto' }] : {}
        c.write(JSON.stringify({ id: p.id, ok: true, r }) + '\n')
      }
    })
  })
  await new Promise<void>((ok) => servidor.listen(sock, ok))
})
afterAll(() => { servidor.close() })

it('sin Accesibilidad: la lista de ventanas sí; observar y escribir no llegan a la app y el error lo dice', async () => {
  const { ClienteCasa, SIN_ACCESIBILIDAD } = await import('./casa.js')
  const c = new ClienteCasa(sock, dir, 'prueba')
  const v = await c.llamar('ventanas', {})
  expect(v[0].app).toBe('Editor de Texto')
  await expect(c.llamar('actuar', { accion: 'escribir', texto: 'hola desde Nuri' })).rejects.toThrow(SIN_ACCESIBILIDAD)
  await expect(c.llamar('observar', { pid: 2 })).rejects.toThrow(/Accesibilidad/)
  expect(recibidos).not.toContain('actuar')
  expect(recibidos).not.toContain('observar')
  expect(recibidos.filter(o => o === 'pedir_permisos')).toHaveLength(1)
  c.cerrar()
})
