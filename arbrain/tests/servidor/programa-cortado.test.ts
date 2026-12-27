// 26.12.17 (pendiente de la 26.12.16): el programa ya compilado (271 MB) se bajaba sin reanudar: un corte a media
// descarga tiraba todo y el servidor se ponía a compilar aquí. Ahora: corte a la mitad → sigue con Range (206) desde el
// último byte, comprueba la huella de la etiqueta firmada y usa el programa; si la red no deja terminar, avisa claro en
// el idioma de la persona, guarda lo bajado y la siguiente corrida sigue desde ahí. Con un servidor HTTP de verdad que
// corta el socket y una etiqueta firmada con una llave de prueba.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as P from '../../scripts/servidor/programa.mjs'

const RAIZ = join(import.meta.dirname, '..', '..')
process.env.ARBRAIN_DESCARGA_PAUSA_MS = '0'

/** Un paquete de programa de verdad (programa.json + node que arranca) y un repo con la etiqueta v0.2.7 firmada con su huella. */
function montar() {
  const d = mkdtempSync(join(tmpdir(), 'programa-cortado-'))
  const armado = join(d, 'armado')
  mkdirSync(join(armado, 'node'), { recursive: true }); mkdirSync(join(armado, 'web')); mkdirSync(join(armado, 'daemon'))
  symlinkSync(process.execPath, join(armado, 'node', 'node'))
  // Desde la 26.12.22 el programa de Mac trae las manos de la edición cliente; sin ellas no se usa.
  if (process.platform === 'darwin') {
    const contents = join(P.appManos(join(armado, 'daemon')), 'Contents')
    mkdirSync(join(contents, 'MacOS'), { recursive: true })
    writeFileSync(join(contents, 'MacOS', 'ArbrainManos'), '#!/bin/sh\n', { mode: 0o755 })
    writeFileSync(join(contents, 'Info.plist'), '<plist><dict><key>CFBundleIdentifier</key><string>ai.arbrain.manos.cliente</string><key>ArbrainEdicion</key><string>cliente</string></dict></plist>')
  }
  writeFileSync(join(armado, 'web', 'relleno.bin'), randomBytes(2 * 1024 * 1024)) // no se comprime: el paquete mide ~2 MB
  writeFileSync(join(armado, 'programa.json'), JSON.stringify({ version: '0.2.7', plataforma: P.plataforma(), abi: process.versions.modules }))
  const tgz = join(d, 'p.tar.gz')
  assert.equal(spawnSync('tar', ['-czf', tgz, '-C', armado, '.']).status, 0)
  const datos = readFileSync(tgz)
  const sha = createHash('sha256').update(datos).digest('hex')
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@a', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@a' }
  const g = (...a: string[]) => { const r = spawnSync('git', a, { cwd: join(d, 'repo'), env, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout }
  spawnSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-f', join(d, 'llave')])
  const ancla = join(d, 'ancla')
  writeFileSync(ancla, `a@a ${readFileSync(join(d, 'llave.pub'), 'utf8')}`)
  mkdirSync(join(d, 'repo'))
  g('init', '-q'); writeFileSync(join(d, 'repo', 'VERSION'), '0.2.7\n'); g('add', '-A'); g('commit', '-qm', 'v')
  g('-c', 'gpg.format=ssh', '-c', `user.signingkey=${join(d, 'llave')}`, 'tag', '-s', 'v0.2.7', '-m', `Neurona v0.2.7\n\nprograma ${P.plataforma()} ${sha} ${datos.length}`)
  return { d, repo: join(d, 'repo'), ancla, datos, dirProgramas: join(d, 'programa') }
}

function conRangos(req: IncomingMessage, res: ServerResponse, datos: Buffer, hasta = datos.length) {
  const desde = Number(/^bytes=(\d+)-$/.exec(req.headers.range ?? '')?.[1] ?? 0)
  if (!desde) res.writeHead(200, { 'Content-Length': String(datos.length) })
  else res.writeHead(206, { 'Content-Length': String(datos.length - desde), 'Content-Range': `bytes ${desde}-${datos.length - 1}/${datos.length}` })
  if (hasta >= datos.length) { res.end(datos.subarray(desde)); return }
  res.write(datos.subarray(desde, Math.max(desde, hasta)), () => setTimeout(() => res.socket?.destroy(), 20))
}

async function servidor(plan: (req: IncomingMessage, res: ServerResponse, n: number) => void) {
  const pedidos: (string | undefined)[] = []
  const s = createServer((req, res) => { pedidos.push(req.headers.range); plan(req, res, pedidos.length) })
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok))
  process.env.ARBRAIN_PROGRAMA_BASE = `http://127.0.0.1:${(s.address() as AddressInfo).port}`
  return { pedidos, cerrar: () => new Promise<void>((ok) => { delete process.env.ARBRAIN_PROGRAMA_BASE; s.closeAllConnections(); s.close(() => ok()) }) }
}

