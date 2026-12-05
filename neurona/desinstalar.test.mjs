// El desinstalador de Neurona (lección 11 de la comunidad): mueve, no borra, también Neurona Manos, Neurona Voz y los
// servicios que arrancan con la Mac, y lo que le dice a la persona no dice «Arbrain». Corre en una carpeta personal
// falsa; osascript, launchctl y pkill son de mentira (nunca tocan apps ni servicios reales de esta Mac).
//   node --test neurona/desinstalar.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const SCRIPT = join(RAIZ, 'arbrain', 'scripts', 'instalar', 'desinstalar.sh')

function casa() {
  const h = mkdtempSync(join(tmpdir(), 'desinst-'))
  const p = (...r) => join(h, ...r)
  const archivo = (ruta, texto = 'x') => { mkdirSync(dirname(ruta), { recursive: true }); writeFileSync(ruta, texto) }
  archivo(p('Arbrain', 'arbrain', 'EDICION'), 'cliente\n')
  archivo(p('Arbrain', '.claude', 'memory', 'MEMORY.md'), '# lo suyo\n')
  archivo(p('Library', 'Application Support', 'ai.arbrain.servidor', 'daemon', 'config', 'llaves.json'), '{}')
  archivo(p('Applications', 'Neurona.app', 'Contents', 'Info.plist'))
  archivo(p('.config', 'arbrain', 'escritorio.json'), JSON.stringify({ app: p('Applications', 'Neurona.app') }))
  archivo(p('Applications', 'Neurona Manos.app', 'Contents', 'Info.plist'))
  archivo(p('Library', 'Application Support', 'Neurona Voz', 'nucleo', 'arrancar.mjs'))
  archivo(p('Library', 'Application Support', 'Neurona Voz', 'NeuronaVoz.app', 'Contents', 'Info.plist'))
  archivo(p('.config', 'neurona', 'manos.json'), '{}')
  archivo(p('.config', 'neurona', 'firmas-permitidas'), '# ancla\n')
  archivo(p('Library', 'LaunchAgents', 'ai.arbrain.servidor.plist'))
  archivo(p('Library', 'LaunchAgents', 'ai.neuronalabs.voz.plist'))
  archivo(p('Library', 'LaunchAgents', 'com.otra.app.plist'))
  archivo(p('.arbrain', 'instalado-26.12.3'), 'abierta\n') // la marca de «app ya instalada» de esa versión
  archivo(p('.arbrain', 'entorno.sh'), '# entorno\n')
  // 26.12.17 (ronda 11): lo que Claude guarda de las conversaciones de esa carpeta se va; lo de otro proyecto se queda.
  const esc = (r) => r.replace(/[^A-Za-z0-9]/g, '-')
  archivo(join(h, '.claude', 'projects', esc(realpathSync(h) + '/Arbrain'), 'sesion.jsonl'), '{"lo":"suyo"}\n')
  archivo(join(h, '.claude', 'projects', esc(realpathSync(h) + '/otro-proyecto'), 'sesion.jsonl'), '{}\n')
  // Herramientas de mentira: dejan constancia y no hacen nada.
  const bin = p('.bin-falso')
  mkdirSync(bin)
  for (const n of ['osascript', 'launchctl', 'pkill']) {
    writeFileSync(join(bin, n), `#!/bin/sh\necho "${n} $*" >> "${p('llamadas.log')}"\nexit 0\n`)
    chmodSync(join(bin, n), 0o755)
  }
  return { h, p, bin }
}

