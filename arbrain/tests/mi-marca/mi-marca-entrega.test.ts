// Capa de entrega: el nombre del sistema y el del asistente como ajuste de `<cerebro>/mi-marca/marca.json`
// (lib/mi-marca-texto.ts, lib/mi-marca.ts y /api/mi-marca/manifest). Carpetas temporales.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { conAgentes, conAsistente, conMarca, conNombres, esTextoLegal, nombreSuelto } from '../../src/lib/mi-marca-texto'
import { fijarIdiomaPrueba } from '../../src/shared/i18n/tr'
import { AGENTES, OFICIOS, bautizarAgentes, contextoDeAgente, nombresDeAgentes } from '../../src/features/live/agents'
import { tituloDeMarca as tituloConMarca } from '../../src/lib/mi-marca-texto'
import { leerMiMarca } from '../../src/lib/mi-marca'
import { conFabrica } from '../../src/lib/neurona-fabrica'
import { apiPermitidaEnCliente } from '../../src/lib/edicion'
import { decidirCliente } from '../../src/lib/proxy-cliente'

const N = 'Neurona'
const F = 'tu cerebro'

function cerebro(archivos: Record<string, string | Buffer> = {}) {
  const home = mkdtempSync(join(tmpdir(), 'mi-marca-entrega-'))
  mkdirSync(join(home, 'mi-marca'), { recursive: true })
  for (const [rel, c] of Object.entries(archivos)) writeFileSync(join(home, 'mi-marca', rel), c)
  return home
}

async function conCliente<T>(home: string, f: () => Promise<T>): Promise<T> {
  const antes = { e: process.env.ARBRAIN_EDICION, h: process.env.ARBRAIN_HOME }
  process.env.ARBRAIN_EDICION = 'cliente'
  process.env.ARBRAIN_HOME = home
  try { return await f() } finally {
    if (antes.e === undefined) delete process.env.ARBRAIN_EDICION; else process.env.ARBRAIN_EDICION = antes.e
    if (antes.h === undefined) delete process.env.ARBRAIN_HOME; else process.env.ARBRAIN_HOME = antes.h
  }
}

test('nombre propio: cambia el nombre en los textos y ajusta los artículos', () => {
  assert.equal(conMarca('Bienvenido a Arbrain', N), 'Bienvenido a Neurona')
  assert.equal(conMarca('¿Dónde vive tu Arbrain?', N), '¿Dónde vive tu Neurona?')
  assert.equal(conMarca('Arbrain tuvo un problema.', N), 'Neurona tuvo un problema.')
  assert.equal(conMarca('No existe · Arbrain', N), 'No existe · Neurona')
  assert.equal(conMarca('apaga el Arbrain que corre', N), 'apaga Neurona que corre')
  assert.equal(conMarca('la versión del Arbrain', N), 'la versión de Neurona')
  assert.equal(conMarca('ve al Arbrain', N), 've a Neurona')
  assert.equal(conMarca('sigue un Arbrain viejo', N), 'sigue una copia de Neurona viejo')
})

test('frase («tu cerebro»): mayúscula al inicio de la oración y sin repetir el posesivo', () => {
  assert.equal(conMarca('Bienvenido a Arbrain', F), 'Bienvenido a tu cerebro')
  assert.equal(conMarca('¿Dónde vive tu Arbrain?', F), '¿Dónde vive tu cerebro?')
  assert.equal(conMarca('Tu Arbrain', F), 'Tu cerebro')
  assert.equal(conMarca('Así queda mi Arbrain', F), 'Así queda mi cerebro')
  assert.equal(conMarca('Arbrain tuvo un problema. Arbrain ya volvió.', F), 'Tu cerebro tuvo un problema. Tu cerebro ya volvió.')
  assert.equal(conMarca('No existe · Arbrain', F), 'No existe · Tu cerebro')
  assert.equal(conMarca('¿Arbrain no abre?', F), '¿Tu cerebro no abre?')
  assert.equal(conMarca('Si Arbrain no abre, reinicia', F), 'Si tu cerebro no abre, reinicia')
  assert.equal(conMarca('apaga el Arbrain que corre', F), 'apaga tu cerebro que corre')
  assert.equal(conMarca('El Arbrain se actualizó', F), 'Tu cerebro se actualizó')
  assert.equal(conMarca('la versión del Arbrain', F), 'la versión de tu cerebro')
  assert.equal(conMarca('ve al Arbrain', F), 've a tu cerebro')
})

