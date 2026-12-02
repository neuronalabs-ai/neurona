// Pruebas de neurona/voz/modulo.mjs: `node --test neurona/voz/modulo.test.mjs`.
// Con NEURONA_VOZ_ZIP (el .zip del almacén, ver neurona/empaquetar-voz.mjs) corre también la instalación de punta a punta:
// repo con etiquetas firmadas por una llave desechable, servidor local con el archivo y un HOME falso (nunca el real).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firmaDe, sha256Archivo } from '../manos.mjs'
import { asegurarVoz, huellasVoz, lineaVoz, nombreArchivoVoz } from './modulo.mjs'
import { dirModulo, rutaMiniApp, rutaNucleo } from './motor.mjs'

const ZIP = process.env.NEURONA_VOZ_ZIP

test('el renglón de la etiqueta va y vuelve; no se confunde con el de las manos', () => {
  const h = { plat: 'darwin-arm64', clave: 'abcdef012345', sha256: 'a'.repeat(64), bytes: 6455900 }
  const texto = `Neurona v26.12.1\n\nmanos darwin-arm64 012345abcdef ${'b'.repeat(64)} 9\n${lineaVoz(h)}\n`
  assert.deepEqual(huellasVoz(texto), { 'darwin-arm64': { clave: h.clave, sha256: h.sha256, bytes: h.bytes } })
  assert.deepEqual(huellasVoz('voz darwin-arm64 corta abc 1'), {})
})

test('sin sello o en otra plataforma: no instala y lo dice', async () => {
  const home = mkdtempSync(join(tmpdir(), 'nv-home-'))
  const a = await asegurarVoz({ repo: home, version: '26.12.1', home, env: {} })
  assert.equal(a.estado, 'no'); assert.match(a.motivo, /sello/)
  const b = await asegurarVoz({ repo: home, version: '26.12.1', home, env: {}, plat: 'linux-x64' })
  assert.equal(b.estado, 'no'); assert.match(b.motivo, /Apple Silicon/)
  assert.equal(existsSync(dirModulo(home, {})), false)
})

const sh = (cmd, args, opts = {}) => { const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts }); if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')}: ${r.stderr}`); return r.stdout }

test('de punta a punta: huella firmada, instala, no reinstala al actualizar, rechaza lo alterado', { skip: !ZIP && 'sin NEURONA_VOZ_ZIP' }, async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'nv-e2e-'))
  const sha256 = await sha256Archivo(ZIP), bytes = statSync(ZIP).size
  const clave = /neurona-voz-([0-9a-f]{12})-/.exec(ZIP)[1]
  const buena = lineaVoz({ plat: 'darwin-arm64', clave, sha256, bytes })
  const repo = join(raiz, 'repo'); mkdirSync(repo)
  const llave = join(raiz, 'llave')
  sh('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'prueba', '-f', llave])
  const ancla = join(raiz, 'firmas-permitidas')
  writeFileSync(ancla, `prueba@neurona namespaces="git" ${readFileSync(`${llave}.pub`, 'utf8').trim()}\n`)
  const g = (...a) => sh('git', ['-C', repo, '-c', 'user.name=Prueba', '-c', 'user.email=prueba@ejemplo.invalid', '-c', 'gpg.format=ssh', '-c', `user.signingkey=${llave}`, ...a])
  g('init', '-q')
  const etiquetar = (v, linea) => { writeFileSync(join(repo, 'VERSION'), `${v}\n`); g('add', '-A'); g('commit', '-q', '-m', `v${v}`); g('tag', '-s', `v${v}`, '-m', `Neurona v${v}\n\n${linea}`) }
  etiquetar('26.12.1', buena)
  let pedidos = 0
  const cuerpo = readFileSync(ZIP)
  const srv = await new Promise((ok) => { const s = http.createServer((req, res) => { pedidos++; res.writeHead(200, { 'content-length': cuerpo.length }); res.end(cuerpo) }); s.listen(0, '127.0.0.1', () => ok(s)) })
  const base = `http://127.0.0.1:${srv.address().port}`
  const home = join(raiz, 'home'); mkdirSync(home)
  const op = (version) => ({ repo, version, home, env: {}, ancla, base, avisar: () => {} })
  try {
    const r1 = await asegurarVoz(op('26.12.1'))
    assert.equal(r1.estado, 'instalado', r1.motivo)
    const dir = dirModulo(home, {})
    assert.ok(existsSync(rutaNucleo(dir)) && existsSync(rutaMiniApp(dir)))
    const cd1 = firmaDe(rutaMiniApp(dir)).cdhash
    assert.ok(cd1)
    assert.equal(pedidos, 1)
    // Versión nueva con el mismo módulo: no baja ni toca nada (mismo cdhash → la Mac conserva el micrófono).
    etiquetar('26.12.2', buena)
    const r2 = await asegurarVoz(op('26.12.2'))
    assert.equal(r2.estado, 'al-dia'); assert.equal(pedidos, 1)
    assert.equal(firmaDe(rutaMiniApp(dir)).cdhash, cd1)
    // Una etiqueta que dice otra huella: baja, no coincide, NO instala y deja el módulo como estaba.
    etiquetar('26.12.3', lineaVoz({ plat: 'darwin-arm64', clave, sha256: 'f'.repeat(64), bytes }))
    const r3 = await asegurarVoz(op('26.12.3'))
    assert.equal(r3.estado, 'no'); assert.match(r3.motivo, /no coincide con la huella firmada/)
    assert.equal(firmaDe(rutaMiniApp(dir)).cdhash, cd1)
    // Firmada por otra llave: no verifica y no toca nada.
    const otra = join(raiz, 'otra'); sh('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'otra', '-f', otra])
    writeFileSync(join(repo, 'VERSION'), '26.12.4\n'); g('add', '-A'); g('commit', '-q', '-m', 'v26.12.4')
    sh('git', ['-C', repo, '-c', 'gpg.format=ssh', '-c', `user.signingkey=${otra}`, '-c', 'user.name=X', '-c', 'user.email=x@ejemplo.invalid', 'tag', '-s', 'v26.12.4', '-m', `Neurona v26.12.4\n\n${buena}`])
    const r4 = await asegurarVoz(op('26.12.4'))
    assert.equal(r4.estado, 'no'); assert.equal(pedidos, 2)
    assert.equal(nombreArchivoVoz(clave, 'darwin-arm64'), ZIP.split('/').pop())
  } finally { srv.close() }
})
