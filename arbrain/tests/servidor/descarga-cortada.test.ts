// 26.12.16 (pendiente de la ronda 7): la descarga de la app de escritorio se caía si el servidor cortaba la conexión a
// la mitad (undici `assert(!this.paused)` con fetch). Aquí un servidor HTTP de verdad corta el socket a media descarga
// y `bajarReanudable` tiene que reanudar con Range (206), empezar de cero si no hay rangos (200), rendirse con un error
// claro si no termina nunca y no aceptar nada que no sea lo firmado. Y el instalador: una línea clara en el idioma de
// la persona, el navegador abierto y la versión sin marcar «navegador» para que repetir el bloque lo vuelva a intentar.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bajarReanudable, DescargaFallida } from '../../scripts/servidor/descarga.mjs'

const RAIZ = join(import.meta.dirname, '..', '..')
const DATOS = randomBytes(3 * 1024 * 1024 + 123)
const HUELLA = createHash('sha256').update(DATOS).digest('hex')
process.env.ARBRAIN_DESCARGA_PAUSA_MS = '0'

type Plan = (req: IncomingMessage, res: ServerResponse, n: number) => void

async function servidor(plan: Plan) {
  const pedidos: (string | undefined)[] = []
  const s = createServer((req, res) => { pedidos.push(req.headers.range); plan(req, res, pedidos.length) })
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok))
  const url = `http://127.0.0.1:${(s.address() as AddressInfo).port}/arbrain-escritorio.tar.gz`
  return { url, pedidos, cerrar: () => new Promise<void>((ok) => { s.closeAllConnections(); s.close(() => ok()) }) }
}

/** Anuncia el archivo entero y corta el socket a la mitad: el corte «de verdad» de la ronda 7. */
function cortarALaMitad(res: ServerResponse, cuerpo: Buffer, total = cuerpo.length) {
  res.writeHead(200, { 'Content-Length': String(total) })
  res.write(cuerpo.subarray(0, Math.floor(cuerpo.length / 2)), () => setTimeout(() => res.socket?.destroy(), 20))
}

function conRangos(req: IncomingMessage, res: ServerResponse) {
  const m = /^bytes=(\d+)-$/.exec(req.headers.range ?? '')
  if (!m) { res.writeHead(200, { 'Content-Length': String(DATOS.length) }); res.end(DATOS); return }
  const desde = Number(m[1])
  res.writeHead(206, { 'Content-Length': String(DATOS.length - desde), 'Content-Range': `bytes ${desde}-${DATOS.length - 1}/${DATOS.length}` })
  res.end(DATOS.subarray(desde))
}

const destino = () => join(mkdtempSync(join(tmpdir(), 'descarga-')), 'app.tar.gz')

test('se corta a la mitad y reanuda con Range desde el último byte (206): huella firmada al final', async () => {
  const s = await servidor((req, res, n) => (n === 1 ? cortarALaMitad(res, DATOS) : conRangos(req, res)))
  const avisos: string[] = []
  try {
    const d = destino()
    const r = await bajarReanudable(s.url, d, { bytes: DATOS.length, sha256: HUELLA, avisar: (m: string) => avisos.push(m) })
    assert.deepEqual(r, { intentos: 2, reanudada: true })
    assert.equal(s.pedidos[0], undefined)
    assert.match(s.pedidos[1] ?? '', /^bytes=[1-9]\d*-$/, 'el segundo pedido sigue desde lo que ya tenía')
    assert.ok(Number(/\d+/.exec(s.pedidos[1] ?? '')?.[0]) > 0 && Number(/\d+/.exec(s.pedidos[1] ?? '')?.[0]) < DATOS.length)
    assert.equal(createHash('sha256').update(readFileSync(d)).digest('hex'), HUELLA)
    assert.equal(avisos.length, 1)
    assert.match(avisos[0], /Se cortó la descarga .*Sigo desde ahí, intento 2 de 6/)
  } finally { await s.cerrar() }
})

test('sin rangos (el servidor contesta 200 otra vez) empieza de cero y termina igual', async () => {
  const s = await servidor((_req, res, n) => (n === 1 ? cortarALaMitad(res, DATOS) : (res.writeHead(200, { 'Content-Length': String(DATOS.length) }), res.end(DATOS))))
  try {
    const d = destino()
    const r = await bajarReanudable(s.url, d, { bytes: DATOS.length, sha256: HUELLA })
    assert.deepEqual(r, { intentos: 2, reanudada: false })
    assert.equal(createHash('sha256').update(readFileSync(d)).digest('hex'), HUELLA)
  } finally { await s.cerrar() }
})

