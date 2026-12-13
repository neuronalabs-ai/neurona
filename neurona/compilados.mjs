#!/usr/bin/env node
/**
 * Pieza A7: los compilados de una versión de Neurona para Mac con Apple Silicon, armados UNA vez en nuestra Mac.
 *
 *   node neurona/compilados.mjs <AA.M.N> [--salida <carpeta>] [--ref <commit>]
 *
 * Arma, desde una copia limpia del commit (por omisión HEAD; lo no guardado NO entra), con los guiones de Daniel:
 *   arbrain-programa-v<V>-darwin-arm64.tar.gz     el programa/motor (web + daemon + su Node): `servidor.mjs empaquetar`
 *   arbrain-escritorio-v<V>-darwin-arm64.tar.gz   la ventana Neurona.app: `arbrain/escritorio/empaquetar.mjs`
 *   neurona-manos-<clave>-darwin-arm64.zip        Neurona Manos: `neurona/empaquetar-manos.mjs` (no se recompila si su
 *                                                 código no cambió: mismo archivo, misma huella, permisos conservados)
 *   neurona-voz-<clave>-darwin-arm64.zip          el módulo de voz: `neurona/empaquetar-voz.mjs` (igual que las manos:
 *                                                 no se rearma si no cambia el commit del módulo; micrófono conservado)
 * y `huellas.txt`, los cuatro renglones que van DENTRO del mensaje de la etiqueta firmada:
 *   programa darwin-arm64 <sha256> <bytes> · escritorio darwin-arm64 <sha256> <bytes> · manos darwin-arm64 <clave> <sha256> <bytes>
 *   · voz darwin-arm64 <clave> <sha256> <bytes>
 *
 * Por qué una copia limpia: la Mac del cliente usa el programa ya compilado solo si su código es IGUAL al de la etiqueta
 * (`programa.mjs › fuenteIgualALaEtiqueta`). Armarlo desde lo guardado garantiza que lo que se firma es lo que se compiló.
 * La VERSION se escribe solo en esa copia (la etiqueta la pone después `neurona/sello/etiquetar.mjs`).
 *
 * Windows (13-dic-2026, instalador de Windows): `--windows <carpeta>` suma lo que arma la CI privada de Neurona Labs
 * (neuronalabs-ai/neurona-ci, runner Windows, flujos programa.yml y escritorio.yml del mismo commit): los
 * `arbrain-programa-v<V>-win32-x64.tar.gz` y `arbrain-escritorio-v<V>-win32-x64.tar.gz` con sus `.huella`. Se
 * comprueban (versión dentro del programa, huella, tamaño, sin rutas de quien arma) y sus renglones entran en
 * huellas.txt. También arma `Instalar-Neurona.exe` (neurona/windows/construir-instalador.sh, makensis) para el release.
 *
 * Después (no lo hace este guion; necesita el sello y subir):
 *   node neurona/sello/etiquetar.mjs <V> --llave <sello> --extra <salida>/huellas.txt
 *   candado + revisión de secretos → git push origin main v<V>
 *   gh release create v<V> --repo neuronalabs-ai/neurona --verify-tag <salida>/*.tar.gz <salida>/*.zip
 * El repo es público: la Mac del cliente baja los tres sin credencial y comprueba cada huella contra la etiqueta.
 *
 * Salida por omisión: ~/Development/neurona-compilados/v<V>/ (fuera de git).
 *
 * Sin rutas de quien arma (2 dic 2026): la copia limpia va en una carpeta neutra (/tmp/neurona-armado-v<V>-<pid>, no
 * la temporal de esta Mac, cuyo nombre la identifica), cada empaquetador remapea sus rutas (cargo, swift) y
 * `revisarSalida` abre cada adjunto con el candado de `privacidad.mjs`: si alguno trae `/Users/<nombre>`, el usuario,
 * la carpeta personal o temporal, el equipo, el git de quien arma o un dato de su lista privada, NO se arma.
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { esVersionNeurona } from './sello/etiquetar.mjs'
import { describir, prohibidosDeEstaMaquina, revisarAdjunto } from './privacidad.mjs'
import { huellasDelMensaje, nombreArchivo as nombrePrograma, sha256Archivo } from '../arbrain/scripts/servidor/programa.mjs'
import { huellasManos, nombreArchivo as nombreManos } from './manos.mjs'
import { huellasVoz, nombreArchivoVoz } from './voz/modulo.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PLAT = 'darwin-arm64'
export const nombreEscritorio = (version, plat = PLAT) => `arbrain-escritorio-v${version}-${plat}.tar.gz`

/** Renglones `escritorio <plat> <sha256> <bytes>` de un texto. Puro (escritorio.mjs lee el mismo formato). */
export function huellasEscritorio(texto) {
  const o = {}
  for (const l of String(texto).split(/\r?\n/)) {
    const m = /^escritorio ([a-z0-9]+-[a-z0-9]+) ([0-9a-f]{64}) (\d+)$/.exec(l.trim())
    if (m) o[m[1]] = { sha256: m[2], bytes: Number(m[3]) }
  }
  return o
}