test('no toca lo que dejaría de ser cierto, ni crece si el nombre trae la palabra', () => {
  for (const nombre of [N, F]) {
    for (const t of ['~/Arbrain/entregas/a.pdf', '/Applications/Arbrain.app', 'Arbrain.app', 'abre tu carpeta Arbrain', 'el Acompañamiento Arbrain', 'https://arbrain.ai', 'ArbrainMark', 'sin la palabra']) {
      assert.equal(conMarca(t, nombre), t)
    }
  }
  assert.equal(conMarca('Bienvenido a Arbrain', 'Arbrain Pro'), 'Bienvenido a Arbrain')
  assert.equal(conAsistente('Habla con Levy', 'Levy 2'), 'Habla con Levy')
})

test('la app de manos se nombra como en la Mac: «Neurona Manos», con cualquier nombre del sistema', () => {
  const permiso = 'La primera vez, macOS te pide dos permisos para «ArbrainManos»: Accesibilidad y Grabación de pantalla.'
  assert.equal(conMarca(permiso, N, 'es'), 'La primera vez, macOS te pide dos permisos para «Neurona Manos»: Accesibilidad y Grabación de pantalla.')
  assert.equal(conMarca(permiso, 'Casa Coral', 'es'), 'La primera vez, macOS te pide dos permisos para «Neurona Manos»: Accesibilidad y Grabación de pantalla.')
  assert.equal(conMarca('Arbrain no lo usa: computer use lo pide a nombre de «ArbrainManos».', F, 'es'), 'Tu cerebro no lo usa: computer use lo pide a nombre de «Neurona Manos».')
  assert.equal(conMarca('ArbrainManos 0.2.2 · Accesibilidad OK · Grabación de pantalla OK', N, 'es'), 'Neurona Manos 0.2.2 · Accesibilidad OK · Grabación de pantalla OK')
})

test('asistente: nombre propio tal cual; «tu asistente» como frase', () => {
  assert.equal(conAsistente('Hablar con Levy', 'Luna'), 'Hablar con Luna')
  assert.equal(conAsistente('Levy terminó tu respuesta', 'Luna'), 'Luna terminó tu respuesta')
  assert.equal(conAsistente('Hablar con Levy', 'tu asistente'), 'Hablar con tu asistente')
  assert.equal(conAsistente('Levy terminó tu respuesta', 'tu asistente'), 'Tu asistente terminó tu respuesta')
  assert.equal(conAsistente('tu Levy, tu día y tu plan', 'tu asistente'), 'tu asistente, tu día y tu plan')
  assert.equal(conAsistente('Listo. Levy sigue a la mano', 'tu asistente'), 'Listo. Tu asistente sigue a la mano')
  for (const t of ['/levy.png', 'LevyFace', 'data-levy-face', 'Levy.app']) assert.equal(conAsistente(t, 'Luna'), t)
  assert.equal(conNombres('Levy vive en tu Arbrain', { nombre: F, asistente: 'tu asistente' }), 'Tu asistente vive en tu cerebro')
  assert.equal(conNombres('Levy vive en tu Arbrain', { nombre: null, asistente: null }), 'Levy vive en tu Arbrain')
  assert.equal(conNombres('Levy vive en tu Arbrain', { nombre: N }), 'Levy vive en tu Neurona')
})

