// El texto para pegar e INSTALAR.md de Neurona (pieza A6 de la revisión 360 local): se lee de corrido, apunta solo a
// neuronalabs-ai/neurona, es solo Mac, lleva a la comunidad y no se instala junto a otro cerebro.
//   node --test neurona/instalar.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const INSTALAR = readFileSync(join(RAIZ, 'INSTALAR.md'), 'utf8')
const GUIA = readFileSync(join(RAIZ, 'GUIA-INSTALACION.md'), 'utf8')
const PROMPT = 'Instala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'
const COMUNIDAD = 'https://comunidad.neuronalabs.ai'
const PERMITIDAS = [
  /^https:\/\/github\.com\/neuronalabs-ai\/neurona(\.git|\/blob\/main\/INSTALAR\.md)?$/,
  /^https:\/\/raw\.githubusercontent\.com\/neuronalabs-ai\/neurona\/main\/INSTALAR\.md$/,
  /^https:\/\/claude\.ai\/download$/,
  /^https:\/\/comunidad\.neuronalabs\.ai$/,
]
const urls = (t) => (t.match(/https?:\/\/[^\s`)>»"']+/g) ?? []).map((u) => u.replace(/[.,;:]+$/, ''))
const persona = INSTALAR.slice(0, INSTALAR.indexOf('\n---\n'))
const bloque = (titulo) => {
  const s = INSTALAR.slice(INSTALAR.indexOf(titulo))
  return /```bash\n([\s\S]*?)\n```/.exec(s)[1]
}

test('el texto para pegar está en INSTALAR.md y en la guía, y cada dirección es nuestra o de las permitidas', () => {
  assert.ok(INSTALAR.includes(`> ${PROMPT}`))
  assert.ok(GUIA.includes(PROMPT))
  for (const [nombre, t] of [['INSTALAR.md', INSTALAR], ['GUIA-INSTALACION.md', GUIA]]) {
    for (const u of urls(t)) assert.ok(PERMITIDAS.some((re) => re.test(u)), `${nombre}: dirección ajena ${u}`)
    assert.doesNotMatch(t, /arbrain-ai|arbrain\.ai|INSTALAR-NUBE|TELEFONO\.md/i, nombre)
  }
})

test('no nombra al autor original, su asistente ni otros sistemas; la voz es solo de Mac', () => {
  for (const [nombre, t] of [['INSTALAR.md', INSTALAR], ['GUIA-INSTALACION.md', GUIA]]) {
    assert.doesNotMatch(t, /\bLevy\b|\bDaniel\b|\bDani\b/, nombre) // el remoto interno se llama «dani», en minúsculas
    assert.doesNotMatch(t, /windows|linux|\bwsl\b|winget|powershell|groq/i, nombre)
    // «Arbrain» solo como nombre interno de carpeta, rama, app ajena o servicio (no se le dice a la persona).
    const sinInternos = t.replace(/~\/Arbrain[\w/.-]*|\$HOME\/Arbrain[\w/.-]*|Arbrain-respaldos|\/Applications\/Arbrain\.app|ai\.arbrain\.\*|`Arbrain`|~\/\.arbrain|~\/\.config\/arbrain[\w/.-]*|arbrain-instalar\.sh/g, '')
    assert.doesNotMatch(sinInternos, /Arbrain/, `${nombre}: «Arbrain» fuera de un nombre interno`)
  }
  assert.doesNotMatch(persona, /Arbrain|arbrain/, 'la parte de la persona no dice «Arbrain» ni una ruta interna')
  assert.doesNotMatch(GUIA, /Arbrain|arbrain/, 'la guía de la persona no dice «Arbrain»')
})

test('pide Mac con chip Apple y macOS 15, y la bienvenida lleva a la comunidad', () => {
  assert.match(persona, /Mac con chip Apple \(M1 o más nueva\) y macOS 15/)
  const bienvenida = /[Dd]ale la bienvenida[\s\S]*?```text\n([\s\S]*?)\n```/.exec(INSTALAR)?.[1] ?? ''
  assert.match(bienvenida, /^Bienvenido a Neurona\./)
  assert.ok(bienvenida.includes(COMUNIDAD), 'la bienvenida trae el enlace a la comunidad')
  assert.ok(GUIA.includes('comunidad.neuronalabs.ai'))
  assert.ok(persona.includes('comunidad'))
})

test('la bienvenida presenta a Nuri en español y en inglés, y la instalación no ofrece respaldo en GitHub', () => {
  const final = INSTALAR.slice(INSTALAR.indexOf('## Al terminar'), INSTALAR.indexOf('## Si algo falla'))
  const textos = [...final.matchAll(/```text\n([\s\S]*?)\n```/g)].map((m) => m[1])
  const es = textos.find((t) => t.startsWith('Bienvenido a Neurona.'))
  const en = textos.find((t) => t.startsWith('Welcome to Neurona.'))
  assert.ok(es && en, 'hay bienvenida en español y en inglés')
  for (const t of [es, en]) {
    assert.match(t, /\bNuri\b/)
    assert.ok(t.includes(COMUNIDAD))
    assert.doesNotMatch(t, /Levy/)
  }
  assert.match(en, /Settings › Language/)
  assert.match(INSTALAR, /su idioma/)
  // Decisión del 2-dic: el respaldo en su GitHub es una clase opcional de la comunidad, nunca parte de instalar.
  assert.doesNotMatch(final, /GitHub|repositorio privado|respaldo en (tu|su) GitHub/i)
  assert.doesNotMatch(INSTALAR, /iniciar sesión en su navegador \(Claude o GitHub\)/)
})

test('los respaldos van a ~/Neurona-respaldos, como en el desinstalador (26.12.2)', () => {
  assert.doesNotMatch(INSTALAR, /Arbrain-respaldos/)
  assert.match(bloque('**Respaldo primero:**'), /^RESPALDO="\$HOME\/Neurona-respaldos\//)
  const final = INSTALAR.slice(INSTALAR.indexOf('## Al terminar'), INSTALAR.indexOf('## Si algo falla'))
  assert.match(final, /respaldo en <su carpeta en ~\/Neurona-respaldos/)
  const desinstalar = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/desinstalar.sh'), 'utf8')
  assert.match(desinstalar, /R="\$HOME\/Neurona-respaldos\//)
})

test('PASO 2: el bloque que corre el ensayo C2 y las dos copias del ancla que escribe poner-llaves', () => {
  const p2 = bloque('## PASO 2 ')
  assert.ok(p2.includes('bash "$S" "$D" $OPC'), 'el ensayo sustituye esta línea literal')
  assert.match(p2, /git clone -q --origin dani https:\/\/github\.com\/neuronalabs-ai\/neurona\.git/)
  assert.match(p2, /git show "\$V:arbrain\/scripts\/instalar\/instalar\.sh"/)
  assert.match(p2, /verify-tag "\$V"/)
  assert.equal([...INSTALAR.matchAll(/<<'LLAVES'\n[\s\S]*?\nLLAVES\n/g)].length, 2, 'poner-llaves y el candado esperan 2 bloques')
  assert.ok(!INSTALAR.includes('.config/arbrain/firmas-permitidas"'), 'el ancla vive en ~/.config/neurona')
})

/** Corre el bloque del PASO 1 con un HOME falso y devuelve sus líneas. */
function paso1(armar) {
  const home = mkdtempSync(join(tmpdir(), 'neurona-paso1-'))
  armar(home)
  const r = spawnSync('bash', ['-c', bloque('## PASO 1 ')], { env: { ...process.env, HOME: home }, encoding: 'utf8' })
  return r.stdout.trim().split('\n')
}
const repo = (home, url) => {
  mkdirSync(join(home, 'Arbrain'))
  spawnSync('git', ['init', '-q'], { cwd: join(home, 'Arbrain') })
  spawnSync('git', ['remote', 'add', 'dani', url], { cwd: join(home, 'Arbrain') })
}

test('PASO 1: distingue instalar, actualizar y otro cerebro', () => {
  assert.equal(paso1(() => {}).at(-1), 'NO_INSTALADO')
  assert.equal(paso1((h) => mkdirSync(join(h, 'Arbrain'))).at(-1), 'OTRA_CARPETA')
  assert.equal(paso1((h) => repo(h, 'https://github.com/neuronalabs-ai/neurona.git')).at(-1), 'https://github.com/neuronalabs-ai/neurona.git')
  assert.equal(paso1((h) => repo(h, 'https://github.com/arbrain-ai/arbrain.git')).at(-1), 'https://github.com/arbrain-ai/arbrain.git')
  const conAncla = paso1((h) => { mkdirSync(join(h, '.config', 'arbrain'), { recursive: true }); writeFileSync(join(h, '.config', 'arbrain', 'firmas-permitidas'), '') })
  assert.ok(conAncla.some((l) => l.startsWith('OTRO_CEREBRO ') && l.endsWith('/.config/arbrain/firmas-permitidas')), conAncla.join(' | '))
  const l = paso1(() => {})
  if (process.platform === 'darwin') {
    assert.equal(l[0], 'Darwin')
    assert.match(l[2], /^\d+(\.\d+)*$/, 'versión de macOS')
  }
})

test('la parte de la persona también va en inglés, con su mensaje para pegar', () => {
  assert.match(persona, /\*\*For the person \(English\)\.\*\*/)
  assert.ok(persona.includes('> Install Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'))
  assert.match(persona, /Apple silicon \(M1 or newer\) and macOS 15/)
  assert.ok(persona.includes('Uninstall Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'))
  const readme = readFileSync(join(RAIZ, 'README.md'), 'utf8')
  assert.ok(readme.includes(PROMPT) && readme.includes('Install Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'))
})

test('PASO 2 pasa el idioma de la persona al instalador (es por defecto; en si habla inglés)', () => {
  const p2 = bloque('## PASO 2 ')
  assert.match(p2, /^D=~\/Arbrain; OPC="--idioma=es"$/m)
  assert.match(INSTALAR, /`OPC="--idioma=en"`/)
  const en = /If they speak English:[\s\S]*?```text\n([\s\S]*?)\n```/.exec(INSTALAR)[1]
  assert.match(en, /already in English/)
})

/** Corre el paso 2b de instalar.sh (su idioma) con un HOME falso, desde la raíz del repo. */
function pasoIdioma(home, idioma) {
  const sh = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/instalar.sh'), 'utf8')
  const b = /\n(if \[ -n "\$IDIOMA" \]; then\n[\s\S]*?\nfi)\n/.exec(sh)[1]
  return spawnSync('bash', ['-c', `fase() { echo "FASE $*"; }; IDIOMA=${idioma}\n${b}`], { cwd: RAIZ, env: { ...process.env, HOME: home, ARBRAIN_SERVIDOR_DATOS: '' }, encoding: 'utf8' })
}

test('instalar.sh --idioma=en escribe idioma.json donde lo leen la app, el agente y la voz, sin pisar lo elegido', { skip: process.platform !== 'darwin' }, () => {
  const sh = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/instalar.sh'), 'utf8')
  assert.match(sh, /--idioma=es\|--idioma=en\) IDIOMA="\$\{a#--idioma=\}"/)
  const home = mkdtempSync(join(tmpdir(), 'neurona-idioma-'))
  const r = pasoIdioma(home, 'en')
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /FASE idioma en/)
  const archivo = join(home, 'Library', 'Application Support', 'ai.arbrain.servidor', 'daemon', 'config', 'idioma.json')
  assert.equal(JSON.parse(readFileSync(archivo, 'utf8')).idioma, 'en')
  writeFileSync(archivo, '{"idioma":"es"}\n')
  pasoIdioma(home, 'en')
  assert.equal(JSON.parse(readFileSync(archivo, 'utf8')).idioma, 'es', 'lo que eligió en Ajustes no se pisa')
})

test('SECURITY.md es de Neurona: reportes a neuronalabs-ai y las huellas del sello, nunca las del autor', async () => {
  const seg = readFileSync(join(RAIZ, '.github/SECURITY.md'), 'utf8')
  assert.ok(seg.includes('https://github.com/neuronalabs-ai/neurona/security/advisories/new'))
  assert.doesNotMatch(seg, /arbrain-ai|arbrain\.ai|\bDani(el)?\b|git fetch dani/)
  const { estado, HUELLAS_AJENAS } = await import('./sello/poner-llaves.mjs')
  const { enSeguridad } = estado()
  assert.equal(enSeguridad?.length, 2, 'publicación y reserva')
  for (const h of enSeguridad) assert.ok(!HUELLAS_AJENAS.has(h), `huella del autor en SECURITY.md: ${h}`)
})

/** Un paso de instalar.sh (de su encabezado «── N.» al siguiente), para correrlo solo con un HOME y una copia falsos. */
function pasoInstalar(n) {
  const sh = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/instalar.sh'), 'utf8')
  const desde = sh.indexOf(`# ── ${n}. `)
  const hasta = sh.indexOf(`# ── ${n + 1}. `)
  assert.ok(desde > 0 && hasta > desde, `no encontré el paso ${n} de instalar.sh`)
  return sh.slice(desde, hasta)
}
const PRELUDIO = 'fase() { echo "FASE $*"; }; di() { printf "· %s\\n" "$*"; }; '

test('26.12.4 · paso 6: si el motor tiene tomado el índice de git, la semilla espera y queda guardada', () => {
  const d = mkdtempSync(join(tmpdir(), 'neurona-semilla-'))
  const g = (...a) => spawnSync('git', a, { cwd: d, encoding: 'utf8' })
  g('init', '-q'); g('config', 'user.name', 'Prueba'); g('config', 'user.email', 'prueba@ejemplo.invalid')
  writeFileSync(join(d, 'VERSION'), '26.12.4\n'); g('add', '-A'); g('commit', '-qm', 'base')
  mkdirSync(join(d, 'arbrain', 'cerebro'), { recursive: true })
  // La semilla de mentira: agrega 3 archivos de su capa (como sembrar.py, que solo agrega lo que falta).
  writeFileSync(join(d, 'arbrain', 'cerebro', 'sembrar.py'), 'import os\nfor n in ("a", "b", "c"):\n    open(os.path.join("capa-" + n + ".md"), "w").write(n)\n')
  // El motor recién arrancado: tiene .git/index.lock 2 s (lo que pasó en 2 de 3 instalaciones del 2-dic).
  const guion = `${PRELUDIO}ARB=${JSON.stringify(d)}; V=26.12.4; PY=python3
touch .git/index.lock; ( sleep 2; rm -f .git/index.lock ) &
${pasoInstalar(6)}
wait`
  const r = spawnSync('bash', ['-c', guion], { cwd: d, encoding: 'utf8' })
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /FASE semilla/)
  assert.equal(g('log', '-1', '--format=%s').stdout.trim(), 'Mi capa: semilla de la versión 26.12.4', r.stdout + r.stderr)
  assert.equal(g('status', '--short').stdout.trim(), '', 'no quedan cambios sin guardar')
})

/** Corre el paso 10 (la app) con una copia de mentira: escritorio.mjs y servidor.mjs solo anotan que los llamaron. */
function pasoApp({ marca, appExiste }) {
  const h = mkdtempSync(join(tmpdir(), 'neurona-app-'))
  const d = join(h, 'Arbrain'); const arb = join(h, '.arbrain')
  mkdirSync(join(d, 'arbrain', 'scripts'), { recursive: true }); mkdirSync(arb)
  const log = join(h, 'llamadas.log')
  for (const n of ['escritorio', 'servidor']) {
    writeFileSync(join(d, 'arbrain', 'scripts', `${n}.mjs`), `import { appendFileSync } from 'node:fs'\nappendFileSync(${JSON.stringify(log)}, '${n} ' + process.argv.slice(2).join(' ') + '\\n')`)
  }
  if (marca) writeFileSync(join(arb, 'instalado-26.12.4'), `${marca}\n`)
  const app = join(h, 'Applications', 'Neurona.app')
  mkdirSync(join(h, '.config', 'arbrain'), { recursive: true })
  writeFileSync(join(h, '.config', 'arbrain', 'escritorio.json'), JSON.stringify({ app }))
  if (appExiste) mkdirSync(app, { recursive: true })
  const r = spawnSync('bash', ['-c', `${PRELUDIO}ARB=${JSON.stringify(arb)}; V=26.12.4; APP_VIEJA=""\n${pasoInstalar(10)}`],
    { cwd: d, encoding: 'utf8', env: { ...process.env, HOME: h, ARBRAIN_INSTALAR_APP_SIN_ABRIR: '1' } })
  const llamadas = (() => { try { return readFileSync(log, 'utf8') } catch { return '' } })()
  return { r, llamadas }
}

test('26.12.4 · paso 10: tras desinstalar (marca vieja, sin app) vuelve a instalar la app; con la app en su lugar, no', () => {
  const sinApp = pasoApp({ marca: 'instalada', appExiste: false })
  assert.equal(sinApp.r.status, 0, sinApp.r.stdout + sinApp.r.stderr)
  assert.match(sinApp.llamadas, /^escritorio instalar/m, 'con la marca vieja y sin app, debe instalarla')
  const conApp = pasoApp({ marca: 'instalada', appExiste: true })
  assert.doesNotMatch(conApp.llamadas, /escritorio instalar/, 'con la app en su lugar no la vuelve a bajar')
  assert.match(conApp.r.stdout, /FASE app instalada/)
})