/**
 * Comprueba que cada archivo de `salida` mide y pesa lo que dicen los renglones y que ninguno trae rutas ni datos de
 * quien arma (lo abre entero: `privacidad.mjs`). Devuelve la lista de problemas. `prohibidos: null` salta el candado.
 */
export async function revisarSalida(salida, version, texto, { prohibidos = prohibidosDeEstaMaquina() } = {}) {
  const malos = []
  const p = huellasDelMensaje(texto)[PLAT], e = huellasEscritorio(texto)[PLAT], m = huellasManos(texto)[PLAT], v = huellasVoz(texto)[PLAT]
  const pares = [
    ['programa', p, p && nombrePrograma(version, PLAT)],
    ['escritorio', e, e && nombreEscritorio(version)],
    ['manos', m, m && nombreManos(m.clave, PLAT)],
    ['voz', v, v && nombreArchivoVoz(v.clave, PLAT)],
  ]
  for (const [que, h, archivo] of pares) {
    if (!h) { malos.push(`falta el renglón «${que} ${PLAT} …»`); continue }
    const ruta = join(salida, archivo)
    if (!existsSync(ruta)) { malos.push(`falta ${archivo}`); continue }
    const sha = await sha256Archivo(ruta)
    if (sha !== h.sha256 || statSync(ruta).size !== h.bytes) malos.push(`${archivo} no coincide con su renglón`)
    if (prohibidos) malos.push(...describir(archivo, revisarAdjunto(ruta, prohibidos)).map((l) => `trae rutas o datos de quien arma: ${l}`))
  }
  return malos
}

/**
 * Lo de Windows que armó la CI (`--windows <carpeta>`): copia a `salida` el programa y la app win32-x64, comprueba que
 * cada archivo es el de su `.huella`, que el programa dice esta versión y que nada trae rutas o datos de quien arma, y
 * arma Instalar-Neurona.exe. Devuelve los dos renglones para la etiqueta.
 */
async function sumarWindows(dir, salida, version, plat = 'win32-x64') {
  const lineas = []
  for (const [que, archivo, huella] of [
    ['programa', nombrePrograma(version, plat), `${nombrePrograma(version, plat)}.huella`],
    ['escritorio', nombreEscritorio(version, plat), `escritorio-${plat}.huella`],
  ]) {
    const linea = readFileSync(join(dir, huella), 'utf8').trim()
    const m = new RegExp(`^${que} ${plat} ([0-9a-f]{64}) (\\d+)$`).exec(linea)
    if (!m) throw new Error(`${huella} no es un renglón «${que} ${plat} <sha256> <bytes>»: ${linea}`)
    copyFileSync(join(dir, archivo), join(salida, archivo))
    const ruta = join(salida, archivo)
    if (await sha256Archivo(ruta) !== m[1] || statSync(ruta).size !== Number(m[2])) throw new Error(`${archivo} no coincide con ${huella}`)
    const malos = describir(archivo, revisarAdjunto(ruta, prohibidosDeEstaMaquina()))
    if (malos.length) throw new Error(`${archivo} trae rutas o datos de quien arma: ${malos.join(' · ')}`)
    if (que === 'programa') {
      const info = JSON.parse(execFileSync('tar', ['-xzOf', ruta, 'programa.json'], { encoding: 'utf8' }))
      if (info.version !== version || info.plataforma !== plat) throw new Error(`${archivo} dice ${info.version} ${info.plataforma}`)
    }
    lineas.push(linea)
  }
  correr('bash', ['neurona/windows/construir-instalador.sh', version], REPO)
  copyFileSync(join(REPO, 'neurona', 'windows', 'Instalar-Neurona.exe'), join(salida, 'Instalar-Neurona.exe'))
  // El mismo archivo con su nombre en inglés: el instalador elige el idioma por el nombre con que se descargó.
  copyFileSync(join(REPO, 'neurona', 'windows', 'Instalar-Neurona.exe'), join(salida, 'Install-Neurona.exe'))
  return lineas
}

function correr(cmd, args, cwd) {
  console.log(`[compilados] $ ${cmd} ${args.join(' ')}`)
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } })
  if (r.status !== 0) throw new Error(`${cmd} ${args[0] ?? ''} salió con ${r.status ?? r.error?.message}`)
}

