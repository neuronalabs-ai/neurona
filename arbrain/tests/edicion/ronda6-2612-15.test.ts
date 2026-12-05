// 26.12.15 (ronda 6 de clientes de prueba, 4-dic-2026): N21 a N25, la parte de la web, del supervisor y de las skills.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { conMarcaVigente, fijarMarcaVigente } from '../../src/lib/marca-vigente'
import { pideLeerElComando } from '../../src/features/permisos/lib/confirmacion'
import { colaDeSalida, puertoOcupado, webEsNuestra } from '../../scripts/servidor/puerto-web.mjs'
import { estado as estadoGoogle, leerCuentas } from '../../../.claude/skills/google-workspace/estado.mjs'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')

test('N21 · si la frase dice que no reconoce el comando, la tarjeta abre el texto exacto', () => {
  const literal = 'command -v gog >/dev/null && gog auth list --check 2>&1 | head -5 || echo "SIN_GOG"'
  assert.equal(pideLeerElComando({ frase: 'Correr un comando que no reconozco: revisa el texto exacto antes de decidir', literal }), true)
  assert.equal(pideLeerElComando({ frase: 'Leer mis notas', literal: 'cat a.md' }), false)
  assert.match(fuente('src/features/chat/components/TarjetaComando.tsx'), /abierto=\{pideLeerElComando\(c\)\}/)
})

test('N23 · la notificación del navegador lleva el nombre del asistente, no «Levy»', () => {
  fijarMarcaVigente(null)
  assert.equal(conMarcaVigente('Levy espera tu clic'), 'Nuri espera tu clic')
  assert.doesNotMatch(conMarcaVigente('Arbrain quiere correr algo'), /Arbrain/)
  fijarMarcaVigente({ nombre: 'Clínica Sol', asistente: 'Sofía', agentes: {} } as never)
  assert.equal(conMarcaVigente('Levy espera tu clic'), 'Sofía espera tu clic')
  fijarMarcaVigente(null)
  const p = fuente('src/features/permisos/lib/pendientes.ts')
  assert.match(p, /new Notification\(conMarcaVigente\(/)
  assert.match(p, /body: conMarcaVigente\(/)
  assert.match(fuente('src/components/MiMarca.tsx'), /fijarMarcaVigente\(m\)/)
})

test('N25 · el supervisor solo da por buena SU web y cambia de puerto si el suyo está tomado', () => {
  assert.equal(puertoOcupado('Error: listen EADDRINUSE: address already in use 127.0.0.1:4312'), true)
  assert.equal(puertoOcupado('ready on 4312'), false)
  const ok = { status: 200, json: { build: 'x', instancia: 'abc' } }
  assert.equal(webEsNuestra(ok, { vivo: true, instancia: 'abc' }), true)
  assert.equal(webEsNuestra(ok, { vivo: true, instancia: 'otra' }), false, 'la web de otra instalación en ese puerto no cuenta')
  assert.equal(webEsNuestra(ok, { vivo: false, instancia: 'abc' }), false, 'nuestra web ya salió')
  assert.equal(webEsNuestra({ status: 200, json: { build: 'x' } }, { vivo: true, instancia: 'abc' }), true, 'una web anterior sin instancia: como antes')
  assert.equal(webEsNuestra({ status: 0 }, { vivo: true, instancia: 'abc' }), false)
  assert.equal(colaDeSalida('a'.repeat(10), 'b'.repeat(10), 12), 'aabbbbbbbbbb')
  const s = fuente('scripts/servidor.mjs')
  assert.match(s, /ARBRAIN_INSTANCIA: S\.instancia/)
  assert.match(s, /async function mudarWeb\(\)/)
  assert.match(s, /Arrancando \(pid \$\{ya\.pid\}\): la web todavía no contesta/)
  assert.match(fuente('src/app/api/version/route.ts'), /instancia: process\.env\.ARBRAIN_INSTANCIA/)
})

test('N22 · el estado de Google: qué hay, sin llaves, y sin armar comandos', () => {
  assert.deepEqual(estadoGoogle({ rutas: ['/no/existe/gog'] }), { ESTADO: 'SIN_GOG', CUENTAS: 0, SIGUIENTE: 'clase-8' })
  const conSalida = (stdout: string, status = 0) => estadoGoogle({ rutas: [process.execPath], correr: () => ({ status, stdout }) as never })
  assert.equal(conSalida('{"accounts":[]}').ESTADO, 'SIN_CUENTAS')
  const c: Record<string, unknown> = conSalida(JSON.stringify({ accounts: [{ email: 'ana@ejemplo.com', valid: true, scopes: ['x'], access_token: 'ya29.secreto' }] }))
  assert.equal(c.ESTADO, 'CONECTADO')
  assert.equal(c.CUENTA_1, 'ana@ejemplo.com|valida')
  assert.doesNotMatch(JSON.stringify(c), /ya29|secreto/)
  assert.equal(conSalida(JSON.stringify({ accounts: [{ email: 'ana@ejemplo.com', valid: false, error: 'invalid_grant' }] })).ESTADO, 'REVISAR')
  assert.equal(conSalida('', 1).ESTADO, 'REVISAR')
  assert.equal(leerCuentas('no es json'), null)
  const skill = fuente('../.claude/skills/google-workspace/SKILL.md')
  assert.match(skill, /node \.claude\/skills\/google-workspace\/estado\.mjs/)
  assert.match(fuente('cerebro/manuales/google-calendar-gmail.md'), /Nunca armes tus propios comandos para ver si hay `gog`/)
  const clase = fuente('../.claude/skills/clase/SKILL.md')
  assert.match(clase, /no corras `comprobar` al empezar/)
  // Ronda 7, intento 1: buscó cuántos pasos tiene la clase 2 con `node -e` sobre clases.json (una tarjeta sin cambiar nada).
  assert.match(clase, /Te la doy de un paso a la vez/)
  assert.match(clase, /nunca con un\ncomando \(`node -e`, `cat`, `python3`\)/)
})
