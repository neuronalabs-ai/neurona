#!/usr/bin/env node
/**
 * Compila Neurona Manos UNA vez, en nuestra Mac (decisión de Fable 2-dic, «manos y ojos locales»).
 *
 * Misma receta que `arbrain/scripts/empaquetar-manos-mac.mjs` de Daniel (`swift build` de `arbrain/server/manos-casa`,
 * firma ad hoc con hardened runtime, edición cliente), sin tocar su guion, con tres diferencias:
 *   - nombre en pantalla «Neurona Manos» e identidad propia (`neurona/manos.mjs`);
 *   - versión propia: la ficha NO lleva la versión de Neurona. Su clave sale del código de las manos y de esta receta;
 *     si no cambian, la clave no cambia y NO se recompila: se reutiliza el mismo archivo, con la misma huella.
 *     Así la app instalada no cambia entre versiones y macOS no vuelve a pedir Accesibilidad ni Grabación de pantalla;
 *   - sale como un .zip (`ditto`) guardado en el almacén, con su huella; la línea para la etiqueta la da `--linea`;
 *   - sin rutas de quien compila (2 dic 2026): `-file-prefix-map` cambia la carpeta del código y la de compilación por
 *     `/neurona/manos-casa` y `/neurona/build` (las rutas de `#file`/`#filePath` y la depuración), `strip -S -x` quita
 *     los símbolos locales y de depuración, y el candado de `privacidad.mjs` revisa la app antes de comprimirla.
 *     Esta receta cambió la clave (receta 2): la app nueva tiene otra huella y macOS pedirá otra vez Accesibilidad y
 *     Grabación de pantalla. Es la primera versión pública (aún no hay clientes): nadie pierde permisos ya dados.
 *
 * Uso:
 *   node neurona/empaquetar-manos.mjs            compila si hace falta y deja el archivo en el almacén
 *   node neurona/empaquetar-manos.mjs --linea    solo imprime la línea `manos …` para el mensaje de la etiqueta
 *   node neurona/empaquetar-manos.mjs --clave    solo imprime la clave del código actual
 * Almacén: NEURONA_MANOS_ALMACEN o ~/Development/neurona-manos-compiladas (fuera de git; el archivo se sube como
 * adjunto de cada versión, siempre el mismo mientras la clave no cambie).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describir, revisarCarpeta } from './privacidad.mjs'
import { BUNDLE_ID, EJECUTABLE, NOMBRE_APP, firmaDe, lineaManos, nombreArchivo, revisarApp, sha256Archivo } from './manos.mjs'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FUENTE = join(RAIZ, 'arbrain', 'server', 'manos-casa')
const ALMACEN = process.env.NEURONA_MANOS_ALMACEN?.trim() || join(homedir(), 'Development', 'neurona-manos-compiladas')
/** Versión propia de la app de manos. Solo sube si cambia la receta o el código (la clave lo detecta igual). */
export const VERSION_MANOS = '1.0.0'
/** Primera entrega: Apple Silicon y macOS 15 o más (Package.swift pide 15; Fable M3). */
const ARQ = 'arm64'
const PLAT = 'darwin-arm64'
const MINIMO_MACOS = '15.0'

/** El Info.plist. Sin la versión de Neurona: solo cambia si cambia esta receta. */
export function infoPlist() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>${NOMBRE_APP}</string>
  <key>CFBundleDisplayName</key><string>${NOMBRE_APP}</string>
  <key>CFBundleIdentifier</key><string>${BUNDLE_ID}</string>
  <key>CFBundleVersion</key><string>${VERSION_MANOS}</string>
  <key>CFBundleShortVersionString</key><string>${VERSION_MANOS}</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleExecutable</key><string>${EJECUTABLE}</string>
  <key>LSMinimumSystemVersion</key><string>${MINIMO_MACOS}</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
  <key>ArbrainEdicion</key><string>cliente</string>
  <key>NSAccessibilityUsageDescription</key><string>Neurona usa Accesibilidad para leer y operar las apps que le pidas, en segundo plano y sin mover tu cursor. Lo irreversible (enviar, borrar, pagar, publicar) siempre te lo pregunta antes.</string>
  <key>NSScreenCaptureUsageDescription</key><string>Neurona captura una ventana solo cuando el árbol de accesibilidad no alcanza para leerla.</string>