test('título de la ventana: nombre propio, frase y asistente', () => {
  assert.equal(tituloConMarca('Panel · Arbrain', 'Acme'), 'Panel · Acme')
  assert.equal(tituloConMarca('Tu Arbrain', 'Acme'), 'Acme')
  assert.equal(tituloConMarca('Tu Arbrain', F), 'Tu cerebro')
  assert.equal(tituloConMarca('Arbrain', F), 'Tu cerebro')
  assert.equal(tituloConMarca('Panel · Arbrain', F), 'Panel · Tu cerebro')
  assert.equal(tituloConMarca('Levy · Arbrain', F, 'tu asistente'), 'Tu asistente · Tu cerebro')
  assert.equal(tituloConMarca('Levy · Arbrain', null, 'Luna'), 'Luna · Arbrain')
  assert.equal(tituloConMarca('Panel · Arbrain', null), 'Panel · Arbrain')
})

test('el texto legal se reconoce entero y un trozo corto no', () => {
  const legales = 'Arbrain, Levy y sus logotipos son signos distintivos de Fulano.\nOtra línea.'
  assert.equal(esTextoLegal(' Arbrain, Levy y sus logotipos son signos distintivos de Fulano. ', legales), true)
  assert.equal(esTextoLegal('Arbrain', legales), false)
  assert.equal(esTextoLegal('Bienvenido a Arbrain', legales), false)
})

test('marca.json: el asistente y su foto solo vienen si existen', async () => {
  const lleno = join(cerebro({ 'marca.json': '{ "nombre": "tu cerebro", "asistente": " tu asistente " }', 'asistente.png': Buffer.from([0x89, 0x50]) }), 'mi-marca')
  assert.deepEqual(await leerMiMarca(lleno), { nombre: 'tu cerebro', logo: null, asistente: 'tu asistente', avatar: 'data:image/png;base64,iVA=' })
  assert.deepEqual(await leerMiMarca(join(cerebro({ 'marca.json': '{}' }), 'mi-marca')), { nombre: null, logo: null })
  assert.deepEqual(await leerMiMarca(join(cerebro({ 'marca.json': 'null' }), 'mi-marca')), { nombre: null, logo: null })
  assert.deepEqual(await leerMiMarca(join(cerebro({ 'marca.json': '{ "asistente": "<b>x" }' }), 'mi-marca')), { nombre: null, logo: null })
  const grande = join(cerebro({ 'asistente.png': Buffer.alloc(512 * 1024 + 1) }), 'mi-marca')
  assert.equal((await leerMiMarca(grande)).avatar, undefined)
})

test('manifiesto del teléfono: nombre, asistente y logo del dueño; sin marca, el de Neurona (A5)', async () => {
  assert.equal(apiPermitidaEnCliente('/api/mi-marca/manifest'), true)
  assert.deepEqual(decidirCliente('/api/mi-marca/manifest', false, true), { tipo: 'pasa' })
  const { GET } = await import('../../src/app/api/mi-marca/manifest/route')
  const frase = cerebro({ 'marca.json': '{ "nombre": "tu cerebro", "asistente": "tu asistente" }' })
  const a = await conCliente(frase, async () => (await GET()).json())
  assert.equal(a.name, 'Tu cerebro')
  assert.equal(a.short_name, 'Tu cerebro')
  assert.equal(JSON.stringify(a).includes('Arbrain'), false)
  assert.equal(JSON.stringify(a).includes('Levy'), false)
  assert.equal(a.shortcuts[0].name, 'Hablar con tu asistente')
  assert.equal(a.start_url, '/chat')
  assert.equal(a.icons.length, 3)
  const propio = cerebro({ 'marca.json': '{ "nombre": "Casa Coral", "asistente": "Coral" }', 'logo.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>' })
  const b = await conCliente(propio, async () => (await GET()).json())
  assert.equal(b.name, 'Casa Coral')
  assert.equal(b.shortcuts[0].name, 'Hablar con Coral')
  assert.equal(b.icons.length, 1)
  assert.match(b.icons[0].src, /^\/api\/mi-marca\/logo\?v=\d+$/)
  assert.equal(b.icons[0].sizes, 'any')
  assert.equal(b.icons[0].type, 'image/svg+xml')
  const c = await conCliente(cerebro(), async () => { const r = await GET(); return { tipo: r.headers.get('content-type'), m: await r.json() } })
  assert.equal(c.tipo, 'application/manifest+json')
  assert.equal(c.m.name, 'Neurona')
  assert.equal(c.m.short_name, 'Neurona')
  assert.equal(JSON.stringify(c.m).includes('Arbrain'), false)
  assert.equal(JSON.stringify(c.m).includes('Levy'), false)
  assert.equal(c.m.shortcuts[0].name, 'Hablar con tu asistente')
  assert.deepEqual(c.m.icons.map((i: { src: string }) => i.src), ['/neurona/icon-192.png', '/neurona/icon-512.png', '/neurona/icon-512-maskable.png'])
  assert.ok(c.m.icons.every((i: { src: string }) => existsSync(new URL(`../../public${i.src}`, import.meta.url))), 'los iconos de Neurona existen')
})