test('corte a la mitad: sigue con Range (206), verifica la huella firmada y usa el programa sin compilar', async () => {
  const m = montar()
  const mitad = Math.floor(m.datos.length / 2)
  const s = await servidor((req, res, n) => conRangos(req, res, m.datos, n === 1 ? mitad : Infinity))
  const avisos: string[] = []
  try {
    const r = await P.programaYaCompilado({ repo: m.repo, dirProgramas: m.dirProgramas, version: '0.2.7', ancla: m.ancla, avisar: (x: string) => avisos.push(x) })
    assert.ok(r && 'web' in r, avisos.join('\n'))
    assert.equal(s.pedidos[0], undefined)
    assert.equal(s.pedidos[1], `bytes=${mitad}-`, 'el segundo pedido sigue desde el último byte')
    assert.ok(existsSync(join(m.dirProgramas, 'v0.2.7-' + P.plataforma(), '.verificado')))
    assert.match(avisos.join('\n'), /Bajando Neurona v0\.2\.7/)
    assert.match(avisos.join('\n'), /Se cortó la descarga .*Sigo desde ahí, intento 2 de 6/)
    assert.match(avisos.join('\n'), /Bajada completa, reanudando donde se cortó/)
    assert.match(avisos.at(-1) ?? '', /verificado con la firma/)
    assert.doesNotMatch(avisos.join('\n'), /Compilo aquí|Arbrain/)
    assert.equal(spawnSync('ls', [m.dirProgramas], { encoding: 'utf8' }).stdout.includes('.parcial'), false)
  } finally { await s.cerrar() }
})

