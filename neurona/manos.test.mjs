// Pruebas de neurona/manos.mjs: `node --test neurona/manos.test.mjs`.
// Con NEURONA_MANOS_ZIP (el .zip del almacén, ver empaquetar-manos.mjs) corren también las de instalación de punta a
// punta: un repo de prueba con etiquetas firmadas por una llave desechable, un servidor local que sirve el archivo y un
// HOME falso. Nunca tocan el HOME real.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { asegurarManos, hayArbrain, huellasManos, lineaManos, rutaApp, firmaDe, sha256Archivo, nombreArchivo } from './manos.mjs'

const ZIP = process.env.NEURONA_MANOS_ZIP

test('la línea de la etiqueta va y vuelve', () => {
  const h = { plat: 'darwin-arm64', clave: 'abcdef012345', sha256: 'a'.repeat(64), bytes: 441750 }
  const texto = `Neurona v0.0.1\n\nprograma darwin-arm64 ${'b'.repeat(64)} 9\n${lineaManos(h)}\n`
  assert.deepEqual(huellasManos(texto), { 'darwin-arm64': { clave: h.clave, sha256: h.sha256, bytes: h.bytes } })
  assert.deepEqual(huellasManos('manos darwin-arm64 corta abc 1'), {})
})

test('hayArbrain: cuenta limpia no; ancla, app o copia de Daniel sí', () => {
  const home = mkdtempSync(join(tmpdir(), 'nm-home-'))
  assert.deepEqual(hayArbrain(home), [])
  mkdirSync(join(home, '.config', 'arbrain'), { recursive: true })
  writeFileSync(join(home, '.config', 'arbrain', 'firmas-permitidas'), 'x\n')
  assert.equal(hayArbrain(home).length, 1)
  const home2 = mkdtempSync(join(tmpdir(), 'nm-home-'))
  mkdirSync(join(home2, 'Arbrain', '.git'), { recursive: true })
  const git = () => ({ stdout: 'dani\thttps://github.com/arbrain-ai/arbrain.git (fetch)\n' })
  assert.equal(hayArbrain(home2, { git })[0], join(home2, 'Arbrain')) // 26.12.17: la ruta, sin el nombre del otro producto
  const otra = () => ({ stdout: 'dani\thttps://github.com/neuronalabs-ai/neurona.git (fetch)\n' })
  assert.deepEqual(hayArbrain(home2, { git: otra }), [])
})

// ── De punta a punta (solo con el archivo compilado) ───────────────────────────────────────────────────────────────

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')}: ${r.stderr}`)
  return r.stdout
}

/** Repo con etiquetas firmadas por una llave desechable y su ancla. */
function repoFirmado(raiz, huella) {
  const repo = join(raiz, 'repo')
  mkdirSync(repo)
  const llave = join(raiz, 'llave')
  sh('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'prueba', '-f', llave])
  const ancla = join(raiz, 'firmas-permitidas')
  writeFileSync(ancla, `prueba@neurona namespaces="git" ${readFileSync(`${llave}.pub`, 'utf8').trim()}\n`)
  const g = (...a) => sh('git', ['-C', repo, '-c', 'user.name=Prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', 'gpg.format=ssh', '-c', `user.signingkey=${llave}`, ...a])
  g('init', '-q')
  const etiquetar = (version, linea) => {
    writeFileSync(join(repo, 'VERSION'), `${version}\n`)
    g('add', '-A'); g('commit', '-q', '-m', `v${version}`)
    g('tag', '-s', `v${version}`, '-m', `Neurona v${version}\n\n${linea}`)
  }
  etiquetar('0.0.1', lineaManos(huella))
  return { repo, ancla, etiquetar }
}

function servir(cuerpo) {
  return new Promise((ok) => {
    const s = http.createServer((req, res) => { res.writeHead(200, { 'content-length': cuerpo.length }); res.end(cuerpo) })
    s.listen(0, '127.0.0.1', () => ok(s))
  })
}

/** PATH con un `swift` que deja huella si alguien lo llama. */
function pathVigilado(raiz) {
  const dir = join(raiz, 'bin'); mkdirSync(dir)
  const marca = join(raiz, 'swift-llamado')
  writeFileSync(join(dir, 'swift'), `#!/bin/sh\ntouch '${marca}'\nexit 1\n`); chmodSync(join(dir, 'swift'), 0o755)
  return { PATH: `${dir}:${process.env.PATH}`, marca }
}

test('instalación de punta a punta: huella, firma estricta, sin swift, sin reinstalar al actualizar', { skip: !ZIP && 'sin NEURONA_MANOS_ZIP' }, async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'nm-e2e-'))
  const home = join(raiz, 'home'); mkdirSync(home)
  const cuerpo = readFileSync(ZIP)
  const clave = /neurona-manos-([0-9a-f]{12})-/.exec(ZIP)[1]
  const huella = { plat: 'darwin-arm64', clave, sha256: await sha256Archivo(ZIP), bytes: cuerpo.length }
  const { repo, ancla, etiquetar } = repoFirmado(raiz, huella)
  const s = await servir(cuerpo)
  const base = `http://127.0.0.1:${s.address().port}`
  const { PATH, marca } = pathVigilado(raiz)
  const antes = process.env.PATH
  process.env.PATH = PATH
  try {
    const avisos = []
    const r = await asegurarManos({ repo, version: '0.0.1', home, ancla, base, avisar: (m) => avisos.push(m) })
    assert.equal(r.estado, 'instalada', avisos.join('\n'))
    const app = rutaApp(home)
    assert.equal(r.app, app)
    assert.ok(app.endsWith('/Applications/Neurona Manos.app'))
    const f = firmaDe(app)
    assert.ok(f.ok, 'codesign --verify --strict pasa')
    assert.equal(spawnSync('codesign', ['--verify', '--strict', app]).status, 0)
    assert.equal(f.id, 'ai.neuronalabs.manos')
    assert.ok(!existsSync(marca), 'no se llamó a swift')
    const ino = statSync(join(app, 'Contents', 'MacOS', 'NeuronaManos')).ino

    // Misma versión otra vez: no toca nada.
    assert.equal((await asegurarManos({ repo, version: '0.0.1', home, ancla, base })).estado, 'al-dia')
    // Versión nueva de Neurona sin cambios en las manos: misma huella, la app no se reemplaza.
    etiquetar('0.0.2', lineaManos(huella))
    assert.equal((await asegurarManos({ repo, version: '0.0.2', home, ancla, base })).estado, 'al-dia')
    assert.equal(statSync(join(app, 'Contents', 'MacOS', 'NeuronaManos')).ino, ino, 'mismo archivo: macOS conserva los permisos')
    assert.equal(firmaDe(app).cdhash, f.cdhash)
  } finally {
    process.env.PATH = antes
    s.close()
  }
})