// Capa Neurona (A5): sin marca del dueño, la ventana, el manifiesto y los avisos salen como Neurona; lo del dueño gana.
test('marca de fábrica: Neurona y «tu asistente» en lo que falte, nunca encima de lo del dueño', () => {
  assert.deepEqual(conFabrica(null), { nombre: 'Neurona', logo: '/neurona/icon-512.png', asistente: 'tu asistente', avatar: '/neurona/icon-512.png' })
  assert.deepEqual(conFabrica({ nombre: null, logo: null }), { nombre: 'Neurona', logo: '/neurona/icon-512.png', asistente: 'tu asistente', avatar: '/neurona/icon-512.png' })
  assert.equal(conFabrica<{ nombre: string | null; logo: string | null; avatar?: string }>({ nombre: 'Casa Coral', logo: '/api/mi-marca/logo?v=1' }).avatar, '/api/mi-marca/logo?v=1', 'sin foto propia, la cara es su logo')
  const propia = { nombre: 'Casa Coral', logo: '/api/mi-marca/logo?v=1', asistente: 'Coral', avatar: 'data:x' }
  assert.deepEqual(conFabrica(propia), propia)
  const m = conFabrica(null)
  assert.equal(conNombres('Habla con Levy en tu Arbrain', m), 'Habla con tu asistente en tu Neurona')
  assert.equal(conNombres('Arbrain no pudo encenderse', m), 'Neurona no pudo encenderse')
  assert.equal(tituloConMarca('Chat · Arbrain', m.nombre, m.asistente), 'Chat · Neurona')
  assert.equal(tituloConMarca('Tu Arbrain', m.nombre, m.asistente), 'Neurona')
})

// Agentes por oficio (0004): los otros dos agentes nunca salen con su nombre de fábrica.
const DE_FABRICA = /Levy|Trinity|Sensei|YouTube|Arbrain/

test('agentes con marca.json vacío: salen por su oficio, también en lo que viaja al modelo', async () => {
  for (const json of ['{}', '{ "agentes": null }', '{ "agentes": "x" }', '{ "agentes": { "soporte": "<b>x", "tecnico": "" } }']) {
    const m = await leerMiMarca(join(cerebro({ 'marca.json': json }), 'mi-marca'))
    assert.equal(m.agentes, undefined, json)
    assert.deepEqual(nombresDeAgentes(m.agentes), { trinity: 'Soporte', sensei: 'Técnico' })
  }
  assert.deepEqual(nombresDeAgentes((await leerMiMarca(join(cerebro(), 'mi-marca'))).agentes), { trinity: 'Soporte', sensei: 'Técnico' })
  assert.deepEqual(OFICIOS, { trinity: 'Soporte', sensei: 'Técnico' })
  // De fábrica, sin que nadie llame a bautizarAgentes:
  assert.equal(AGENTES.trinity.nombre, 'Soporte')
  assert.equal(AGENTES.sensei.nombre, 'Técnico')
  assert.equal(AGENTES.trinity.saludo, 'Soporte, a tus órdenes')
  assert.equal(AGENTES.sensei.saludo, 'Técnico, listo')
  assert.match(contextoDeAgente('trinity')!, /la atiende ahora Soporte, otra cara de este mismo cerebro.*Responde como Soporte,/)
  assert.match(contextoDeAgente('sensei')!, /la atiende ahora Técnico, .*Responde como Técnico,/)
  for (const id of ['trinity', 'sensei'] as const) {
    const a = AGENTES[id]
    assert.equal(DE_FABRICA.test([a.nombre, a.rol, a.enfoque, a.saludo].join(' ')), false, id)
  }
})

