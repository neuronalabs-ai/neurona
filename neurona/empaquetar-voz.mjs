#!/usr/bin/env node
/**
 * Arma el módulo de voz UNA vez, en nuestra Mac (pre-mortem M2 / pieza A7), igual que `empaquetar-manos.mjs`.
 *
 * Fuente: el repo abierto neuronalabs-ai/neurona-voz en el commit EXACTO que trae esta versión
 * (`arbrain/src/lib/voz/modulo.ts › COMMIT_VOZ`, el mismo que enlaza Ajustes › Voz en vivo, como pide la AGPL).
 * Receta: `ayudante-mac/construir.sh` (compila la mini-app «Neurona Voz»), firma ad hoc con hardened runtime y
 * `ayudante-mac/entitlements.plist` (sin él macOS niega el micrófono en silencio), `npm ci --omit=dev` y un .zip con la
 * carpeta «Neurona Voz» (NeuronaVoz.app, nucleo/, pastilla/, node_modules/, LICENSE, NOTICE, CREDITOS.md, README.md).
 *
 * La clave sale del commit del módulo y de esta receta: si no cambian, NO se rearma y se reutiliza el mismo archivo,
 * con la misma huella. Así la mini-app instalada no cambia entre versiones y la Mac no vuelve a pedir el micrófono.
 *
 * Sin rutas de quien arma (2 dic 2026): `construir.sh` compila con rutas relativas (`swiftc … main.swift …`) y sin
 * depuración, así que el binario no trae carpetas de esta máquina (comprobado en la clave afc4ab60f6cd); por eso la
 * receta NO cambia (cambiarla daría otra huella y la Mac volvería a pedir el micrófono). El candado de
 * `privacidad.mjs` revisa la carpeta armada antes de comprimirla y frena si eso deja de ser cierto.
 *
 *   node neurona/empaquetar-voz.mjs            arma si hace falta y deja el archivo en el almacén
 *   node neurona/empaquetar-voz.mjs --linea    solo imprime el renglón `voz …` para el mensaje de la etiqueta
 *   node neurona/empaquetar-voz.mjs --clave    solo imprime la clave
 * Fuente local del repo del módulo: NEURONA_VOZ_REPO (por omisión ~/Development/neurona-voz; si no tiene el commit,
 * se clona de GitHub). Almacén: NEURONA_VOZ_ALMACEN o ~/Development/neurona-voz-compiladas (fuera de git).
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { firmaDe, sha256Archivo } from './manos.mjs'
import { describir, revisarCarpeta } from './privacidad.mjs'
import { CARPETA, lineaVoz, nombreArchivoVoz, revisarModulo } from './voz/modulo.mjs'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ALMACEN = process.env.NEURONA_VOZ_ALMACEN?.trim() || join(homedir(), 'Development', 'neurona-voz-compiladas')
const FUENTE = process.env.NEURONA_VOZ_REPO?.trim() || join(homedir(), 'Development', 'neurona-voz')
const PLAT = 'darwin-arm64'
const RECETA = 'receta neurona-voz 1 construir.sh firma-adhoc-runtime+entitlements npm-ci-omit-dev'
const LLEVA = ['NeuronaVoz.app', 'nucleo', 'pastilla', 'node_modules', 'package.json', 'LICENSE', 'NOTICE', 'CREDITOS.md', 'README.md']

/** El commit del módulo que trae esta versión (12 hex), leído de src/lib/voz/modulo.ts. */
export function commitVoz(raiz = RAIZ) {
  const t = readFileSync(join(raiz, 'arbrain', 'src', 'lib', 'voz', 'modulo.ts'), 'utf8')
  const m = /export const COMMIT_VOZ = '([0-9a-f]{12})'/.exec(t)
  if (!m) throw new Error('[voz] no encuentro COMMIT_VOZ en arbrain/src/lib/voz/modulo.ts')
  return m[1]
}

/** Clave de 12 hex: commit del módulo + esta receta. Pura. */
export const claveVoz = (commit = commitVoz()) => createHash('sha256').update(`${RECETA}\n${commit}\n`).digest('hex').slice(0, 12)

const fichaDe = (clave) => join(ALMACEN, `${nombreArchivoVoz(clave, PLAT).replace(/\.zip$/, '')}.json`)
const correr = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts })

