/**
 * Programa ya compilado del modo servidor (22 oct 2026, prueba de Windows de Daniel: «compilar tardó demasiado»).
 *
 * Cada versión publica, por plataforma, un `arbrain-programa-vX.Y.Z-<so>-<arq>.tar.gz` adjunto a su release con:
 *   web/      la web en edición cliente ya compilada (.next/standalone con static y public)
 *   daemon/   el daemon ya compilado con sus node_modules nativos de esa plataforma
 *   daemon/manos/ArbrainManos.app   solo en macOS, edición cliente
 *   node/     el Node fijado en scripts/node-embebido.json (el mismo ABI con el que se armaron los nativos)
 *   programa.json
 *
 * Confianza: las huellas SHA-256 de esos archivos viajan DENTRO del mensaje de la etiqueta firmada vX.Y.Z (líneas
 * `programa <so-arq> <sha256> <bytes>`). La misma firma que ya verifican INSTALAR y actualizar-arbrain cubre el
 * programa: aquí se vuelve a correr `git verify-tag` contra el ancla de la persona (~/.config/neurona/firmas-permitidas,
 * fuera del repo) y solo entonces se baja, se compara la huella y se usa. Sin ancla, sin etiqueta, con el código del
 * programa cambiado en su copia, o si algo no cuadra, se compila como siempre: nunca se usa algo sin verificar.
 *
 * Lo usa servidor.mjs (al iniciar y en la orden `empaquetar` de la CI). Sin dependencias.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join, relative } from 'node:path'
import { bajarReanudable, DescargaFallida } from './descarga.mjs'
import { en2 } from './idioma.mjs'

export const REPO_PUBLICO = 'neuronalabs-ai/neurona'

/** Rutas cuyo contenido determina el programa compilado (web + daemon). Si la copia difiere de la etiqueta, se compila. */
export const RUTAS_PROGRAMA = [
  'arbrain/src', 'arbrain/public', 'arbrain/next.config.ts', 'arbrain/package.json', 'arbrain/package-lock.json',
  'arbrain/tsconfig.json', 'arbrain/EDICION', 'arbrain/server/src', 'arbrain/server/package.json',
  'arbrain/server/package-lock.json', 'arbrain/server/empaquetado.json', 'arbrain/server/tsconfig.cliente.json',
  'arbrain/server/manos-windows', 'arbrain/server/manos-casa', 'arbrain/scripts/empaquetar-manos-mac.mjs',
  'arbrain/server/scripts/build-cliente.mjs', 'arbrain/server/scripts/copiar-recursos.mjs',
]

export const appManos = daemon => join(daemon, 'manos', 'ArbrainManos.app')
export function manosListas(daemon, sistema = process.platform) {
  if (sistema !== 'darwin') return true
  const contents = join(appManos(daemon), 'Contents')
  try {
    const exe = statSync(join(contents, 'MacOS', 'ArbrainManos'))
    const info = readFileSync(join(contents, 'Info.plist'), 'utf8')
    return exe.isFile() && !!(exe.mode & 0o111) &&
      /<key>CFBundleIdentifier<\/key>\s*<string>ai\.arbrain\.manos\.cliente<\/string>/.test(info) &&
      /<key>ArbrainEdicion<\/key>\s*<string>cliente<\/string>/.test(info)
  } catch { return false }
}

export const plataforma = (p = process.platform, a = process.arch) => `${p}-${a}`
export const nombreArchivo = (version, plat) => `arbrain-programa-v${version}-${plat}.tar.gz`
export const nodeDe = (dir, p = process.platform) => join(dir, 'node', p === 'win32' ? 'node.exe' : 'node')

/** Líneas `programa <plat> <sha256> <bytes>` del mensaje de una etiqueta. Puro (lo prueban tests/servidor). */
export function huellasDelMensaje(texto) {
  const o = {}
  for (const l of String(texto).split(/\r?\n/)) {
    const m = /^programa ([a-z0-9]+-[a-z0-9]+) ([0-9a-f]{64}) (\d+)$/.exec(l.trim())
    if (m) o[m[1]] = { sha256: m[2], bytes: Number(m[3]) }
  }
  return o
}

