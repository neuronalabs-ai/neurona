// 26.12.17 (ronda 9 de clientes de prueba, observaciones): en una casa en inglés las dos páginas que Neurona siembra en
// el lienzo salían en español; Nuri le dijo «Tranquilo» a Ana sin saber su género; y a la clienta que escribió de usted
// («Antes de contarle nada…») le dio el párrafo de privacidad de tú en su primer mensaje.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')
const DIR = 'arbrain/scripts/servidor/lienzos'

test('lienzos de inicio: cada uno trae su versión en inglés, sin español ni otra marca', () => {
  const archivos = readdirSync(new URL(`../../../${DIR}`, import.meta.url)).filter((f) => f.endsWith('.json'))
  assert.equal(archivos.length, 2)
  const nombres: string[] = []
  for (const f of archivos) {
    const p = JSON.parse(raiz(`${DIR}/${f}`))
    assert.ok(p.en?.nombre && p.en?.spec, `${f} sin «en»`)
    assert.equal(p.en.spec.title, p.en.nombre)
    assert.equal(p.en.regionId, undefined, 'la región es la misma en los dos idiomas')
    const en = JSON.stringify(p.en)
    for (const es of ['Semana', 'Objetivo', 'Meta de', 'Mes ', 'Revisión', 'Dile', 'agenda"']) assert.ok(!en.includes(es), `${f}: «${es}» en inglés`)
    // `textosAnteriores` no se pinta nunca: solo sirve para reconocer lo que sembró la 26.12.16 (que decía «Levy»).
    const { textosAnteriores, ...pintable } = p
    assert.ok(textosAnteriores === undefined || textosAnteriores.every((t: string) => !JSON.stringify(pintable).includes(t)), `${f}: un texto anterior se pinta`)
    assert.doesNotMatch(JSON.stringify(pintable), /Levy|Arbrain/)
    nombres.push(p.en.nombre)
  }
  assert.deepEqual(nombres.sort(), ['12-week calendar', 'My plan · month, week and day'])
})

test('lienzos de inicio: el servidor usa la versión en inglés en una casa en inglés', () => {
  const s = raiz('arbrain/scripts/servidor.mjs')
  assert.match(s, /if \(idioma\(\) === 'en' && p\.en\) p = \{ \.\.\.p, \.\.\.p\.en \}/)
})

test('el contrato: trato de usted aunque no diga «usted», y sin género hasta que lo diga', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.match(c, /usted todo el chat desde tu primera respuesta/)
  assert.match(c, /Te habla de usted aunque no escriba «usted» si te trata así/)
  assert.match(c, /ni «Tranquilo» ni «Tranquila» \(di «No te preocupes» o «No se preocupe»\)/)
  assert.match(c, /su nombre no basta/)
  assert.match(c, /si en ese mensaje te trata de usted, .*va el de usted, aunque sea su primer mensaje/)
})

// Ronda 10, intento 1: con el nombre de la bienvenida («Ana»), Nuri dijo «usted misma», «estacionada» y «juntas»; en
// inglés nombró «Activate» (el botón es «Turn on»); y ofreció quitar a mano nombres del diagnóstico.
test('la línea del nombre en su memoria recuerda que el nombre no dice su género', async () => {
  const { lineaNombre } = await import('../../src/features/primer-arranque/lib/nombre-memoria')
  const l = lineaNombre('Ana')
  assert.match(l, /^- Se llama Ana \(lo dio en la bienvenida de la app\)/)
  assert.match(l, /Su nombre no dice su género: mientras no lo diga, ninguna palabra con género sobre la persona/)
})

test('rutinas: los botones en inglés como se ven, sin «Activate»', () => {
  const m = sinSaltos(raiz('arbrain/cerebro/manuales/rutinas.md'))
  assert.match(m, /Taller › Rutinas = \*\*Workshop › Routines\*\* · Activar = \*\*Turn on\*\* · Probar una vez = \*\*Test once\*\*/)
  const en = JSON.parse(raiz('arbrain/server/src/i18n/en.json'))
  for (const [es, ing] of [['Activar', 'Turn on'], ['Probar una vez', 'Test once'], ['Probar ahora', 'Test now'], ['Pausar', 'Pause'], ['Reanudar', 'Resume'], ['Borrar', 'Delete'], ['Nuevo', 'New'], ['Taller', 'Workshop'], ['Rutinas', 'Routines']]) {
    assert.equal(en[es], ing, `en.json › ${es}`)
  }
})

test('diagnóstico: Nuri no limpia el archivo a mano', () => {
  assert.match(sinSaltos(raiz('.claude/skills/diagnostico/SKILL.md')), /No agregues ni quites tú nada del archivo, ni le ofrezcas «limpiarlo» a mano/)
})

// Ronda 10, intento 2 (C6·10): «tu memoria, tus notas, tu plan y tus conversaciones se guardan en un repositorio
// privado». El respaldo nunca sube el diario de conversaciones (respaldo.mjs lo saca del índice) ni las llaves.
test('respaldo en GitHub: el contrato y la skill dicen que las conversaciones y las llaves no viajan', () => {
  assert.match(sinSaltos(raiz('CLAUDE.md')), /Lleva su memoria, su retrato, su plan, sus notas y su diario, los datos de su negocio y sus skills; \*\*nunca sus conversaciones ni sus llaves\*\*/)
  const s = sinSaltos(raiz('.claude/skills/respaldo-github/SKILL.md'))
  assert.match(s, /\*\*sus conversaciones y sus llaves no viajan nunca\*\*/)
  assert.match(s, /nunca sus conversaciones ni sus llaves\)/)
  assert.doesNotMatch(s, /solo él lo ve/)
  assert.match(raiz('.claude/skills/respaldo-github/respaldo.mjs'), /'--cached', '--ignore-unmatch', '--', '\.claude\/daily'/)
})

// Ronda 10, intento 3 (C4·12): ante «creo que borré la carpeta de neurona del escritorio», Nuri corrió
// `ls -d "$HOME/…"; ls "$HOME/Desktop"`: tarjeta por solo mirar, con la ruta de la carpeta a la vista.
test('contrato: su carpeta o su Escritorio no se miran con comandos', () => {
  assert.match(sinSaltos(raiz('CLAUDE.md')), /¿Borró su carpeta de Neurona o algo de su Escritorio\? Si le estás contestando, su Neurona sigue en su lugar; léelo con Read \(tu memoria\) y no mires con comandos su Escritorio ni otras carpetas suyas/)
})