export async function empaquetar({ avisar = console.log } = {}) {
  if (`${process.platform}-${process.arch}` !== PLAT) throw new Error(`[voz] se arma en una Mac con Apple Silicon (esta es ${process.platform}-${process.arch})`)
  const commit = commitVoz()
  const clave = claveVoz(commit)
  const zip = join(ALMACEN, nombreArchivoVoz(clave, PLAT))
  const ficha = fichaDe(clave)
  if (existsSync(zip) && existsSync(ficha)) {
    const f = JSON.parse(readFileSync(ficha, 'utf8'))
    const sha = await sha256Archivo(zip)
    if (sha !== f.sha256) throw new Error(`[voz] el archivo del almacén cambió (${sha.slice(0, 12)} ≠ ${f.sha256.slice(0, 12)}): no lo uso. Revisa ${zip}`)
    avisar(`[voz] clave ${clave} (módulo ${commit}) ya armada el ${f.armado}: NO rearmo (misma huella ${sha.slice(0, 12)}…).`)
    return f
  }

  mkdirSync(ALMACEN, { recursive: true })
  const obra = join(tmpdir(), `neurona-voz-${clave}-${process.pid}`)
  rmSync(obra, { recursive: true, force: true })
  try {
    const local = existsSync(join(FUENTE, '.git')) && spawnSync('git', ['-C', FUENTE, 'cat-file', '-e', `${commit}^{commit}`]).status === 0
    correr('git', ['clone', '-q', '--no-checkout', local ? FUENTE : 'https://github.com/neuronalabs-ai/neurona-voz.git', obra])
    correr('git', ['-C', obra, 'checkout', '-q', '--detach', commit])
    const completo = execFileSync('git', ['-C', obra, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
    avisar(`[voz] módulo ${completo.slice(0, 12)} (${local ? 'copia local' : 'GitHub'}), clave ${clave}`)
    correr('bash', [join(obra, 'ayudante-mac', 'construir.sh')], { cwd: obra })
    const app = join(obra, 'ayudante-mac', 'build', 'NeuronaVoz.app')
    // Ad hoc + hardened runtime + micrófono. Sin identidad de nadie.
    correr('codesign', ['--force', '--options', 'runtime', '--timestamp=none', '--entitlements', join(obra, 'ayudante-mac', 'entitlements.plist'), '--sign', '-', app])
    correr('codesign', ['--verify', '--strict', app])
    correr('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: obra })

    const salida = join(obra, 'salida', CARPETA)
    mkdirSync(salida, { recursive: true })
    for (const n of LLEVA) {
      const desde = n === 'NeuronaVoz.app' ? app : join(obra, n)
      if (!existsSync(desde)) throw new Error(`[voz] falta ${n} en el módulo`)
      correr('ditto', [desde, join(salida, n)])
    }
    const filtra = revisarCarpeta(join(obra, 'salida'))
    if (filtra.length) throw new Error(`[voz] el módulo trae rutas o datos de esta máquina:\n  · ${describir(CARPETA, filtra).join('\n  · ')}`)
    const motivo = revisarModulo(salida)
    if (motivo) throw new Error(`[voz] el módulo armado no pasa su revisión: ${motivo}`)
    const { cdhash } = firmaDe(join(salida, 'NeuronaVoz.app'))
    correr('ditto', ['-c', '-k', '--keepParent', salida, zip])
    const sha256 = await sha256Archivo(zip)
    const bytes = statSync(zip).size
    const f = { clave, plat: PLAT, archivo: nombreArchivoVoz(clave, PLAT), sha256, bytes, cdhash, commit_modulo: completo, receta: RECETA, armado: new Date().toISOString() }
    writeFileSync(ficha, JSON.stringify(f, null, 1) + '\n')
    avisar(`[voz] listo: ${zip} (${bytes} bytes, sha256 ${sha256}, cdhash ${cdhash})`)
    return f
  } finally {
    rmSync(obra, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.includes('--clave')) console.log(claveVoz())
    else if (process.argv.includes('--linea')) {
      const clave = claveVoz()
      if (!existsSync(fichaDe(clave))) throw new Error(`[voz] la clave ${clave} no está armada: corre primero node neurona/empaquetar-voz.mjs`)
      console.log(lineaVoz(JSON.parse(readFileSync(fichaDe(clave), 'utf8'))))
    } else console.log(lineaVoz(await empaquetar()))
  } catch (e) {
    console.error(e?.message ?? e)
    process.exit(1)
  }
}