/** Bloque que publicar-version.sh pone en el mensaje de la etiqueta. Puro. */
export function bloqueDeHuellas(archivos) {
  return archivos.map(({ plat, sha256, bytes }) => `programa ${plat} ${sha256} ${bytes}`).join('\n')
}

function git(repo, args, extra = {}) {
  return spawnSync('git', args, { cwd: repo, encoding: 'utf8', windowsHide: true, ...extra })
}

/** ssh-keygen con `-Y verify`: en Windows, el de Git (el de System32 puede ser viejo). */
function sshKeygen(repo) {
  if (process.platform !== 'win32') return 'ssh-keygen'
  const exec = git(repo, ['--exec-path']).stdout?.trim()
  if (exec) {
    // <git>/mingw64/libexec/git-core → <git>/usr/bin/ssh-keygen.exe
    const candidato = join(exec, '..', '..', '..', 'usr', 'bin', 'ssh-keygen.exe')
    if (existsSync(candidato)) return candidato
  }
  return 'ssh-keygen'
}

/** ¿La etiqueta está firmada por una llave del ancla? Devuelve el mensaje de la etiqueta o un motivo. */
export function etiquetaVerificada(repo, etiqueta, ancla = join(homedir(), '.config', 'neurona', 'firmas-permitidas')) {
  if (!existsSync(ancla)) return { motivo: 'no hay ancla de firmas en ~/.config/neurona' }
  if (git(repo, ['rev-parse', '-q', '--verify', `refs/tags/${etiqueta}`]).status !== 0) return { motivo: `la copia no tiene la etiqueta ${etiqueta}` }
  if (git(repo, ['cat-file', '-t', etiqueta]).stdout?.trim() !== 'tag') return { motivo: `${etiqueta} no es una etiqueta anotada` }
  const v = git(repo, ['-c', 'gpg.format=ssh', '-c', `gpg.ssh.program=${sshKeygen(repo)}`, '-c', `gpg.ssh.allowedSignersFile=${ancla}`, 'verify-tag', etiqueta])
  if (v.status !== 0) return { motivo: `la firma de ${etiqueta} no verifica (${(v.stderr || '').trim().split('\n').pop()})` }
  const mensaje = git(repo, ['tag', '-l', '--format=%(contents)', etiqueta]).stdout ?? ''
  return { mensaje }
}

/** ¿El código del programa en la copia es exactamente el de la etiqueta (sin cambios, ni confirmados ni sueltos)? */
export function fuenteIgualALaEtiqueta(repo, etiqueta, rutas = RUTAS_PROGRAMA) {
  const presentes = rutas.filter((r) => existsSync(join(repo, r)))
  if (git(repo, ['diff', '--quiet', etiqueta, '--', ...presentes]).status !== 0) return false
  const sueltos = git(repo, ['status', '--porcelain', '--untracked-files=all', '--', ...presentes]).stdout ?? ''
  return sueltos.trim() === ''
}

export function sha256Archivo(ruta) {
  return new Promise((ok, mal) => {
    const h = createHash('sha256')
    createReadStream(ruta).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', mal)
  })
}

function tar() {
  // En Windows, el tar del sistema (bsdtar) entiende rutas C:\…; el de Git Bash (GNU) no.
  const tarWindows = join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
  return process.platform === 'win32' && existsSync(tarWindows) ? tarWindows : 'tar'
}

/**
 * Carpetas de versiones anteriores que se pueden quitar: las `v<x.y.z>-…` que no son la nueva (`destino`) ni la que
 * contiene el Node que corre este proceso (`enUso`). Pura.
 */
