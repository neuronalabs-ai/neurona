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