test('mueve todo lo de Neurona (app, Manos, Voz, servicios, datos y carpeta) y no dice «Arbrain»', { skip: process.platform !== 'darwin' && 'solo Mac' }, () => {
  const { h, p, bin } = casa()
  const r = spawnSync('bash', [SCRIPT], { cwd: h, encoding: 'utf8', env: { HOME: h, PATH: `${bin}:${process.env.PATH}`, TMPDIR: tmpdir() } })
  const salida = r.stdout + r.stderr
  assert.equal(r.status, 0, salida)
  const final = salida.trim().split('\n').at(-1)
  assert.match(final, /^DESINSTALADO .*\/Neurona-respaldos\/[\d-]+-desinstalado$/)
  assert.doesNotMatch(salida, /arbrain/i, 'lo que ve la persona no dice «Arbrain»')

  for (const ruta of [
    p('Arbrain'), p('Library', 'Application Support', 'ai.arbrain.servidor'), p('Applications', 'Neurona.app'),
    p('Applications', 'Neurona Manos.app'), p('Library', 'Application Support', 'Neurona Voz'), p('.config', 'neurona', 'manos.json'),
    p('Library', 'LaunchAgents', 'ai.arbrain.servidor.plist'), p('Library', 'LaunchAgents', 'ai.neuronalabs.voz.plist'),
  ]) assert.equal(existsSync(ruta), false, `sigue en su lugar: ${ruta}`)
  // 26.12.4: la marca «instalado-<versión>» también se va; si se quedaba, reinstalar la misma versión no ponía la app.
  assert.equal(existsSync(p('.arbrain', 'instalado-26.12.3')), false, 'la marca de app instalada sigue en ~/.arbrain')

  // Lo ajeno y el ancla se quedan; nada se borró: todo está en el respaldo.
  assert.ok(existsSync(p('Library', 'LaunchAgents', 'com.otra.app.plist')))
  assert.ok(existsSync(p('.config', 'neurona', 'firmas-permitidas')))
  const proyectos = readdirSync(p('.claude', 'projects'))
  assert.deepEqual(proyectos.map((x) => x.endsWith('-otro-proyecto')), [true], `quedó: ${proyectos.join(', ')}`)
  const R = final.replace(/^DESINSTALADO /, '')
  const dentro = readdirSync(R)
  for (const n of ['Arbrain', 'Neurona.app', 'Neurona Manos.app', 'Neurona Voz', 'manos.json', 'datos-ai.arbrain.servidor', 'LaunchAgents-ai.arbrain.servidor.plist', 'LaunchAgents-ai.neuronalabs.voz.plist', 'instalado-26.12.3', 'RESTAURAR.txt']) {
    assert.ok(dentro.includes(n), `falta en el respaldo: ${n} (hay: ${dentro.join(', ')})`)
  }
  assert.equal(readFileSync(join(R, 'Arbrain', '.claude', 'memory', 'MEMORY.md'), 'utf8'), '# lo suyo\n')
  assert.ok(dentro.some((n) => n.startsWith('claude-') && n.endsWith('-Arbrain')), `sin las conversaciones de Claude: ${dentro.join(', ')}`)

  const llamadas = readFileSync(p('llamadas.log'), 'utf8')
  for (const id of ['ai.arbrain.escritorio', 'ai.neuronalabs.manos', 'ai.neuronalabs.voz']) assert.ok(llamadas.includes(id), `no cerró ${id}`)
  assert.match(llamadas, /launchctl bootout gui\/\d+\/ai\.arbrain\.servidor/)
  assert.match(llamadas, /launchctl bootout gui\/\d+\/ai\.neuronalabs\.voz/)
  assert.doesNotMatch(llamadas, /com\.otra\.app/)
})

test('sin nada de Neurona instalado, lo dice sin nombrar «Arbrain»', { skip: process.platform !== 'darwin' && 'solo Mac' }, () => {
  const h = mkdtempSync(join(tmpdir(), 'desinst-vacia-'))
  const r = spawnSync('bash', [SCRIPT], { cwd: h, encoding: 'utf8', env: { HOME: h, PATH: process.env.PATH, TMPDIR: tmpdir() } })
  assert.equal(r.status, 4)
  assert.match(r.stdout, /^DESINSTALAR_FALTA no encontré Neurona instalada/m)
  assert.doesNotMatch(r.stdout, /arbrain/i)
})