export function programasAnteriores(nombres, dirProgramas, destino, enUso = process.execPath) {
  const dentro = (d) => { const r = relative(join(dirProgramas, d), enUso); return r !== '' && !r.startsWith('..') && !isAbsolute(r) }
  return nombres.filter((d) => join(dirProgramas, d) !== destino && /^v\d+\.\d+\.\d+-/.test(d) && !dentro(d))
}

/**
 * Deja listo el programa ya compilado de esta versión y plataforma en `<programa>/v<ver>-<plat>/` o devuelve null con
 * el motivo en `avisar` (entonces se compila como antes). Nunca lanza.
 *
 * 26.12.17: la descarga reanuda con `Range` si se corta (los adjuntos del release contestan 206) y comprueba la huella
 * sha256 de la etiqueta firmada (`descarga.mjs`). Si se acaban los intentos por la red, devuelve `{ sinBajar }` con un
 * aviso claro en el idioma de la persona y deja lo bajado en `<programa>/<archivo>.parcial`: la siguiente corrida (repetir
 * el bloque de instalar, «Encender ahora» de la app) sigue desde ahí. Compilar no sirve en ese caso: también necesita la
 * red, tarda mucho y solo daba errores de npm.
 *
 * @param {{ repo: string, dirProgramas: string, version: string, avisar?: (mensaje: string) => void, ancla?: string, idioma?: 'es' | 'en' }} opciones
 */
