// El texto para pegar e INSTALAR.md de Neurona (pieza A6 de la revisión 360 local): se lee de corrido, apunta solo a
// neuronalabs-ai/neurona, es solo Mac, lleva a la comunidad y no se instala junto a otro cerebro.
//   node --test neurona/instalar.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
// INSTALAR.md es solo para la persona (es + en); el guion que sigue Claude vive en neurona/GUION-INSTALAR.md
// (decisión de Fable · 26.12.5, E7 y D4). El mensaje que se pega no cambia: sigue apuntando a INSTALAR.md.
const INSTALAR = readFileSync(join(RAIZ, 'INSTALAR.md'), 'utf8')
const RUTA_GUION = join(RAIZ, 'neurona', 'GUION-INSTALAR.md')
const GUION = existsSync(RUTA_GUION) ? readFileSync(RUTA_GUION, 'utf8') : ''
const RAW_GUION = 'https://raw.githubusercontent.com/neuronalabs-ai/neurona/main/neurona/GUION-INSTALAR.md'
const GUIA = readFileSync(join(RAIZ, 'GUIA-INSTALACION.md'), 'utf8')
const PROMPT = 'Instala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'
const COMUNIDAD = 'https://comunidad.neuronalabs.ai'
const PERMITIDAS = [
  /^https:\/\/github\.com\/neuronalabs-ai\/neurona(\.git|\/blob\/main\/INSTALAR\.md)?$/,
  /^https:\/\/raw\.githubusercontent\.com\/neuronalabs-ai\/neurona\/main\/INSTALAR\.md$/,
  /^https:\/\/raw\.githubusercontent\.com\/neuronalabs-ai\/neurona\/main\/neurona\/GUION-INSTALAR\.md$/,
  /^https:\/\/claude\.ai\/download$/,
  /^https:\/\/comunidad\.neuronalabs\.ai$/,
  // 26.12.20: Windows se instala con Instalar-Neurona.exe desde la página de descarga (y Git for Windows si falta).
  /^https:\/\/neuronalabs\.ai\/descargar$/,
  /^https:\/\/git-scm\.com\/download\/win$/,
]
const urls = (t) => (t.match(/https?:\/\/[^\s`)>»"']+/g) ?? []).map((u) => u.replace(/[.,;:]+$/, ''))
const persona = INSTALAR
const bloque = (titulo) => {
  const s = GUION.slice(GUION.indexOf(titulo))
  return /```bash\n([\s\S]*?)\n```/.exec(s)[1]
}

test('el texto para pegar está en INSTALAR.md y en la guía, y cada dirección es nuestra o de las permitidas', () => {
  assert.ok(INSTALAR.includes(`> ${PROMPT}`))
  assert.ok(GUIA.includes(PROMPT))
  for (const [nombre, t] of [['INSTALAR.md', INSTALAR], ['GUIA-INSTALACION.md', GUIA], ['GUION-INSTALAR.md', GUION]]) {
    for (const u of urls(t)) assert.ok(PERMITIDAS.some((re) => re.test(u)), `${nombre}: dirección ajena ${u}`)
    assert.doesNotMatch(t, /arbrain-ai|arbrain\.ai|INSTALAR-NUBE|TELEFONO\.md/i, nombre)
  }
})

test('no nombra al autor original, su asistente ni herramientas internas; Windows va por Instalar-Neurona.exe', () => {
  for (const [nombre, t] of [['INSTALAR.md', INSTALAR], ['GUIA-INSTALACION.md', GUIA], ['GUION-INSTALAR.md', GUION]]) {
    assert.doesNotMatch(t, /\bLevy\b|\bDaniel\b|\bDani\b/, nombre) // el remoto interno se llama «dani», en minúsculas
    // 26.12.8 (N19): Groq sale solo en la frase del dictado del párrafo de privacidad (a dónde va el audio).
    const sinDictado = t.replace(/Si usas el dictado, el audio va a Groq con tu llave;|If you use dictation, the audio goes to Groq with your key;/g, '')
    // 26.12.20: Windows ya se instala (Instalar-Neurona.exe); WSL, winget y PowerShell no se le dicen a la persona.
    assert.doesNotMatch(sinDictado, /\bwsl\b|winget|powershell|groq/i, nombre)
    // «Arbrain» solo como nombre interno de carpeta, rama, app ajena o servicio (no se le dice a la persona).
    const sinInternos = t.replace(/~\/Arbrain[\w/.-]*|\$HOME\/Arbrain[\w/.-]*|Arbrain-respaldos|\/Applications\/Arbrain\.app|ai\.arbrain\.\*|`Arbrain`|~\/\.arbrain|~\/\.config\/arbrain[\w/.-]*|arbrain-instalar\.sh/g, '')
    assert.doesNotMatch(sinInternos, /Arbrain/, `${nombre}: «Arbrain» fuera de un nombre interno`)
  }
  assert.doesNotMatch(persona, /Arbrain|arbrain/, 'la parte de la persona no dice «Arbrain» ni una ruta interna')
  assert.doesNotMatch(GUIA, /Arbrain|arbrain/, 'la guía de la persona no dice «Arbrain»')
  assert.match(persona, /Instalar-Neurona\.exe[\s\S]*neuronalabs\.ai\/descargar/, 'INSTALAR.md lleva a Windows al instalador')
  assert.match(GUION, /MINGW[\s\S]*Instalar-Neurona\.exe/, 'el guion ya no detiene a Windows')
})

test('pide Mac con chip Apple y macOS 15, y la bienvenida lleva a la comunidad', () => {
  assert.match(persona, /Mac con chip Apple \(M1 o más nueva\) y macOS 15/)
  const bienvenida = /[Dd]ale la bienvenida[\s\S]*?```text\n([\s\S]*?)\n```/.exec(GUION)?.[1] ?? ''
  assert.match(bienvenida, /^Bienvenido a Neurona\./)
  assert.ok(bienvenida.includes(COMUNIDAD), 'la bienvenida trae el enlace a la comunidad')
  assert.ok(GUIA.includes('comunidad.neuronalabs.ai'))
  assert.ok(persona.includes('comunidad'))
})

test('la bienvenida presenta a Nuri en español y en inglés, y la instalación no ofrece respaldo en GitHub', () => {
  const final = GUION.slice(GUION.indexOf('## Al terminar'), GUION.indexOf('## Si algo falla'))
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
  assert.match(GUION, /su idioma/)
  // Decisión del 2-dic: el respaldo en su GitHub es una clase opcional de la comunidad, nunca parte de instalar.
  assert.doesNotMatch(final, /GitHub|repositorio privado|respaldo en (tu|su) GitHub/i)
  assert.doesNotMatch(GUION, /iniciar sesión en su navegador \(Claude o GitHub\)/)
})

test('los respaldos van a ~/Neurona-respaldos, como en el desinstalador (26.12.2)', () => {
  assert.doesNotMatch(INSTALAR + GUION, /Arbrain-respaldos/)
  assert.match(bloque('**Respaldo primero:**'), /^RESPALDO="\$HOME\/Neurona-respaldos\//)
  const final = GUION.slice(GUION.indexOf('## Al terminar'), GUION.indexOf('## Si algo falla'))
  assert.match(final, /respaldo en <su carpeta en ~\/Neurona-respaldos/)
  const desinstalar = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/desinstalar.sh'), 'utf8')
  assert.match(desinstalar, /R="\$HOME\/Neurona-respaldos\//)
})

test('PASO 2: el bloque que corre el ensayo C2 y las dos copias del ancla que escribe poner-llaves', () => {
  const p2 = bloque('## PASO 2 ')
  assert.ok(p2.includes('bash "$S" "$D" $OPC'), 'el ensayo sustituye esta línea literal')
  assert.match(p2, /git clone -q --origin dani https:\/\/github\.com\/neuronalabs-ai\/neurona\.git/)
  assert.match(p2, /git show "\$\{V\}:arbrain\/scripts\/instalar\/instalar\.sh"/)
  assert.match(p2, /verify-tag "\$V"/)
  assert.equal([...GUION.matchAll(/<<'LLAVES'\n[\s\S]*?\nLLAVES\n/g)].length, 2, 'poner-llaves y el candado esperan 2 bloques en el guion')
  assert.equal([...INSTALAR.matchAll(/<<'LLAVES'/g)].length, 0, 'INSTALAR.md ya no lleva bloques de llaves')
  assert.ok(!GUION.includes('.config/arbrain/firmas-permitidas"'), 'el ancla vive en ~/.config/neurona')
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
  assert.match(persona, /^## In English$/m)
  assert.ok(persona.includes('> Install Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'))
  assert.match(persona, /Apple silicon \(M1 or newer\) and macOS 15/)
  assert.ok(persona.includes('Uninstall Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'))
  const readme = readFileSync(join(RAIZ, 'README.md'), 'utf8')
  assert.ok(readme.includes(PROMPT) && readme.includes('Install Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md'))
})

test('PASO 2 pasa el idioma de la persona al instalador (es por defecto; en si habla inglés)', () => {
  const p2 = bloque('## PASO 2 ')
  assert.match(p2, /^D=~\/Arbrain; OPC="--idioma=es"$/m)
  assert.match(GUION, /`OPC="--idioma=en"`/)
  const en = /If they speak English:[\s\S]*?```text\n([\s\S]*?)\n```/.exec(GUION)[1]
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

// ── 26.12.5 · frente c (RESUMEN.md › Decisión de Fable · 26.12.5) ──────────────────────────────────────────────────────

test('E7 · INSTALAR.md es solo para la persona: sin nombres internos ni guion, y manda a Claude al guion por su dirección', () => {
  assert.doesNotMatch(INSTALAR, /arbrain/i, 'ni «Arbrain» ni rutas internas en la página que se le manda a la persona')
  assert.doesNotMatch(INSTALAR, /^## PASO |```bash|<<'LLAVES'/m, 'el guion ya no vive en INSTALAR.md')
  assert.ok(INSTALAR.includes(`curl -fsSL ${RAW_GUION}`), 'Claude lee el guion literal con curl del raw')
  assert.match(GUION, /^## PASO 1 · ¿Su Mac sirve y ya tiene Neurona\?/m)
  assert.match(GUION, /^## Desinstalar$/m)
  assert.match(GUION, /^\*\*Solo este guion manda\.\*\*|^- \*\*Solo este guion manda\.\*\*/m)
})

test('D4 · el inglés se anuncia arriba y, después del bloque en inglés, no vuelve el español', () => {
  assert.match(INSTALAR.split('\n').slice(0, 4).join('\n'), /English below/)
  const en = INSTALAR.indexOf('\n## In English\n')
  const es = INSTALAR.indexOf('\n## En español\n')
  assert.ok(es > 0 && en > es, 'primero español, luego inglés')
  assert.doesNotMatch(INSTALAR.slice(en), /Instala Neurona siguiendo|Lo que necesitas|Espera de|Antes de pegar|Para quitarla|Para Claude/)
})

test('T1 · primero de dónde viene el mensaje y después los permisos, diciendo qué permisos son', () => {
  const corrido = (t) => t.split('\n').map((l) => l.replace(/^> ?/, '')).join(' ').replace(/\s+/g, ' ')
  const es = corrido(INSTALAR.slice(INSTALAR.indexOf('\n## En español\n'), INSTALAR.indexOf('\n## In English\n')))
  const en = corrido(INSTALAR.slice(INSTALAR.indexOf('\n## In English\n')))
  assert.ok(es.indexOf('revisa de dónde viene') > 0 && es.indexOf('revisa de dónde viene') < es.indexOf('no volver a preguntar'))
  assert.ok(en.indexOf('check where it comes from') > 0 && en.indexOf('check where it comes from') < en.indexOf("don't ask again"))
  assert.match(es, /permiso antes de cada comando/)
  assert.match(en, /permission before each command/)
})

test('B1/T2 · el párrafo de privacidad del contrato, tal cual, en los dos idiomas', () => {
  assert.ok(INSTALAR.includes('Tu Neurona vive en tu Mac: tu memoria, tus notas y tus conversaciones son archivos tuyos, en tu computadora. Para pensar, Nuri le manda a tu cuenta de Claude lo que le escribes y lo que lee para ayudarte. Si usas el dictado, el audio va a Groq con tu llave; si usas la voz en vivo, va a Google con tu llave de Gemini. Si conectas tu correo y tu calendario, Nuri los lee y escribe en tu cuenta de Google. Tú decides qué conectas.'))
  assert.ok(INSTALAR.includes('Your Neurona lives on your Mac: your memory, your notes and your conversations are your own files, on your computer. To think, Nuri sends your Claude account what you write to her and what she reads to help you. If you use dictation, the audio goes to Groq with your key; if you use live voice, it goes to Google with your Gemini key. If you connect your email and your calendar, Nuri reads them and writes in your Google account. You decide what you connect.'))
  assert.doesNotMatch(INSTALAR, /nada sale de tu Mac|nothing leaves your Mac|solo localhost|only localhost/i)
})

// ── 26.12.6 · N2 (RONDA-2.md): lo que el instalador le dice a la persona, en su idioma y sin «Arbrain» ────────────────

test('N2 · las líneas para la persona salen en su idioma y con la marca Neurona', () => {
  const sh = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/instalar.sh'), 'utf8')
  for (const l of sh.split('\n').filter((l) => !l.trimStart().startsWith('#'))) {
    assert.doesNotMatch(l, /\b(di|dl)\b[^#]*Arbrain|INSTALAR_(SIGUE|FALTA)[^#]*Arbrain|~\/Arbrain/, l)
  }
  // Los ayudantes y el cierre (paso 11), con un HOME y una copia falsos y un cambio sin guardar.
  const ayudantes = sh.slice(sh.indexOf('di() {'), sh.indexOf('quedan() {'))
  const cierre = sh.slice(sh.indexOf('# ── 11. '))
  const d = mkdtempSync(join(tmpdir(), 'neurona-n2-'))
  spawnSync('git', ['init', '-q'], { cwd: d }); writeFileSync(join(d, 'suelto.txt'), 'x')
  const correr = (idioma) => spawnSync('bash', ['-c', `fase() { :; }; IDIOMA=${idioma}; V=26.12.6; SES=si; APP=abierta; LLAVE=no\n${ayudantes}\n${cierre}`],
    { cwd: d, encoding: 'utf8' })
  const en = correr('en'); const es = correr('es')
  assert.match(en.stdout, /^· 1 changes were left unsaved in your Neurona folder$/m, en.stdout + en.stderr)
  assert.match(es.stdout, /^· Quedaron 1 cambios sin guardar en tu carpeta de Neurona$/m, es.stdout + es.stderr)
  assert.doesNotMatch(en.stdout + es.stdout, /Arbrain/)
  const req = readFileSync(join(RAIZ, 'arbrain/scripts/instalar/requisitos.sh'), 'utf8')
  assert.match(req, /tx\(\) \{ if \[ "\$\{NEURONA_IDIOMA:-\}" = en \]/)
  assert.match(sh, /NEURONA_IDIOMA="\$IDIOMA" bash arbrain\/scripts\/instalar\/requisitos\.sh/)
})

// 26.12.14 · ronda de laboratorio 1: Claude Code corre los bloques con el shell de la persona, y en una Mac es zsh. En zsh
// `"$V:arbrain/…"` se lee como `$V:a` (modificador «ruta absoluta») y el PASO 2 fallaba en todos los clientes. Aquí los
// bloques del guion se corren de verdad con `zsh -f` (sin archivos de inicio), con un repo y una llave de prueba.
const ZSH = ['/bin/zsh', '/usr/bin/zsh'].find((z) => existsSync(z))
const sinZsh = { skip: !ZSH && 'sin zsh' }
const bloques = () => [...GUION.matchAll(/```bash\n([\s\S]*?)\n```/g)].map((m) => m[1])
const g = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8' })
const SH_INSTALAR = readFileSync(join(RAIZ, 'arbrain', 'scripts', 'instalar', 'instalar.sh'), 'utf8')
// La cabecera real del instalador (cómo lee sus opciones), para que el de prueba lea igual que el de verdad.
const LEER_OPCIONES = /^D="\$\{1:\?[^\n]*\n(?:#[^\n]*\n)*SIN_SESION=0[^\n]*\n(?:#[^\n]*\n)*for a in [^\n]*done$/m.exec(SH_INSTALAR)?.[0]

/** Una casa falsa con ~/.config/neurona/firmas-permitidas de una llave de prueba y un repo «publicado» con su etiqueta firmada. */
function casaConVersion(version = '26.99.1') {
  const home = mkdtempSync(join(tmpdir(), 'neurona-zsh-'))
  const llave = join(home, 'llave')
  assert.equal(spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'prueba', '-f', llave]).status, 0)
  mkdirSync(join(home, '.config', 'neurona'), { recursive: true })
  writeFileSync(join(home, '.config', 'neurona', 'firmas-permitidas'), `neurona-prueba namespaces="git" ${readFileSync(`${llave}.pub`, 'utf8')}`)
  const origen = join(home, 'origen')
  mkdirSync(join(origen, 'arbrain', 'scripts', 'instalar'), { recursive: true })
  writeFileSync(join(origen, 'VERSION'), `${version}\n`)
  writeFileSync(join(origen, 'arbrain', 'scripts', 'instalar', 'instalar.sh'), `${LEER_OPCIONES}\necho "INSTALADOR_DE_PRUEBA carpeta=$D idioma=$IDIOMA sin_sesion=$SIN_SESION"\n`)
  writeFileSync(join(origen, 'arbrain', 'scripts', 'instalar', 'desinstalar.sh'), 'echo "DESINSTALADO de-prueba"\n')
  g(origen, 'init', '-q', '-b', 'main'); g(origen, 'add', '-A'); g(origen, 'commit', '-qm', 'v')
  const t = g(origen, '-c', 'gpg.format=ssh', '-c', `user.signingkey=${llave}`, 'tag', '-s', `v${version}`, '-m', `Neurona ${version}`)
  assert.equal(t.status, 0, t.stderr)
  return { home, origen }
}
const enZsh = (home, codigo) => spawnSync(ZSH, ['-f', '-c', codigo], { cwd: home, env: { PATH: process.env.PATH, HOME: home, TMPDIR: join(home, 'tmp') }, encoding: 'utf8' })

test('zsh · todos los bloques del guion se leen sin errores en zsh y ninguno pega «$VAR:» (modificador de zsh)', sinZsh, () => {
  const bs = bloques()
  assert.ok(bs.length >= 5, `bloques: ${bs.length}`)
  for (const b of bs) {
    const r = spawnSync(ZSH, ['-f', '-n', '-c', b], { encoding: 'utf8' })
    assert.equal(r.status, 0, `${r.stderr}\n${b.slice(0, 200)}`)
    assert.doesNotMatch(b, /\$[A-Za-z_][A-Za-z0-9_]*:[A-Za-z]/, `usa \${VAR}: en vez de $VAR: · ${b.slice(0, 120)}`)
  }
})

test('zsh · PASO 1 da lo mismo que en bash', sinZsh, () => {
  const home = mkdtempSync(join(tmpdir(), 'neurona-paso1-zsh-'))
  const r = enZsh(home, bloque('## PASO 1 '))
  assert.equal(r.stdout.trim().split('\n').at(-1), 'NO_INSTALADO', r.stderr)
})

test('zsh · PASO 2 tal cual verifica la firma y corre el instalador de la etiqueta con sus opciones', { skip: !ZSH || !LEER_OPCIONES ? 'sin zsh o sin cabecera' : false }, () => {
  const { home, origen } = casaConVersion()
  mkdirSync(join(home, 'tmp'))
  assert.equal(g(home, 'clone', '-q', origen, 'Arbrain').status, 0)
  const p2 = bloque('## PASO 2 ')
  const r = enZsh(home, p2)
  assert.match(r.stdout, /^FIRMA_OK v26\.99\.1$/m, r.stdout + r.stderr)
  assert.match(r.stdout, /^INSTALADOR_DE_PRUEBA carpeta=.*\/Arbrain idioma=es sin_sesion=0$/m, r.stdout + r.stderr)
  assert.doesNotMatch(r.stdout + r.stderr, /ambiguous argument|unknown revision/)
  // Las variantes que el guion manda escribir: inglés y sin sesión (en zsh `$OPC` llega en una sola palabra).
  const sinSesion = enZsh(home, p2.replace('OPC="--idioma=es"', 'OPC="--idioma=en --sin-sesion"'))
  assert.match(sinSesion.stdout, /^INSTALADOR_DE_PRUEBA carpeta=.*\/Arbrain idioma=en sin_sesion=1$/m, sinSesion.stdout + sinSesion.stderr)
})

test('zsh · Desinstalar sin desinstalador en la copia lo toma de la última etiqueta firmada', sinZsh, () => {
  const { home, origen } = casaConVersion()
  mkdirSync(join(home, 'tmp'))
  mkdirSync(join(home, 'Arbrain'))
  g(join(home, 'Arbrain'), 'init', '-q'); g(join(home, 'Arbrain'), 'remote', 'add', 'dani', origen)
  const r = enZsh(home, bloque('## Desinstalar'))
  assert.match(r.stdout, /^DESINSTALADO de-prueba$/m, r.stdout + r.stderr)
})