test('descarga alterada: no se instala y el aviso dice qué pasó', { skip: !ZIP && 'sin NEURONA_MANOS_ZIP' }, async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'nm-alt-'))
  const home = join(raiz, 'home'); mkdirSync(home)
  const bueno = readFileSync(ZIP)
  const clave = /neurona-manos-([0-9a-f]{12})-/.exec(ZIP)[1]
  const huella = { plat: 'darwin-arm64', clave, sha256: await sha256Archivo(ZIP), bytes: bueno.length }
  const { repo, ancla } = repoFirmado(raiz, huella)
  const malo = Buffer.from(bueno); malo[malo.length >> 1] ^= 0xff // mismo tamaño, un byte cambiado
  const s = await servir(malo)
  try {
    const r = await asegurarManos({ repo, version: '0.0.1', home, ancla, base: `http://127.0.0.1:${s.address().port}` })
    assert.equal(r.estado, 'no')
    assert.match(r.motivo, /no coincide con la huella firmada de v0\.0\.1/)
    assert.match(r.motivo, /No la instalé/)
    assert.ok(!existsSync(rutaApp(home)), 'no quedó nada en ~/Applications')
  } finally { s.close() }
})

test('etiqueta firmada por otra llave: no se instala', { skip: !ZIP && 'sin NEURONA_MANOS_ZIP' }, async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'nm-firma-'))
  const home = join(raiz, 'home'); mkdirSync(home)
  const clave = /neurona-manos-([0-9a-f]{12})-/.exec(ZIP)[1]
  const huella = { plat: 'darwin-arm64', clave, sha256: await sha256Archivo(ZIP), bytes: statSync(ZIP).size }
  const { repo } = repoFirmado(raiz, huella)
  const otra = join(raiz, 'otra'); sh('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', otra])
  const ancla = join(raiz, 'ancla-otra')
  writeFileSync(ancla, `otra@neurona namespaces="git" ${readFileSync(`${otra}.pub`, 'utf8').trim()}\n`)
  const r = await asegurarManos({ repo, version: '0.0.1', home, ancla, base: 'http://127.0.0.1:9' })
  assert.equal(r.estado, 'no')
  assert.match(r.motivo, /no pude comprobar la versión firmada/)
  assert.ok(!existsSync(rutaApp(home)))
})

test('se niega donde ya hay una Arbrain', { skip: !ZIP && 'sin NEURONA_MANOS_ZIP' }, async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'nm-arb-'))
  const home = join(raiz, 'home')
  mkdirSync(join(home, '.config', 'arbrain'), { recursive: true })
  writeFileSync(join(home, '.config', 'arbrain', 'firmas-permitidas'), 'x\n')
  const clave = /neurona-manos-([0-9a-f]{12})-/.exec(ZIP)[1]
  const huella = { plat: 'darwin-arm64', clave, sha256: await sha256Archivo(ZIP), bytes: statSync(ZIP).size }
  const { repo, ancla } = repoFirmado(raiz, huella)
  const s = await servir(readFileSync(ZIP))
  try {
    const r = await asegurarManos({ repo, version: '0.0.1', home, ancla, base: `http://127.0.0.1:${s.address().port}` })
    assert.equal(r.estado, 'no')
    assert.match(r.motivo, /no instalo Neurona donde ya hay otra app de cerebro artificial/)
    assert.ok(!existsSync(rutaApp(home)))
  } finally { s.close() }
})

test('nombre del archivo', () => {
  assert.equal(nombreArchivo('6063e6c5d4e5', 'darwin-arm64'), 'neurona-manos-6063e6c5d4e5-darwin-arm64.zip')
})
