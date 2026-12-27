// 26.12.17 (ronda 11, familia A): Nuri le nombró a una persona botones que no existen o con otro nombre («Activate»
// en vez de «Turn on», «Ajustes › Tu cerebro en el teléfono», «Privacidad y monitoreo»). Aquí, que cada botón que los
// manuales citan exista en la app con ese nombre, en español y en inglés (el diccionario es el de la app), y que cada
// «Ajustes › …» de lo que lee Nuri sea una sección real de la edición cliente.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = fileURLToPath(new URL('../../../', import.meta.url))
const raiz = (r: string) => readFileSync(join(RAIZ, r), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')
const en = JSON.parse(raiz('arbrain/server/src/i18n/en.json')) as Record<string, string>
const marca = (s: string) => s.replace(/Levy/g, 'Nuri').replace(/Arbrain/g, 'Neurona')
/** El inglés de la app para un texto español (con o sin el « · {n}» del contador). */
const ingles = (es: string) => {
  const k = Object.keys(en).find((x) => marca(x) === es || marca(x) === `${es} · {n}`)
  return k === undefined ? undefined : marca(en[k]).replace(/ · \{n\}$/, '')
}

// Los botones que nombran tu-neurona.md y las skills que guían en pantalla, con el inglés que dicen.
const BOTONES: Array<[string, string]> = [
  ['Mi Claude Code', 'My Claude Code'], ['En uso', 'In use'], ['Probar conexión', 'Test connection'],
  ['Iniciar sesión con Claude', 'Sign in with Claude'], ['Conectar con OpenRouter', 'Connect with OpenRouter'],
  ['Preguntar siempre', 'Always ask'], ['Automático en mi carpeta', 'Automatic in my folder'], ['Autónomo', 'Autonomous'],
  ['Carpetas a las que tu cerebro puede entrar', 'Folders your brain can access'], ['Pausar todo', 'Pause everything'],
  ['Lo que hizo Nuri', 'What Nuri did'], ['Tope de gasto', 'Spending cap'],
  ['Encender manos y ojos', 'Turn on computer use'], ['Permitido', 'Allowed'], ['Falta', 'Missing'],
  ['Dar permisos a Neurona Manos', 'Give permissions to Neurona Manos'], ['Ya los di: comprobar', 'I gave them: check'],
  ['Llave de Gemini', 'Gemini key'], ['Pegar la llave copiada', 'Paste the copied key'], ['Guardada', 'Saved'],
  ['Probar (pide el micrófono)', 'Test (asks for the microphone)'], ['Cómo te escucha', 'How it listens'], ['Colgar', 'Hang up'],
  ['Sí, enviarlo', 'Yes, send it'], ['Sí, borrar', 'Yes, delete'], ['Sí, publicarlo', 'Yes, publish it'], ['Sí, pagar', 'Yes, pay'],
  ['Permitir esta acción', 'Allow this action'],
  ['Saltar el recorrido', 'Skip the tour'], ['Retomar el recorrido', 'Resume the tour'], ['Siguiente', 'Next'],
  ['Muéstramelo', 'Show me'], ['Pausar', 'Pause'], ['Ver las novedades', "See what's new"],
  ['Encender', 'Turn on'], ['Apagar', 'Turn off'], ['Código para entrar', 'Sign-in code'],
  ['Otra forma: por tu red privada de Tailscale', 'Another way: over your private Tailscale network'],
  ['Activar notificaciones', 'Turn on notifications'], ['Enviarme una prueba', 'Send me a test'],
  ['Está apagada.', "It's off."], ['Falta tu llave de Gemini.', 'Your Gemini key is missing.'],
]

test('cada botón citado existe en la app con ese nombre y ese inglés', () => {
  const mal = BOTONES.filter(([es, eng]) => ingles(es) !== eng).map(([es, eng]) => `${es} → ${ingles(es) ?? '(no está)'} ≠ ${eng}`)
  assert.deepEqual(mal, [])
})

test('tu-neurona.md da cada botón con su inglés al lado', () => {
  const m = sinSaltos(raiz('arbrain/cerebro/manuales/tu-neurona.md'))
  for (const [es, eng] of BOTONES.filter(([es]) => !/^(Encender|Apagar|Otra forma|Está apagada|Falta tu llave)/.test(es))) {
    assert.ok(m.includes(`«${es}» (${eng}`) || (m.includes(`«${es}»`) && m.includes(eng)), `${es} (${eng})`)
  }
})

// Las secciones de Ajustes de la edición cliente (src/features/configuracion/secciones.ts, GRUPOS_CLIENTE).
const SECCIONES = ['Google', 'Llaves', 'Idioma', 'Voz en vivo', 'Voz', 'Sin filtro', 'Teléfono', 'Máquinas', 'Notificaciones',
  'Permisos y seguridad', 'Privacidad', 'Apariencia', 'Modelos', 'Panel', 'Atajos', 'Mejoras', 'Esta computadora']

test('las secciones de la lista existen en la app', () => {
  const s = raiz('arbrain/src/features/configuracion/secciones.ts')
  for (const n of SECCIONES) assert.ok(s.includes(`trMarca('${n}')`), n)
})

/** Lo que lee Nuri: contrato, guías de la raíz, manuales y skills. */
function documentos(): string[] {
  const out = ['CLAUDE.md', 'TELEFONO.md', 'INSTALAR-NUBE.md']
  const ir = (d: string) => {
    for (const x of readdirSync(join(RAIZ, d))) {
      const r = `${d}/${x}`
      if (statSync(join(RAIZ, r)).isDirectory()) ir(r)
      else if (x.endsWith('.md')) out.push(r)
    }
  }
  ir('arbrain/cerebro/manuales')
  ir('.claude/skills')
  return out
}

// Ajustes de otras apps (iPhone, Todoist, Calendario de la Mac, Claude) y la frase que explica la forma.
const AJENOS = /Ajustes › (Apps|Calendario|Integraciones|Cuentas|Conectores|Sección)\b/

test('cada «Ajustes › …» que lee Nuri es una sección real (en el idioma de la app)', () => {
  const mal: string[] = []
  for (const f of documentos()) {
    const t = sinSaltos(raiz(f)).replace(/\*\*/g, '')
    for (const m of t.matchAll(/Ajustes › ([A-ZÁÉÍÓÚ][^›.,;:)»|]*)/g)) {
      if (AJENOS.test(m[0])) continue
      if (!SECCIONES.some((n) => m[1].startsWith(n))) mal.push(`${f}: ${m[0].slice(0, 60)}`)
    }
  }
  assert.deepEqual(mal, [])
})

// Ronda 11: Nuri leyó computer-use.md (sin inglés) y a una persona en inglés le dijo «Pause all» por «Pause everything».
// Cada documento que cita uno de estos botones trae también su nombre en inglés, para que nunca lo traduzca ella.
test('cada documento que cita un botón trae también su inglés', () => {
  const mal: string[] = []
  for (const f of documentos()) {
    const t = sinSaltos(raiz(f))
    for (const [es, eng] of BOTONES) if ((t.includes(`«${es}»`) || t.includes(`**${es}**`)) && !t.includes(eng)) mal.push(`${f}: ${es} (${eng})`)
  }
  assert.deepEqual(mal, [])
})

test('no vuelven los nombres viejos de secciones', () => {
  for (const f of documentos()) {
    const t = sinSaltos(raiz(f)).replace(/\*\*/g, '')
    assert.doesNotMatch(t, /Ajustes › (Tu cerebro en el teléfono|Privacidad y monitoreo|Manos y ojos|Computer use)/, f)
  }
  const tarjeta = raiz('arbrain/src/features/permisos/components/TarjetaPermisoApp.tsx')
  assert.doesNotMatch(tarjeta, /Ajustes › Manos y ojos/)
})
