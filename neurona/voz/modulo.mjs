/**
 * El módulo de voz en la Mac del cliente (pre-mortem M2 / pieza A7): igual que las manos (`neurona/manos.mjs`).
 *
 * El módulo (repo abierto neuronalabs-ai/neurona-voz, AGPL-3.0) se arma UNA vez en nuestra Mac
 * (`neurona/empaquetar-voz.mjs`) y se baja ya armado. Nunca se compila en la Mac del cliente ni se copia a mano.
 *
 *   - Lugar fijo: `~/Library/Application Support/Neurona Voz/` (`motor.mjs › dirModulo`), con `NeuronaVoz.app` (la
 *     mini-app a cuyo nombre la Mac pide el micrófono), `nucleo/`, `pastilla/` y `node_modules/`.
 *   - Confianza: la huella del archivo va DENTRO del mensaje de la etiqueta firmada, en un renglón
 *     `voz <so-arq> <clave> <sha256> <bytes>`. Se verifica la firma contra el ancla de la persona, se baja, se compara
 *     la huella y solo entonces se instala.
 *   - Permisos una sola vez: solo se reemplaza si cambia la huella, y la huella solo cambia si cambia el commit del
 *     módulo (la `clave`). Mismo archivo = misma mini-app = mismo cdhash: macOS conserva micrófono y reconocimiento.
 *   - Instalarlo no prende nada: la voz viene apagada (motor.mjs) y sin llave no se lanza ningún proceso.
 *
 * Sin dependencias. `node neurona/voz/modulo.mjs estado|instalar [--version X.Y.Z]` para soporte.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { etiquetaVerificada } from '../../arbrain/scripts/servidor/programa.mjs'
import { REPO_NEURONA, anclaPorDefecto, descargar, dirNeurona, firmaDe, plataforma, sha256Archivo } from '../manos.mjs'
import { dirModulo, rutaMiniApp, rutaNucleo } from './motor.mjs'

/** La carpeta dentro del archivo (y su nombre en la Mac). */
export const CARPETA = 'Neurona Voz'
export const BUNDLE_ID_VOZ = 'ai.neuronalabs.voz'
export const PLATAFORMAS_VOZ = ['darwin-arm64']
export const nombreArchivoVoz = (clave, plat) => `neurona-voz-${clave}-${plat}.zip`
export const rutaMarcaVoz = (home = homedir()) => join(dirNeurona(home), 'voz-modulo.json')

/** Renglones `voz <plat> <clave> <sha256> <bytes>` del mensaje de una etiqueta. Puro. */
export function huellasVoz(texto) {
  const o = {}
  for (const l of String(texto).split(/\r?\n/)) {
    const m = /^voz ([a-z0-9]+-[a-z0-9]+) ([0-9a-f]{12}) ([0-9a-f]{64}) (\d+)$/.exec(l.trim())
    if (m) o[m[1]] = { clave: m[2], sha256: m[3], bytes: Number(m[4]) }
  }
  return o
}

/** El renglón que va en el mensaje de la etiqueta. Puro. */
export const lineaVoz = ({ plat, clave, sha256, bytes }) => `voz ${plat} ${clave} ${sha256} ${bytes}`