test('agentes con marca.json lleno: salen con el nombre que les puso el dueño, y vuelven al oficio si lo quita', async () => {
  const m = await leerMiMarca(join(cerebro({ 'marca.json': '{ "nombre": "Casa Coral", "asistente": "Coral", "agentes": { "soporte": " Ana ", "tecnico": "Max" } }' }), 'mi-marca'))
  assert.deepEqual(m, { nombre: 'Casa Coral', logo: null, asistente: 'Coral', agentes: { soporte: 'Ana', tecnico: 'Max' } })
  assert.deepEqual(nombresDeAgentes(m.agentes), { trinity: 'Ana', sensei: 'Max' })
  try {
    bautizarAgentes(m.agentes)
    assert.equal(AGENTES.trinity.nombre, 'Ana')
    assert.equal(AGENTES.sensei.nombre, 'Max')
    assert.equal(AGENTES.trinity.saludo, 'Ana, a tus órdenes')
    assert.match(contextoDeAgente('trinity')!, /la atiende ahora Ana, .*Gmail, Calendario, Drive.*Responde como Ana,/)
    assert.match(contextoDeAgente('sensei')!, /la atiende ahora Max, .*código.*Responde como Max,/)
    assert.equal(/Soporte|Técnico/.test(contextoDeAgente('trinity')! + contextoDeAgente('sensei')!), false)
    assert.equal(contextoDeAgente('levy'), undefined)
    assert.equal(AGENTES.levy.nombre, 'Levy')
    // Uno solo bautizado: el otro sigue por su oficio.
    const uno = await leerMiMarca(join(cerebro({ 'marca.json': '{ "agentes": { "tecnico": "Max" } }' }), 'mi-marca'))
    assert.deepEqual(uno.agentes, { tecnico: 'Max' })
    bautizarAgentes(uno.agentes)
    assert.equal(AGENTES.trinity.nombre, 'Soporte')
    assert.equal(AGENTES.sensei.nombre, 'Max')
    // Un nombre con «$» no se interpreta como patrón de reemplazo.
    bautizarAgentes({ soporte: 'A$&B' })
    assert.match(contextoDeAgente('trinity')!, /Responde como A\$&B,/)
  } finally {
    bautizarAgentes(null)
  }
  assert.equal(AGENTES.trinity.nombre, 'Soporte')
  assert.match(contextoDeAgente('sensei')!, /la atiende ahora Técnico,/)
})