</dict>
</plist>
`
}

/** Archivos que definen el binario: Package.swift, Package.resolved y Sources/ (las pruebas y los íconos no). */
function archivosDelCodigo(dir = FUENTE) {
  const lista = []
  const recorrer = (d) => {
    for (const n of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (n.name.startsWith('.')) continue
      const p = join(d, n.name)
      if (n.isDirectory()) recorrer(p)
      else lista.push(p)
    }
  }
  for (const f of ['Package.swift', 'Package.resolved']) if (existsSync(join(dir, f))) lista.push(join(dir, f))
  recorrer(join(dir, 'Sources'))
  return lista
}

/** Clave de 12 hex: código de las manos + esta receta (ficha, arquitectura, mínimo, banderas). */
export function claveManos(dir = FUENTE) {
  const h = createHash('sha256')
  h.update(`receta neurona-manos 2 ${VERSION_MANOS} ${ARQ} ${MINIMO_MACOS} -c release file-prefix-map strip-Sx firma-adhoc-runtime\n`)
  h.update(infoPlist())
  for (const f of archivosDelCodigo(dir)) {
    h.update(`\0${relative(dir, f)}\0`)
    h.update(readFileSync(f))
  }
  return h.digest('hex').slice(0, 12)
}

/** `-file-prefix-map` (y su par de C) para cada carpeta, en su forma escrita y en la real (/tmp → /private/tmp). */
function mapasSinRutas(pares) {
  const banderas = []
  for (const [de, a] of pares) {
    for (const ruta of new Set([de, realpathSync(de)])) banderas.push('-Xswiftc', '-file-prefix-map', '-Xswiftc', `${ruta}=${a}`, '-Xcc', `-ffile-prefix-map=${ruta}=${a}`)
  }
  return banderas
}

const fichaDe = (clave) => join(ALMACEN, `${nombreArchivo(clave, PLAT).replace(/\.zip$/, '')}.json`)

function correr(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { stdio: 'inherit', ...opts })
}

/** Devuelve la ficha del archivo de esta clave; compila solo si el almacén no lo tiene. */
export async function empaquetar({ avisar = console.log } = {}) {
  if (process.platform !== 'darwin' || process.arch !== ARQ) throw new Error(`[manos] se compila en una Mac con Apple Silicon (esta es ${process.platform}-${process.arch})`)
  const clave = claveManos()
  const zip = join(ALMACEN, nombreArchivo(clave, PLAT))
  const ficha = fichaDe(clave)
  if (existsSync(zip) && existsSync(ficha)) {
    const f = JSON.parse(readFileSync(ficha, 'utf8'))
    const sha = await sha256Archivo(zip)
    if (sha !== f.sha256) throw new Error(`[manos] el archivo del almacén cambió (${sha.slice(0, 12)} ≠ ${f.sha256.slice(0, 12)}): no lo uso. Revisa ${zip}`)
    avisar(`[manos] clave ${clave} ya compilada el ${f.compilada}: NO recompilo (misma huella ${sha.slice(0, 12)}…).`)
    return f
  }

  mkdirSync(ALMACEN, { recursive: true })
  const obra = join(tmpdir(), `neurona-manos-${clave}-${process.pid}`)
  rmSync(obra, { recursive: true, force: true })
  const scratch = join(obra, 'build')
  mkdirSync(scratch, { recursive: true })
  const objetivo = ['-Xswiftc', '-target', '-Xswiftc', `${ARQ}-apple-macosx${MINIMO_MACOS}`, ...mapasSinRutas([[FUENTE, '/neurona/manos-casa'], [scratch, '/neurona/build']])]
  avisar(`[manos] clave ${clave}: swift build -c release (${ARQ}, macOS ${MINIMO_MACOS}+)`)
  correr('swift', ['build', '-c', 'release', '--package-path', FUENTE, '--scratch-path', scratch, '--product', 'ManosCasa', ...objetivo])
  const bin = execFileSync('swift', ['build', '-c', 'release', '--package-path', FUENTE, '--scratch-path', scratch, '--show-bin-path', ...objetivo], { encoding: 'utf8' }).trim()
  const exe = join(bin, 'ManosCasa')
  if (!existsSync(exe)) throw new Error(`[manos] swift no dejó ${exe}`)
  correr('strip', ['-S', '-x', exe])

  const app = join(obra, 'salida', `${NOMBRE_APP}.app`)
  mkdirSync(join(app, 'Contents', 'MacOS'), { recursive: true })
  execFileSync('cp', [exe, join(app, 'Contents', 'MacOS', EJECUTABLE)])
  chmodSync(join(app, 'Contents', 'MacOS', EJECUTABLE), 0o755)
  writeFileSync(join(app, 'Contents', 'Info.plist'), infoPlist())
  writeFileSync(join(app, 'Contents', 'PkgInfo'), 'APPL????')
  // Sin ícono: el de manos-casa es el logo de Arbrain y Neurona Manos no lleva marca ajena en pantalla.

  // Ad hoc + hardened runtime, como Daniel. Sin identidad de nadie.
  correr('codesign', ['--force', '--options', 'runtime', '--timestamp=none', '--sign', '-', app])
  correr('codesign', ['--verify', '--strict', app])
  const filtra = revisarCarpeta(join(obra, 'salida'))
  if (filtra.length) throw new Error(`[manos] la app trae rutas o datos de esta máquina:\n  · ${describir(NOMBRE_APP, filtra).join('\n  · ')}`)
  const motivo = revisarApp(app)
  if (motivo) throw new Error(`[manos] la app armada no pasa su revisión: ${motivo}`)
  const { cdhash } = firmaDe(app)

  correr('ditto', ['-c', '-k', '--keepParent', app, zip])
  const sha256 = await sha256Archivo(zip)
  const bytes = statSync(zip).size
  const swift = (spawnSync('swift', ['--version'], { encoding: 'utf8' }).stdout || '').split('\n').find((l) => l.includes('Swift version'))?.trim() ?? ''
  const commit = spawnSync('git', ['-C', RAIZ, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout?.trim() ?? ''
  const f = { clave, plat: PLAT, archivo: nombreArchivo(clave, PLAT), sha256, bytes, cdhash, bundle_id: BUNDLE_ID, version_manos: VERSION_MANOS, minimo_macos: MINIMO_MACOS, swift, commit, compilada: new Date().toISOString() }
  writeFileSync(ficha, JSON.stringify(f, null, 1) + '\n')
  rmSync(obra, { recursive: true, force: true })
  avisar(`[manos] listo: ${zip} (${bytes} bytes, sha256 ${sha256}, cdhash ${cdhash})`)
  return f
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes('--clave')) {
      console.log(claveManos())
    } else if (process.argv.includes('--linea')) {
      const clave = claveManos()
      if (!existsSync(fichaDe(clave))) throw new Error(`[manos] la clave ${clave} no está compilada: corre primero node neurona/empaquetar-manos.mjs`)
      console.log(lineaManos(JSON.parse(readFileSync(fichaDe(clave), 'utf8'))))
    } else {
      const f = await empaquetar()
      console.log(lineaManos(f))
    }
  } catch (e) {
    console.error(e?.message ?? e)
    process.exit(1)
  }
}
