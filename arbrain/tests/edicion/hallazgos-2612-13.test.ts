// 26.12.13 (prueba de cliente con 26.12.12, 3-dic-2026): hallazgos 28 a 34.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { debeVaciarseAlAbrir, draftDeUrlSeUsa } from '../../src/features/chat/lib/borrador-tarea'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')
const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')

test('28: «Crea una tarea:» viejo se vacía en cada caja nueva; la excepción del ?draft= vale solo para su caja', () => {
  // Cuenta actualizada: el ?draft= viejo llegó a la caja A; las cajas siguientes (chat nuevo) se vacían.
  assert.equal(debeVaciarseAlAbrir('Crea una tarea: ', 'new', 'A'), true)
  assert.equal(debeVaciarseAlAbrir('Create a task: ', 'B', 'A'), true)
  assert.equal(debeVaciarseAlAbrir('Crea una tarea: ', 'A', 'A'), false)
  assert.equal(debeVaciarseAlAbrir('Crea una tarea: comprar pan', 'new', null), false)
  // En la edición cliente esa frase suelta en la dirección es vieja: no se pone.
  assert.equal(draftDeUrlSeUsa('Crea una tarea: ', true), false)
  assert.equal(draftDeUrlSeUsa('Crea una tarea: ', false), true)
  assert.equal(draftDeUrlSeUsa('Resume esto: ', true), true)
  const panel = fuente('src/features/chat/components/ChatPanel.tsx')
  assert.match(panel, /useRef<string \| null>\(null\)\n  const limpiadoRef/)
  assert.match(panel, /if \(claveDelDraft === composerKey\) draftDeUrlRef\.current = null/)
  assert.match(panel, /if \(!draftDeUrlSeUsa\(draft, EDICION_CLIENTE\)\) return/)
  assert.doesNotMatch(panel, /draftDeUrlRef\.current = true/)
})

test('29: la clase 5 dice que la contraseña de Google se escribe en Google, nunca en el chat', () => {
  const voz = raiz('.claude/skills/voz-en-vivo/SKILL.md')
  assert.match(voz, /la contraseña la escribes tú en la\npágina de Google, nunca en este chat/)
  assert.match(raiz('.claude/skills/clase/SKILL.md'), /la contraseña\n   la escribe ella en la página del servicio, nunca en el chat/)
})

test('30: Ajustes › Esta computadora se relee sola mientras falte un permiso (ligera, sin reiniciar las manos)', () => {
  const c = fuente('src/features/permisos/components/PermisosManos.tsx')
  assert.match(c, /export const RELEER_CADA_MS = 3_000/)
  assert.match(c, /setInterval\(\(\) => \{[\s\S]{0,160}releerCallado\(\)/)
  assert.match(c, /'\/api\/manos\/permisos\?ligero=1'/)
  assert.match(fuente('src/app/api/manos/permisos/route.ts'), /'\/manos\/permisos\?ligero=1'/)
  assert.match(fuente('server/src/server.ts'), /leerPermisosManos\(undefined, ligero \? \{ reiniciar: false \} : \{\}\)/)
})

test('31: Nuri lee los permisos con la herramienta `permisos`, nunca con manos sobre Configuración del Sistema', () => {
  assert.match(fuente('server/src/manos/freno-cliente.ts'), /'ventanas', 'permisos', 'verificar'/)
  assert.match(fuente('server/src/manos/herramientas.ts'), /case 'permisos': \{\n\s+const s = await manos\.salud\(\)/)
  assert.match(fuente('cerebro/manuales/computer-use.md'), /usa la herramienta `permisos` de las manos/)
  assert.match(raiz('CLAUDE.md'), /lo dice la herramienta `permisos`: nunca\n   abras ni observes Configuración del Sistema/)
})

test('33 y 34: con Chrome abierto, ventana aparte (sin extensión ni cerrar Chrome) y Nuri lo comprueba antes del plan A', () => {
  const voz = raiz('.claude/skills/voz-en-vivo/SKILL.md')
  assert.match(voz, /\*\*Antes de ofrecerlo, compruébalo\*\*/)
  assert.match(voz, /nunca le pidas cerrarlo ni instalar una extensión/)
  const manual = fuente('cerebro/manuales/computer-use.md')
  assert.match(manual, /\*\*Con tu Chrome abierto no hay que cerrarlo:\*\*/)
  assert.match(manual, /Nunca le pidas a la persona que instale o conecte una extensión de Neurona ni que cierre su Chrome/)
  assert.match(fuente('server/src/manos/navegador.ts'), /if \(corriendo && esEdicionCliente\(\)\) return navegarAparte/)
})