function leerPlist(app, llave) {
  const r = spawnSync('/usr/libexec/PlistBuddy', ['-c', `Print :${llave}`, join(app, 'Contents', 'Info.plist')], { encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : ''
}

/** Revisa una carpeta del módulo recién sacada: lo que el motor lanza existe y la mini-app es la nuestra. '' = bien. */
export function revisarModulo(dir) {
  if (!existsSync(rutaNucleo(dir))) return 'no trae nucleo/arrancar.mjs'
  if (!existsSync(join(dir, 'node_modules'))) return 'no trae node_modules'
  const app = rutaMiniApp(dir)
  if (!existsSync(join(app, 'Contents', 'MacOS', 'NeuronaVoz'))) return 'no trae NeuronaVoz.app'
  const f = firmaDe(app)
  if (!f.ok) return `la firma de la mini-app no verifica (${f.motivo})`
  if (leerPlist(app, 'CFBundleIdentifier') !== BUNDLE_ID_VOZ) return 'la identidad de la mini-app no es la de Neurona Voz'
  return ''
}

function leerMarca(home) {
  try { return JSON.parse(readFileSync(rutaMarcaVoz(home), 'utf8')) } catch { return null }
}

/**
 * Deja `dirModulo()` igual al módulo de la etiqueta firmada `v<version>`. Nunca lanza.
 * Devuelve `{ estado, motivo?, dir }`: `al-dia` (no tocó nada), `instalado`, `no` (no instaló; `motivo` para la persona).
 */
export async function asegurarVoz({
  repo, version, home = homedir(), env = process.env, ancla = anclaPorDefecto(home), avisar = () => {},
  base = env.NEURONA_VOZ_BASE?.trim() || '', plat = plataforma(), idioma = 'es',
} = {}) {
  const dir = dirModulo(home, env)
  // 26.12.17: lo que se ve en la pantalla de carga, en su idioma (`idioma` = el de la persona, 'es' o 'en').
  const t = (es, en) => (idioma === 'en' ? en : es)
  const no = (motivo) => { avisar(t(`Voz en vivo: ${motivo}`, `Live voice: ${motivo}`)); return { estado: 'no', motivo, dir } }
  try {
    if (!PLATAFORMAS_VOZ.includes(plat)) return no(`por ahora el módulo de voz solo es para Mac con Apple Silicon (este equipo es ${plat}).`)
    if (!/^\d+\.\d+\.\d+$/.test(String(version))) return no('no sé qué versión de Neurona es esta copia (falta el archivo VERSION).')
    const etiqueta = `v${version}`
    if (!existsSync(ancla)) return no(`falta el sello de confianza de Neurona (${ancla}); sin él no compruebo la versión firmada.`)
    const firmada = etiquetaVerificada(repo, etiqueta, ancla)
    if (!firmada.mensaje) return no(`no pude comprobar la versión firmada: ${firmada.motivo}.`)
    const huella = huellasVoz(firmada.mensaje)[plat]
    if (!huella) return { estado: 'no', motivo: `${etiqueta} no trae módulo de voz para ${plat}.`, dir } // sin aviso: versión sin voz

    // Ya está el de esta huella y la mini-app no cambió: no se toca (así macOS no vuelve a pedir el micrófono).
    const marca = leerMarca(home)
    if (marca?.sha256 === huella.sha256 && existsSync(rutaMiniApp(dir))) {
      const f = firmaDe(rutaMiniApp(dir))
      if (f.ok && f.cdhash === marca.cdhash && existsSync(rutaNucleo(dir))) return { estado: 'al-dia', dir, clave: huella.clave }
      avisar(t(`Voz en vivo: el módulo instalado no es el que bajé (${f.ok ? 'cambió su cdhash' : f.motivo}); lo vuelvo a poner.`, `Live voice: the installed module isn't the one I downloaded; putting it back.`))
    }

    const padre = dirname(dir)
    mkdirSync(padre, { recursive: true })
    const parcial = join(padre, `.neurona-voz-${process.pid}.zip`)
    const tmp = join(padre, `.neurona-voz-${process.pid}`)
    const origen = (base || `https://github.com/${REPO_NEURONA}/releases/download/${etiqueta}`).replace(/\/+$/, '')
    avisar(t(`Voz en vivo: bajando el módulo ya armado (${Math.max(1, Math.round(huella.bytes / 1e6))} MB)…`, `Live voice: downloading the ready-made module (${Math.max(1, Math.round(huella.bytes / 1e6))} MB)…`))
    try {
      try { await descargar(`${origen}/${nombreArchivoVoz(huella.clave, plat)}`, parcial, huella.bytes) } catch (e) { return no(`no pude bajar el módulo (${e?.message ?? e}).`) }
      const sha = await sha256Archivo(parcial)
      const bytes = statSync(parcial).size
      if (sha !== huella.sha256 || bytes !== huella.bytes) {
        return no(`lo que bajó no coincide con la huella firmada de ${etiqueta} (esperaba ${huella.sha256.slice(0, 12)}…, ${huella.bytes} bytes; llegó ${sha.slice(0, 12)}…, ${bytes} bytes). No lo instalé. Tu Mac quedó como estaba.`)
      }
      rmSync(tmp, { recursive: true, force: true })
      mkdirSync(tmp, { recursive: true })
      const x = spawnSync('ditto', ['-x', '-k', parcial, tmp], { encoding: 'utf8' })
      if (x.status !== 0) return no(`no pude abrir el archivo (${(x.stderr || '').trim().slice(0, 200)}).`)
      const dentro = readdirSync(tmp).filter((n) => !n.startsWith('.'))
      if (dentro.length !== 1 || dentro[0] !== CARPETA) return no(`el archivo no trae solo «${CARPETA}» (trae: ${dentro.join(', ') || 'nada'}).`)
      const nuevo = join(tmp, CARPETA)
      const motivo = revisarModulo(nuevo)
      if (motivo) return no(`no lo instalé: ${motivo}.`)
      const { cdhash } = firmaDe(rutaMiniApp(nuevo))
      // Dos renombres en la misma carpeta: nunca queda un módulo a medias en el lugar fijo.
      const viejo = `${tmp}-viejo`
      if (existsSync(dir)) renameSync(dir, viejo)
      renameSync(nuevo, dir)
      rmSync(viejo, { recursive: true, force: true })
      mkdirSync(dirNeurona(home), { recursive: true, mode: 0o700 })
      writeFileSync(rutaMarcaVoz(home), JSON.stringify({ clave: huella.clave, sha256: huella.sha256, bytes: huella.bytes, cdhash, etiqueta, instalado: new Date().toISOString() }, null, 1) + '\n')
      avisar(t(`Voz en vivo: módulo listo en ${dir} (huella ${huella.sha256.slice(0, 12)}…, firmado en ${etiqueta}). Sigue apagado hasta que la prendas.`, `Live voice: module ready in ${dir} (fingerprint ${huella.sha256.slice(0, 12)}…, signed in ${etiqueta}). It stays off until you turn it on.`))
      return { estado: 'instalado', dir, clave: huella.clave }
    } finally {
      rmSync(parcial, { force: true })
      rmSync(tmp, { recursive: true, force: true })
    }
  } catch (e) {
    return no(`algo falló al preparar el módulo (${e?.message ?? e}).`)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
  const orden = process.argv[2] || 'estado'
  const i = process.argv.indexOf('--version')
  const version = i > 0 ? process.argv[i + 1] : (() => { try { return readFileSync(join(repo, 'VERSION'), 'utf8').trim() } catch { return '' } })()
  if (orden === 'estado') {
    const dir = dirModulo()
    console.log(JSON.stringify({ dir, existe: existsSync(rutaNucleo(dir)), revision: existsSync(dir) ? revisarModulo(dir) || 'ok' : null, marca: leerMarca() }, null, 1))
  } else if (orden === 'instalar') {
    const r = await asegurarVoz({ repo, version, avisar: (m) => console.log(m) })
    process.exit(r.estado === 'no' ? 1 : 0)
  } else {
    console.error('uso: node neurona/voz/modulo.mjs estado | instalar [--version X.Y.Z]')
    process.exit(64)
  }
}
