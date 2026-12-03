// 26.12.12 (prueba de cliente, 3-dic-2026): hallazgos 18, 20, 21 y 25.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { esBorradorDeTareaVacio, sinDraftEnUrl } from '../../src/features/chat/lib/borrador-tarea'
import { PLAZO_PRUEBA_MS, probarConTope } from '../../src/features/primer-arranque/lib/llaves'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')

test('18 y 25: «Crea una tarea:» suelto se reconoce (es/en) y el ?draft= se consume de la dirección', () => {
  assert.equal(esBorradorDeTareaVacio('Crea una tarea: '), true)
  assert.equal(esBorradorDeTareaVacio('Create a task: '), true)
  assert.equal(esBorradorDeTareaVacio('Crea una tarea: comprar pan'), false)
  assert.equal(esBorradorDeTareaVacio(''), false)
  assert.equal(sinDraftEnUrl('http://127.0.0.1:3300/chat?draft=Crea%20una%20tarea%3A%20'), '/chat')
  assert.equal(sinDraftEnUrl('http://127.0.0.1:3300/chat?c=1&draft=x#fin'), '/chat?c=1#fin')
  assert.equal(sinDraftEnUrl('http://127.0.0.1:3300/chat'), null)
  const panel = fuente('src/features/chat/components/ChatPanel.tsx')
  assert.match(panel, /sinDraftEnUrl\(window\.location\.href\)/)
  assert.match(panel, /debeVaciarseAlAbrir\(input, composerKey/)
  // La «c» suelta no abre el chat con el borrador en la edición cliente; los botones lo piden traducido.
  assert.match(fuente('src/shared/hooks/useGlobalShortcuts.ts'), /case 'c':[\s\S]{0,400}!esEdicionCliente\(\)/)
  for (const f of ['src/features/tasks/components/KanbanBoard.tsx', 'src/features/tasks/components/ListView.tsx', 'src/features/search/components/SearchDialog.tsx']) {
    assert.doesNotMatch(fuente(f), /(askLevy|encodeURIComponent)\('Crea una tarea/, f)
  }
})

test('18: el menú nativo de la app de escritorio tiene su versión en inglés y sigue el idioma de Ajustes', () => {
  const main = fuente('escritorio/src/main.rs')
  for (const t of ['"Edit"', '"View"', '"Window"', '"Quit Neurona"']) assert.ok(main.includes(t), t)
  assert.match(main, /vigia_idioma/)
  assert.match(fuente('escritorio/src/servidor.rs'), /pub fn idioma\(cfg: &Config\)/)
})

test('20: en inglés Nuri es «she/her», nunca «he/him/his»', () => {
  const en = JSON.parse(fuente('server/src/i18n/en.json')) as Record<string, string>
  const malas = Object.entries(en).filter(([k, v]) => k.includes('Levy') && /\b(he|him|his|himself|he's|he'll)\b/i.test(v))
  assert.deepEqual(malas, [])
  assert.equal(en['La interfaz, las fechas, las respuestas de Levy y su voz. Language · Idioma.'], "The interface, dates, Levy's replies and her voice. Language · Idioma.")
})

test('21: «Probar conexión» siempre termina: si la prueba no vuelve, a los plazos dice que tardó demasiado', async () => {
  assert.ok(PLAZO_PRUEBA_MS <= 45_000)
  const colgada = () => new Promise<never>(() => {})
  const t0 = Date.now()
  const r = await probarConTope(50, { esperar: async () => null, probar: colgada })
  assert.equal(r.ok, false)
  assert.equal(r.code, 'tiempo')
  assert.ok(Date.now() - t0 < 1000)
  const bien = await probarConTope(1000, { esperar: async () => null, probar: async () => ({ ok: true, ms: 5 }) })
  assert.equal(bien.ok, true)
  // El daemon corta antes que Next (30 s): contesta «tardó demasiado» en vez de un corte sin explicación.
  assert.match(fuente('server/src/server.ts'), /probarLlave\(\{[^}]*timeoutMs: 25_000/)
  assert.match(fuente('src/features/primer-arranque/lib/llaves.ts'), /signal: AbortSignal\.timeout\(plazoMs\)/)
})