export async function programaYaCompilado({ repo, dirProgramas, version, avisar = () => {}, ancla, idioma = 'es' }) {
  const plat = plataforma()
  const etiqueta = `v${version}`
  const t = (es, en) => en2(idioma, es, en)
  const destino = join(dirProgramas, `v${version}-${plat}`)
  const rutas = { dir: destino, web: join(destino, 'web'), daemon: join(destino, 'daemon'), node: nodeDe(destino) }
  const noUsar = (motivo) => { avisar(t(`Compilo aquí en vez de usar el programa ya compilado: ${motivo}.`, `Building here instead of using the ready-made program: ${motivo}.`)); return null }
  try {
    if (process.env.ARBRAIN_PROGRAMA === 'compilar') return null
    if (!/^\d+\.\d+\.\d+$/.test(version)) return noUsar('versión desconocida')
    const firmada = etiquetaVerificada(repo, etiqueta, ancla)
    if (!firmada.mensaje) return noUsar(firmada.motivo)
    if (!fuenteIgualALaEtiqueta(repo, etiqueta)) return noUsar(`tu copia cambió el código de la app respecto de ${etiqueta}`)
    const huella = huellasDelMensaje(firmada.mensaje)[plat]
    if (!huella) return noUsar(`${etiqueta} no trae programa para ${plat}`)

    // Ya estaba bajado y verificado para esta misma huella.
    const marca = join(destino, '.verificado')
    if (existsSync(marca) && readFileSync(marca, 'utf8').trim() === huella.sha256 && existsSync(rutas.node) && manosListas(rutas.daemon)) return rutas

    mkdirSync(dirProgramas, { recursive: true })
    // Nombre fijo (sin pid): si la descarga se corta y se acaban los intentos, la siguiente corrida la retoma.
    const archivo = join(dirProgramas, `${nombreArchivo(version, plat)}.parcial`)
    // ARBRAIN_PROGRAMA_BASE solo cambia DE DÓNDE se baja (pruebas, espejo): la huella sigue saliendo de la etiqueta firmada.
    const base = process.env.ARBRAIN_PROGRAMA_BASE?.trim() || `https://github.com/${REPO_PUBLICO}/releases/download/${etiqueta}`
    const url = `${base.replace(/\/+$/, '')}/${nombreArchivo(version, plat)}`
    const mbTotal = Math.round(huella.bytes / 1e6)
    const ya = existsSync(archivo) ? statSync(archivo).size : 0
    avisar(ya > 0 && ya < huella.bytes
      ? t(`Sigo bajando Neurona ${etiqueta} desde donde se quedó (${Math.round(ya / 1e6)} de ${mbTotal} MB)…`, `Resuming the Neurona ${etiqueta} download where it stopped (${Math.round(ya / 1e6)} of ${mbTotal} MB)…`)
      : t(`Bajando Neurona ${etiqueta} ya compilada para tu sistema (${mbTotal} MB)…`, `Downloading Neurona ${etiqueta}, ready-made for your system (${mbTotal} MB)…`))
    let siguiente = 0.25
    const progreso = (llevo) => { while (llevo / huella.bytes >= siguiente && siguiente < 1) { avisar(`  ${Math.round(siguiente * 100)} %`); siguiente += 0.25 } }
    try {
      const r = await bajarReanudable(url, archivo, { bytes: huella.bytes, sha256: huella.sha256, avisar, idioma, progreso, conservar: true })
      if (r.intentos > 1 || r.reanudada) avisar(t(`Bajada completa${r.reanudada ? ', reanudando donde se cortó' : ''} (${r.intentos} ${r.intentos === 1 ? 'intento' : 'intentos'}).`, `Download complete${r.reanudada ? ', resumed where it was cut off' : ''} (${r.intentos} ${r.intentos === 1 ? 'attempt' : 'attempts'}).`))
    } catch (e) {
      if (e instanceof DescargaFallida && e.reintentable) {
        const guardado = existsSync(archivo) ? Math.round(statSync(archivo).size / 1e6) : 0
        const sinBajar = t(
          `No pude bajar Neurona ${etiqueta}: la conexión se cortó varias veces (llevo ${guardado} de ${mbTotal} MB, guardados). Revisa tu internet y vuelve a intentarlo: sigue desde donde se quedó.`,
          `I couldn't download Neurona ${etiqueta}: the connection kept dropping (${guardado} of ${mbTotal} MB saved). Check your internet and try again: it resumes where it stopped.`)
        avisar(sinBajar)
        return { sinBajar, motivo: e.message }
      }
      return noUsar(e?.message ?? String(e))
    }
    try {
      const tmp = `${destino}.tmp-${process.pid}`
      rmSync(tmp, { recursive: true, force: true })
      mkdirSync(tmp, { recursive: true })
      const x = spawnSync(tar(), ['-xzf', archivo, '-C', tmp], { encoding: 'utf8', windowsHide: true })
      if (x.status !== 0) { rmSync(tmp, { recursive: true, force: true }); return noUsar(`no pude descomprimirlo (${(x.stderr || '').trim().slice(0, 200)})`) }
      const info = JSON.parse(readFileSync(join(tmp, 'programa.json'), 'utf8'))
      if (info.version !== version || info.plataforma !== plat) { rmSync(tmp, { recursive: true, force: true }); return noUsar('el paquete dice otra versión o plataforma') }
      if (!manosListas(join(tmp, 'daemon'))) {
        rmSync(tmp, { recursive: true, force: true })
        return noUsar('el programa no contiene ArbrainManos de la edición cliente')
      }
      const prueba = spawnSync(nodeDe(tmp), ['-e', 'process.stdout.write(process.versions.modules)'], { encoding: 'utf8', windowsHide: true })
      if (prueba.status !== 0 || String(prueba.stdout).trim() !== String(info.abi)) { rmSync(tmp, { recursive: true, force: true }); return noUsar('el Node del paquete no arranca en este equipo') }
      rmSync(destino, { recursive: true, force: true })
      renameSync(tmp, destino)
      writeFileSync(marca, `${huella.sha256}\n`)
    } finally {
      rmSync(archivo, { force: true })
    }
    // Versiones anteriores ya compiladas: son nuestras y se regeneran; se quitan (queda esta). Nunca la del Node que
    // corre este proceso: al actualizar, el reinicio y este supervisor siguen con el Node de la versión anterior y lo
    // necesitan para sus pasos siguientes (3-dic, 26.12.10 → 26.12.11: «Hubo un error al reiniciar»). Se va en la próxima.
    // Los `.parcial` de otras versiones tampoco sirven ya.
    for (const d of programasAnteriores(readdirSync(dirProgramas), dirProgramas, destino)) rmSync(join(dirProgramas, d), { recursive: true, force: true })
    for (const d of readdirSync(dirProgramas)) if (d.endsWith('.parcial')) rmSync(join(dirProgramas, d), { force: true })
    avisar(t(`Programa ${etiqueta} verificado con la firma de la versión: no hace falta compilar.`, `Program ${etiqueta} verified with the version's signature: no need to build.`))
    return rutas
  } catch (e) {
    return noUsar(e?.message ?? String(e))
  }
}