test('agentes en los textos de la ventana: los nombres de fábrica se cambian siempre', () => {
  const oficio = nombresDeAgentes(null)
  assert.equal(conAgentes('Trinity: Gmail, Calendario, Drive y Casa', oficio), 'Soporte: Gmail, Calendario, Drive y Casa')
  assert.equal(conAgentes('los agentes Levy, Trinity y Sensei con su cara', oficio), 'los agentes Levy, Soporte y Técnico con su cara')
  assert.equal(conAgentes('Mejora de Sensei', oficio), 'Mejora de Técnico')
  for (const t of ['/agentes-3d/trinity.jpg', 'autoresearch-sensei', 'Sensei.glb', 'sin nombres']) assert.equal(conAgentes(t, oficio), t)
  assert.equal(conNombres('Levy, Trinity y Sensei viven en tu Arbrain', { nombre: null, asistente: null }), 'Levy, Soporte y Técnico viven en tu Arbrain')
  assert.equal(conNombres('Levy, Trinity y Sensei viven en tu Arbrain', { nombre: F, asistente: 'Luna', agentes: { soporte: 'Ana', tecnico: 'Max' } }), 'Luna, Ana y Max viven en tu cerebro')
  assert.equal(conNombres('Trinity y Sensei', { nombre: N, agentes: { tecnico: 'Max' } }), 'Soporte y Max')
})

// La semilla en inglés (0009): con Ajustes › Idioma en English, la frase de un cerebro recién nacido se dice en inglés.
const SEMILLA = { nombre: 'tu cerebro', asistente: 'tu asistente' }
const PROPIA = { nombre: 'Casa Coral', asistente: 'Luna' }
const EN_INGLES: [string, string, string][] = [
  // texto de la fuente en inglés · con la semilla · con «Casa Coral|Luna»
  ['Talk to Levy in person', 'Talk to your assistant in person', 'Talk to Luna in person'],
  ['New chat with Levy', 'New chat with your assistant', 'New chat with Luna'],
  ['Levy handles it, along with restarts.', 'Your assistant handles it, along with restarts.', 'Luna handles it, along with restarts.'],
  ['Autonomous mode since 04:59 AM: Levy acts without asking you', 'Autonomous mode since 04:59 AM: Your assistant acts without asking you', 'Autonomous mode since 04:59 AM: Luna acts without asking you'],
  ['Your Arbrain', 'Your brain', 'Your Casa Coral'],
  ['It\u2019s called \u201cYour Arbrain\u201d', 'It\u2019s called \u201cYour brain\u201d', 'It\u2019s called \u201cYour Casa Coral\u201d'],
  ['stored in a private file in your Arbrain data folder', 'stored in a private file in your brain data folder', 'stored in a private file in your Casa Coral data folder'],
  ['This Arbrain doesn\u2019t have a virtual screen', 'This brain doesn\u2019t have a virtual screen', 'This Casa Coral doesn\u2019t have a virtual screen'],
  ['The Arbrain relay address is missing', 'The brain relay address is missing', 'The Casa Coral relay address is missing'],
  ['Levy works inside your Arbrain brain.', 'Your assistant works inside your brain.', 'Luna works inside your Casa Coral brain.'],
  ['It runs with your same Levy, your brain, and your tools', 'It runs with your same assistant, your brain, and your tools', 'It runs with your same Luna, your brain, and your tools'],
  ['The interface, dates, Levy\u2019s replies and his voice', 'The interface, dates, your assistant\u2019s replies and his voice', 'The interface, dates, Luna\u2019s replies and his voice'],
  ['Arbrain only uses them to talk to the model. Ask Levy.', 'Your brain only uses them to talk to the model. Ask your assistant.', 'Casa Coral only uses them to talk to the model. Ask Luna.'],
  ['Levy', 'Your assistant', 'Luna'],
  ['Your local Arbrain isn\u2019t running; open its own Arbrain tab for an Arbrain on your server', 'Your local brain isn\u2019t running; open its own brain tab for a brain on your server', 'Your local Casa Coral isn\u2019t running; open its own Casa Coral tab for an Casa Coral on your server'],
  ['Panel \u00b7 Arbrain', 'Panel \u00b7 Your brain', 'Panel \u00b7 Casa Coral'],
]