test('si se corta siempre, se rinde con un error claro y reintentable, sin dejar el archivo a medias', async () => {
  process.env.ARBRAIN_DESCARGA_INTENTOS = '3'
  const s = await servidor((req, res) => {
    const desde = Number(/^bytes=(\d+)-$/.exec(req.headers.range ?? '')?.[1] ?? 0)
    if (desde) { res.writeHead(206, { 'Content-Length': String(DATOS.length - desde), 'Content-Range': `bytes ${desde}-${DATOS.length - 1}/${DATOS.length}` }); res.write(DATOS.subarray(desde, desde + 1000), () => res.socket?.destroy()) }
    else cortarALaMitad(res, DATOS)
  })
  try {
    const d = destino()
    await assert.rejects(bajarReanudable(s.url, d, { bytes: DATOS.length, sha256: HUELLA }), (e: unknown) => {
      assert.ok(e instanceof DescargaFallida)
      assert.equal((e as { reintentable: boolean }).reintentable, true)
      assert.match((e as Error).message, /la descarga se cortó 3 veces/)
      return true
    })
    assert.equal(s.pedidos.length, 3)
    assert.ok(!existsSync(d), 'no queda un archivo a medias')
  } finally { await s.cerrar(); delete process.env.ARBRAIN_DESCARGA_INTENTOS }
})

test('lo que no es lo firmado no se acepta: otra huella (sin reintentar) o más bytes de los firmados', async () => {
  const otro = randomBytes(DATOS.length)
  const s1 = await servidor((_req, res) => { res.writeHead(200, { 'Content-Length': String(otro.length) }); res.end(otro) })
  try {
    await assert.rejects(bajarReanudable(s1.url, destino(), { bytes: DATOS.length, sha256: HUELLA }), (e: unknown) => e instanceof DescargaFallida && !(e as { reintentable: boolean }).reintentable && /huella firmada/.test((e as Error).message))
    assert.equal(s1.pedidos.length, 1)
  } finally { await s1.cerrar() }
  const largo = Buffer.concat([DATOS, Buffer.from('extra')])
  const s2 = await servidor((_req, res) => { res.writeHead(200, { 'Content-Length': String(largo.length) }); res.end(largo) })
  try {
    await assert.rejects(bajarReanudable(s2.url, destino(), { bytes: DATOS.length, sha256: HUELLA }), (e: unknown) => e instanceof DescargaFallida && /más de lo que dice la etiqueta firmada/.test((e as Error).message))
  } finally { await s2.cerrar() }
  const s3 = await servidor((_req, res) => { res.writeHead(404); res.end() })
  try {
    await assert.rejects(bajarReanudable(s3.url, destino(), { bytes: DATOS.length, sha256: HUELLA }), (e: unknown) => e instanceof DescargaFallida && !(e as { reintentable: boolean }).reintentable && /respondió 404/.test((e as Error).message))
    assert.equal(s3.pedidos.length, 1, 'un 404 no se reintenta')
  } finally { await s3.cerrar() }
})

// ── El instalador cuando la app no se pudo bajar ─────────────────────────────────────────────────────────────────────