/**
 * CI (programa.yml): arma `<salida>/arbrain-programa-vX-<plat>.tar.gz` a partir de la web y el daemon recién
 * compilados y del Node fijado (verificado por fetch-node.mjs contra su hash del repo).
 */
export async function armarPaquete({ salida, version, web, daemon, arbrain, registrar }) {
  const plat = plataforma()
  const { asegurarNode, tripleDeEstaMaquina } = await import('../fetch-node.mjs')
  const fijado = JSON.parse(readFileSync(join(arbrain, 'scripts', 'node-embebido.json'), 'utf8'))
  if (Number(process.versions.modules) !== Number(fijado.abi)) {
    throw new Error(`empaquetar exige Node ${fijado.version.split('.')[0]} (ABI ${fijado.abi}); corre con ${process.version}`)
  }
  const raiz = join(salida, `programa-${plat}`)
  rmSync(raiz, { recursive: true, force: true })
  mkdirSync(join(raiz, 'node'), { recursive: true })
  registrar(`Armando el paquete en ${raiz}`)
  // verbatimSymlinks: los enlaces (node_modules/.bin) quedan relativos como los dejó npm. Sin él, cpSync los vuelve
  // absolutos a la carpeta de armado: rotos en la Mac del cliente y con la ruta de quien compiló (2 dic 2026).
  cpSync(web, join(raiz, 'web'), { recursive: true, verbatimSymlinks: true })
  cpSync(daemon, join(raiz, 'daemon'), { recursive: true, verbatimSymlinks: true })
  if (!manosListas(join(raiz, 'daemon'))) throw new Error('Falta ArbrainManos de la edición cliente en el paquete para Mac.')
  const node = await asegurarNode(tripleDeEstaMaquina())
  cpSync(node, nodeDe(raiz))
  writeFileSync(join(raiz, 'programa.json'), JSON.stringify({
    version, plataforma: plat, node: fijado.version, abi: fijado.abi, armado: new Date().toISOString(),
  }, null, 1) + '\n')
  // El paquete arranca con SU Node: carga lo nativo del daemon.
  const prueba = spawnSync(nodeDe(raiz), ['-e', "const D=require('better-sqlite3');new D(':memory:').prepare('select 1').get();require.resolve('@anthropic-ai/claude-agent-sdk')"], { cwd: join(raiz, 'daemon'), encoding: 'utf8' })
  if (prueba.status !== 0) throw new Error(`el daemon del paquete no carga con su Node: ${prueba.stderr}`)
  const archivo = join(salida, nombreArchivo(version, plat))
  rmSync(archivo, { force: true })
  const t = spawnSync(tar(), ['-czf', archivo, '-C', raiz, '.'], { encoding: 'utf8', stdio: 'inherit' })
  if (t.status !== 0) throw new Error('tar falló')
  const sha256 = await sha256Archivo(archivo)
  const bytes = statSync(archivo).size
  writeFileSync(`${archivo}.huella`, `programa ${plat} ${sha256} ${bytes}\n`)
  registrar(`Listo: ${archivo} (${(bytes / 1e6).toFixed(1)} MB, sha256 ${sha256.slice(0, 12)}…)`)
  rmSync(raiz, { recursive: true, force: true })
  return { archivo, plat, sha256, bytes }
}