test('cortes sin fin: aviso claro (en inglés si la persona lo eligió), lo bajado se guarda y la siguiente corrida sigue desde ahí', async () => {
  const m = montar()
  process.env.ARBRAIN_DESCARGA_INTENTOS = '3'
  let s = await servidor((req, res) => { const desde = Number(/^bytes=(\d+)-$/.exec(req.headers.range ?? '')?.[1] ?? 0); conRangos(req, res, m.datos, desde + 100_000) })
  const avisos: string[] = []
  let guardado = 0
  try {
    const r = await P.programaYaCompilado({ repo: m.repo, dirProgramas: m.dirProgramas, version: '0.2.7', ancla: m.ancla, idioma: 'en', avisar: (x: string) => avisos.push(x) })
    assert.ok(r && 'sinBajar' in r)
    assert.match((r as { sinBajar: string }).sinBajar, /^I couldn't download Neurona v0\.2\.7: the connection kept dropping \(\d+ of \d+ MB saved\)\. Check your internet and try again: it resumes where it stopped\.$/)
    assert.match(avisos[0], /^Downloading Neurona v0\.2\.7, ready-made for your system/)
    assert.match(avisos.join('\n'), /The download was cut off .*attempt 2 of 3/)
    assert.doesNotMatch(avisos.join('\n'), /Bajando|Se cortó|Compilo|Building here/)
    const parcial = join(m.dirProgramas, `${P.nombreArchivo('0.2.7', P.plataforma())}.parcial`)
    guardado = statSync(parcial).size
    assert.ok(guardado >= 300_000 && guardado < m.datos.length, String(guardado))
  } finally { await s.cerrar(); delete process.env.ARBRAIN_DESCARGA_INTENTOS }
  // Segunda corrida (repetir el bloque): pide desde lo guardado y termina.
  s = await servidor((req, res) => conRangos(req, res, m.datos))
  avisos.length = 0
  try {
    const r = await P.programaYaCompilado({ repo: m.repo, dirProgramas: m.dirProgramas, version: '0.2.7', ancla: m.ancla, avisar: (x: string) => avisos.push(x) })
    assert.ok(r && 'web' in r, avisos.join('\n'))
    assert.equal(s.pedidos[0], `bytes=${guardado}-`)
    assert.match(avisos[0], /^Sigo bajando Neurona v0\.2\.7 desde donde se quedó/)
  } finally { await s.cerrar() }
})

test('lo guardado que ya no cuadra con la huella se baja entero otra vez (no se compila)', async () => {
  const m = montar()
  mkdirSync(m.dirProgramas, { recursive: true })
  writeFileSync(join(m.dirProgramas, `${P.nombreArchivo('0.2.7', P.plataforma())}.parcial`), Buffer.alloc(m.datos.length, 1))
  const s = await servidor((req, res) => conRangos(req, res, m.datos))
  const avisos: string[] = []
  try {
    const r = await P.programaYaCompilado({ repo: m.repo, dirProgramas: m.dirProgramas, version: '0.2.7', ancla: m.ancla, avisar: (x: string) => avisos.push(x) })
    assert.ok(r && 'web' in r, avisos.join('\n'))
    assert.deepEqual(s.pedidos, [undefined])
  } finally { await s.cerrar() }
})

test('servidor.mjs: sin bajar el programa se detiene con el aviso (no compila) y el instalador lo dice y pide repetir', () => {
  const srv = readFileSync(join(RAIZ, 'scripts', 'servidor.mjs'), 'utf8')
  assert.match(srv, /listo\?\.sinBajar/)
  assert.match(srv, /PROGRAMA_SIN_BAJAR/)
  const ins = readFileSync(join(RAIZ, 'scripts', 'instalar', 'instalar.sh'), 'utf8')
  assert.match(ins, /PROGRAMA_SIN_BAJAR/)
  assert.match(ins, /INSTALAR_SIGUE bajando/)
})

test('instalar.sh: si el programa no se pudo bajar, pide repetir el bloque en el idioma de la persona y la siguiente corrida sigue', () => {
  const base = mkdtempSync(join(tmpdir(), 'instalar-programa-'))
  const home = join(base, 'home'), repo = join(home, 'Arbrain'), bin = join(base, 'bin')
  const escribir = (ruta: string, texto: string, x = false) => { mkdirSync(join(ruta, '..'), { recursive: true }); writeFileSync(ruta, texto); if (x) spawnSync('chmod', ['755', ruta]) }
  mkdirSync(home, { recursive: true })
  escribir(join(bin, 'claude'), `#!/usr/bin/env bash\n[ "$1 $2" = "auth status" ] && { echo '{"loggedIn":true}'; exit 0; }\n`, true)
  escribir(join(repo, 'VERSION'), '0.2.99\n')
  escribir(join(repo, 'arbrain', 'scripts', 'instalar', 'requisitos.sh'), `mkdir -p "$HOME/.arbrain"\nprintf 'export PATH="${bin}:$PATH"\\nexport PY=python3\\n' > "$HOME/.arbrain/entorno.sh"\n. "$HOME/.arbrain/entorno.sh"\necho "REQUISITOS_OK node=v22 python=3 claude=2 sesion=si"\n`)
  // Como el de verdad: la primera corrida se rinde con la red (aviso en su idioma + la marca en stderr); la segunda sigue y arranca.
  escribir(join(repo, 'arbrain', 'scripts', 'servidor.mjs'), `import fs from 'node:fs'; import p from 'node:path'; const H = process.env.HOME
const a = process.argv.slice(2), marca = p.join(H, '.arbrain', 'corriendo'), veces = p.join(H, 'arranques')
if (a[0] === 'estado') console.log(fs.existsSync(marca) ? '[x] Corriendo (pid 1)' : '[x] No está corriendo.')
else if (a[0] === 'abrir' || a[0] === 'arranque-automatico') {}
else {
  fs.appendFileSync(veces, 'x')
  if (fs.readFileSync(veces, 'utf8').length === 1) { console.log("[arbrain 1:00:00] I couldn't download Neurona v0.2.99: the connection kept dropping (80 of 271 MB saved)."); console.error('\\n[arbrain] PROGRAMA_SIN_BAJAR la descarga se cortó 6 veces\\n'); process.exit(1) }
  setTimeout(() => fs.writeFileSync(marca, ''), 300); setTimeout(() => {}, 2000)
}
`)
  escribir(join(repo, 'arbrain', 'scripts', 'escritorio.mjs'), 'process.exit(0)\n')
  escribir(join(repo, 'arbrain', 'cerebro', 'sembrar.py'), 'print("ok")\n')
  const git = (...a: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, encoding: 'utf8' })
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'v0.2.99')
  const correr = () => {
    const r = spawnSync('bash', [join(RAIZ, 'scripts', 'instalar', 'instalar.sh'), repo, '--idioma=en'], {
      encoding: 'utf8', timeout: 60_000,
      env: { NODE_ENV: 'test', HOME: home, PATH: `${bin}:${process.env.PATH}`, ARBRAIN_INSTALAR_PLAZO_S: '8', ARBRAIN_INSTALAR_SIN_ARRANQUE_AUTO: '1', ARBRAIN_INSTALAR_APP_SIN_ABRIR: '1' },
    })
    return { ...r, ultima: r.stdout.trim().split('\n').pop() ?? '' }
  }
  const r1 = correr()
  assert.equal(r1.ultima, "INSTALAR_SIGUE bajando I couldn't finish downloading Neurona: the connection kept dropping. What was downloaded is saved; check your internet and I'll try again from where it stopped.", r1.stdout + r1.stderr)
  assert.match(r1.stdout, /INSTALAR_FASE programa \d+ sin-bajar/)
  assert.doesNotMatch(r1.stdout, /PROGRAMA_SIN_BAJAR|INSTALAR_FALTA|Arbrain/)
  const r2 = correr()
  assert.match(r2.ultima, /^INSTALAR_OK version=0\.2\.99 sesion=si app=instalada /, r2.stdout + r2.stderr)
})