function casa(codigoApp: number) {
  const base = mkdtempSync(join(tmpdir(), 'instalar-corte-'))
  const home = join(base, 'home'), repo = join(home, 'Arbrain'), bin = join(base, 'bin')
  const escribir = (ruta: string, texto: string, x = false) => { mkdirSync(join(ruta, '..'), { recursive: true }); writeFileSync(ruta, texto); if (x) chmodSync(ruta, 0o755) }
  mkdirSync(home, { recursive: true }); writeFileSync(join(home, '.sesion'), '')
  escribir(join(bin, 'claude'), `#!/usr/bin/env bash\n[ "$1 $2" = "auth status" ] && { echo '{"loggedIn":true}'; exit 0; }\n`, true)
  escribir(join(repo, 'VERSION'), '0.2.99\n')
  escribir(join(repo, 'arbrain', 'scripts', 'instalar', 'requisitos.sh'), `mkdir -p "$HOME/.arbrain"\nprintf 'export PATH="${bin}:$PATH"\\nexport PY=python3\\n' > "$HOME/.arbrain/entorno.sh"\n. "$HOME/.arbrain/entorno.sh"\necho "REQUISITOS_OK node=v22 python=3 claude=2 sesion=si"\n`)
  escribir(join(repo, 'arbrain', 'scripts', 'servidor.mjs'), `import fs from 'node:fs'; import p from 'node:path'; const H = process.env.HOME
const a = process.argv.slice(2), marca = p.join(H, '.arbrain', 'corriendo')
if (a[0] === 'estado') console.log(fs.existsSync(marca) ? '[x] Corriendo (pid 1)' : '[x] No está corriendo.')
else if (a[0] === 'abrir' || a[0] === 'arranque-automatico') fs.appendFileSync(p.join(H, 'llamadas'), a.join(' ') + '\\n')
else { setTimeout(() => fs.writeFileSync(marca, ''), 300); setTimeout(() => {}, 2000) }
`)
  // Como el de verdad cuando la descarga se rinde: salida 5 y su motivo en español en stderr.
  escribir(join(repo, 'arbrain', 'scripts', 'escritorio.mjs'), `import fs from 'node:fs'; import p from 'node:path'
fs.appendFileSync(p.join(process.env.HOME, 'llamadas'), 'app ' + process.argv.slice(2).join(' ') + '\\n')
console.error('[escritorio] no pude bajar la app: la descarga se cortó 6 veces (aborted)'); process.exit(${codigoApp})
`)
  escribir(join(repo, 'arbrain', 'cerebro', 'sembrar.py'), 'print("ok")\n')
  const git = (...a: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: repo, encoding: 'utf8' })
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'v0.2.99')
  const correr = (...op: string[]) => {
    const r = spawnSync('bash', [join(RAIZ, 'scripts', 'instalar', 'instalar.sh'), repo, ...op], {
      encoding: 'utf8', timeout: 60_000,
      env: { NODE_ENV: 'test', HOME: home, PATH: `${bin}:${process.env.PATH}`, ARBRAIN_INSTALAR_PLAZO_S: '8', ARBRAIN_INSTALAR_SIN_ARRANQUE_AUTO: '1' },
    })
    return { ...r, ultima: r.stdout.trim().split('\n').pop() ?? '' }
  }
  const llamadas = () => (existsSync(join(home, 'llamadas')) ? readFileSync(join(home, 'llamadas'), 'utf8').trim().split('\n') : [])
  return { home, correr, llamadas }
}

test('instalar.sh: si la descarga de la app se rinde (5), lo dice claro en el idioma de la persona, abre el navegador y repetir el bloque reintenta', () => {
  const en = casa(5)
  const r = en.correr('--idioma=en')
  assert.match(r.ultima, /^INSTALAR_OK version=0\.2\.99 sesion=si app=navegador /, r.stdout + r.stderr)
  const lineas = r.stdout.split('\n').filter((l) => l.startsWith('· app:'))
  assert.deepEqual(lineas, ["· app: I couldn't download the desktop app: the connection kept dropping. Neurona works the same in your browser. To get the app, install again later: nothing is lost."])
  assert.doesNotMatch(r.stdout, /Node\.js v|escritorio\]|descarga se cortó|Arbrain/, 'nada crudo ni en español ni con el nombre del autor')
  assert.ok(en.llamadas().includes('abrir --navegador'), 'el navegador queda abierto como respaldo')
  assert.match(readFileSync(join(en.home, '.arbrain', 'escritorio-instalar.log'), 'utf8'), /se cortó 6 veces/, 'el detalle queda en el registro')
  assert.ok(!existsSync(join(en.home, '.arbrain', 'instalado-0.2.99')), 'la versión no queda marcada «navegador»')
  en.correr('--idioma=en')
  assert.equal(en.llamadas().filter((l) => l.startsWith('app instalar')).length, 2, 'repetir el bloque vuelve a intentar la app')

  const es = casa(5)
  const r2 = es.correr('--idioma=es')
  assert.ok(r2.stdout.includes('· app: No pude bajar la app de escritorio: la conexión se cortó varias veces. Neurona funciona igual en tu navegador.'), r2.stdout)
})

test('instalar.sh: si la app no verifica con la firma (4), lo dice en su idioma y no la reintenta en cada corrida', () => {
  const en = casa(4)
  const r = en.correr('--idioma=en')
  assert.match(r.ultima, /app=navegador /)
  assert.ok(r.stdout.includes("· app: I didn't install the desktop app because I couldn't verify it with this version's signature."), r.stdout)
  assert.equal(readFileSync(join(en.home, '.arbrain', 'instalado-0.2.99'), 'utf8').trim(), 'navegador')
  en.correr('--idioma=en')
  assert.equal(en.llamadas().filter((l) => l.startsWith('app instalar')).length, 1)
})