async function main() {
  const argv = process.argv.slice(2)
  const valor = (b) => { const i = argv.indexOf(b); return i < 0 ? undefined : argv.splice(i, 2)[1] }
  const salida = resolve(valor('--salida') ?? join(homedir(), 'Development', 'neurona-compilados', `v${argv[0] ?? 'x'}`))
  const ref = valor('--ref') ?? 'HEAD'
  const windows = valor('--windows')
  const [version] = argv
  if (!esVersionNeurona(version)) throw new Error(`«${version ?? ''}» no es AA.M.N (ej. 26.12.1)`)
  if (`${process.platform}-${process.arch}` !== PLAT) throw new Error(`se arma en una Mac con Apple Silicon (esta es ${process.platform}-${process.arch})`)
  const abi = JSON.parse(readFileSync(join(REPO, 'arbrain', 'scripts', 'node-embebido.json'), 'utf8')).abi
  if (Number(process.versions.modules) !== Number(abi)) throw new Error(`hace falta Node ${abi === 127 ? 22 : `con ABI ${abi}`} (corre con ${process.version})`)
  const commit = execFileSync('git', ['-C', REPO, 'rev-parse', `${ref}^{commit}`], { encoding: 'utf8' }).trim()
  if (execFileSync('git', ['-C', REPO, 'status', '--porcelain'], { encoding: 'utf8' }).trim() && ref === 'HEAD') {
    console.log('[compilados] Aviso: hay cambios sin guardar; no entran (se arma lo guardado en HEAD).')
  }

  const obra = join('/tmp', `neurona-armado-v${version}-${process.pid}`)
  rmSync(obra, { recursive: true, force: true })
  mkdirSync(salida, { recursive: true })
  try {
    execFileSync('git', ['clone', '-q', '--no-local', '--no-checkout', REPO, obra])
    execFileSync('git', ['-C', obra, 'checkout', '-q', '--detach', commit])
    writeFileSync(join(obra, 'VERSION'), `${version}\n`)
    console.log(`[compilados] Neurona ${version} desde ${commit.slice(0, 12)} en ${obra}`)

    // 1 · Programa/motor (receta de Daniel: compila web y daemon, mete su Node y prueba que el daemon carga).
    correr(process.execPath, ['scripts/servidor.mjs', 'empaquetar', '--salida', salida, '--datos', join(obra, '.datos-empaquetar')], join(obra, 'arbrain'))
    // 2 · Ventana Neurona.app (receta de Daniel: cargo build, firma ad hoc).
    correr(process.execPath, ['arbrain/escritorio/empaquetar.mjs', '--version', version], obra)
    const dist = join(obra, 'arbrain', 'escritorio', 'dist')
    copyFileSync(join(dist, nombreEscritorio(version)), join(salida, nombreEscritorio(version)))
    // 3 · Neurona Manos (se reutiliza la del almacén si su código no cambió).
    correr(process.execPath, ['neurona/empaquetar-manos.mjs'], obra)
    const lineaManos = execFileSync(process.execPath, ['neurona/empaquetar-manos.mjs', '--linea'], { cwd: obra, encoding: 'utf8' }).trim()
    const clave = huellasManos(lineaManos)[PLAT]?.clave
    const almacen = process.env.NEURONA_MANOS_ALMACEN?.trim() || join(homedir(), 'Development', 'neurona-manos-compiladas')
    copyFileSync(join(almacen, nombreManos(clave, PLAT)), join(salida, nombreManos(clave, PLAT)))
    // 4 · El módulo de voz (se reutiliza el del almacén si el commit del módulo no cambió).
    correr(process.execPath, ['neurona/empaquetar-voz.mjs'], obra)
    const lineaVoz = execFileSync(process.execPath, ['neurona/empaquetar-voz.mjs', '--linea'], { cwd: obra, encoding: 'utf8' }).trim()
    const claveVoz = huellasVoz(lineaVoz)[PLAT]?.clave
    const almacenVoz = process.env.NEURONA_VOZ_ALMACEN?.trim() || join(homedir(), 'Development', 'neurona-voz-compiladas')
    copyFileSync(join(almacenVoz, nombreArchivoVoz(claveVoz, PLAT)), join(salida, nombreArchivoVoz(claveVoz, PLAT)))

    const lineas = [
      readFileSync(join(salida, `${nombrePrograma(version, PLAT)}.huella`), 'utf8').trim(),
      readFileSync(join(dist, `escritorio-${PLAT}.huella`), 'utf8').trim(),
      lineaManos,
      lineaVoz,
    ]
    if (windows) lineas.push(...await sumarWindows(resolve(windows), salida, version))
    const texto = lineas.join('\n') + '\n'
    const malos = await revisarSalida(salida, version, texto)
    if (malos.length) throw new Error(`la salida no cuadra:\n  · ${malos.join('\n  · ')}`)
    writeFileSync(join(salida, 'huellas.txt'), texto)
    writeFileSync(join(salida, 'compilados.json'), JSON.stringify({ version, commit, plataforma: PLAT, armado: new Date().toISOString(), node: process.version, lineas }, null, 1) + '\n')
    for (const f of readdirSync(salida)) if (f.endsWith('.huella')) rmSync(join(salida, f))
    console.log(`\n[compilados] Listo en ${salida}`)
    console.log(texto.trimEnd())
    console.log(`SALIDA=${salida}`)
    console.log(`SIGUIENTE=node neurona/sello/etiquetar.mjs ${version} --llave <sello> --extra ${join(salida, 'huellas.txt')}`)
    if (windows) console.log('SIGUIENTE_WINDOWS=gh release create … también con los .tar.gz de win32-x64, Instalar-Neurona.exe e Install-Neurona.exe (está en la salida)')
  } finally {
    rmSync(obra, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(`[compilados] NO SE ARMÓ: ${e?.message ?? e}`); process.exit(1) })
}