test('inglés con la semilla: «your brain» y «your assistant», sin mezclar idiomas ni repetir el posesivo', () => {
  for (const [fuente, semilla] of EN_INGLES) {
    const t = conNombres(fuente, SEMILLA, 'en')
    assert.equal(t, semilla)
    assert.doesNotMatch(t, /\btu (?:cerebro|asistente)\b|Arbrain|Levy/i)
    // La ventana vuelve a pasar la marca cada vez que cambia: la segunda pasada no mueve nada.
    assert.equal(conNombres(t, SEMILLA, 'en'), t)
  }
  assert.equal(nombreSuelto('tu cerebro', 'en'), 'Your brain')
  assert.equal(nombreSuelto('tu asistente', 'en'), 'Your assistant')
  fijarIdiomaPrueba('en')
  try {
    assert.equal(tituloConMarca('Your Arbrain', 'tu cerebro', 'tu asistente'), 'Your brain')
    assert.equal(tituloConMarca('Strategy \u00b7 Arbrain', 'tu cerebro', 'tu asistente'), 'Strategy \u00b7 Your brain')
    assert.equal(nombreSuelto('tu cerebro'), 'Your brain')
    assert.equal(conNombres('Ask Levy', SEMILLA), 'Ask your assistant')
  } finally { fijarIdiomaPrueba(null) }
})

test('inglés con la semilla: un texto que sigue en español conserva la frase en español', () => {
  assert.equal(conNombres('Entra a tu Arbrain', SEMILLA, 'en'), 'Entra a tu cerebro')
  assert.equal(conNombres('Primero enciende \u00abLevy en el tel\u00e9fono\u00bb', SEMILLA, 'en'), 'Primero enciende \u00abtu asistente en el tel\u00e9fono\u00bb')
  assert.equal(conNombres('Levy act\u00faa sin pedir clic salvo las tres barreras.', SEMILLA, 'en'), 'Tu asistente act\u00faa sin pedir clic salvo las tres barreras.')
})

test('inglés con nombre propio y español con la semilla: todo sale igual que antes', () => {
  for (const [fuente, , propia] of EN_INGLES) {
    assert.equal(conNombres(fuente, PROPIA, 'en'), propia)
    assert.equal(conNombres(fuente, PROPIA, 'en'), conNombres(fuente, PROPIA, 'es'))
  }
  assert.equal(nombreSuelto('Casa Coral', 'en'), 'Casa Coral')
  assert.equal(nombreSuelto('mi estudio', 'en'), 'Mi estudio')
  // Una frase que escribió el dueño no es la de la semilla: no se traduce.
  assert.equal(conNombres('Talk to Levy', { nombre: 'mi estudio', asistente: 'mi ayudante' }, 'en'), 'Talk to mi ayudante')
  for (const t of ['Bienvenido a Arbrain', '\u00bfD\u00f3nde vive tu Arbrain?', 'Habla con Levy', 'Levy ya termin\u00f3.']) {
    assert.equal(conNombres(t, SEMILLA, 'es'), conNombres(t, SEMILLA))
    assert.match(conNombres(t, SEMILLA, 'es'), /tu (?:cerebro|asistente)/i)
  }
})

test('manifiesto del teléfono en inglés: «Your brain» y el acceso directo traducido', async () => {
  const { GET } = await import('../../src/app/api/mi-marca/manifest/route')
  fijarIdiomaPrueba('en')
  try {
    const a = await conCliente(cerebro({ 'marca.json': '{ "nombre": "tu cerebro", "asistente": "tu asistente" }' }), async () => (await GET()).json())
    assert.equal(a.name, 'Your brain')
    assert.equal(a.short_name, 'Your brain')
    assert.deepEqual(a.shortcuts.map((s: { name: string }) => s.name), ['Talk to your assistant', 'Calendar'])
    assert.doesNotMatch(JSON.stringify(a), /Arbrain|Levy/)
    const b = await conCliente(cerebro({ 'marca.json': '{ "nombre": "Casa Coral", "asistente": "Luna" }' }), async () => (await GET()).json())
    assert.equal(b.name, 'Casa Coral')
    assert.equal(b.shortcuts[0].name, 'Talk to Luna')
  } finally { fijarIdiomaPrueba(null) }
})
