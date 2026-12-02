#!/usr/bin/env node
/**
 * Saca una versión de Neurona: escribe VERSION, hace su commit en main y crea la etiqueta vX.Y.Z FIRMADA con el sello.
 * No sube nada: subir es otro paso, después del candado (privado, fuera de este repo).
 *
 *   node neurona/sello/etiquetar.mjs <AA.M.N> --llave <archivo de la llave> [--extra <archivo>]
 *
 * Numeración propia: AA.M.N = año (dos cifras, desde 26) . mes (1-12) . número de la versión en ese mes (desde 1).
 * Ejemplo: 26.12.1 es la primera de diciembre de 2026. Por qué así:
 *   - verificar.py exige X.Y.Z y que suba siempre; 26.12.1 > 0.2.30 (la versión del autor de la que partimos), así que
 *     una copia que hoy sigue al autor pasa a la nuestra como continuación.
 *   - El autor numera 0.x; nunca va a pisar 26.x. Si una etiqueta suya y una nuestra se llamaran igual, el fetch sin
 *     --force de cada cliente la rechazaría y todos se detendrían («¿la movieron?»).
 *   - Mayor ≤ 255 y menor ≤ 255: cabe en los números de versión de los instaladores de Windows.
 *
 * --llave: la que firma, como la entiende `git -c user.signingkey`. Para el sello en el chip de la Mac (crear-sello.sh)
 *   es el archivo de «mango» que deja ssh-keygen -K; la Mac pide la huella del dueño al firmar.
 * --extra: renglones que van en el mensaje de la etiqueta (las huellas de los compilados: `programa <plat> <sha> <bytes>`).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { revisar as revisarLlaves } from './poner-llaves.mjs'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const RAMA = 'main'
const PROVEEDOR_CHIP = '/usr/lib/ssh-keychain.dylib'

export function esVersionNeurona(v) {
  const m = /^(\d{2})\.(\d{1,2})\.(\d+)$/.exec(v ?? '')
  return !!m && Number(m[1]) >= 26 && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && !/^0\d/.test(m[2]) && !/^0\d/.test(m[3])
}
const partes = (v) => v.split('.').map(Number)
export const mayor = (a, b) => { const x = partes(a), y = partes(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false }

function git(args, { ok = true, env, entrada } = {}) {
  const r = spawnSync('git', args, { cwd: REPO, encoding: 'utf8', input: entrada, env: { ...process.env, ...env } })
  if (ok && r.status !== 0) throw new Error(`git ${args.join(' ')}: ${(r.stderr || r.stdout).trim().slice(0, 300)}`)
  return r
}

export function etiquetar(version, { llave, extra = '' } = {}) {
  if (!esVersionNeurona(version)) throw new Error(`«${version}» no es AA.M.N (año desde 26, mes 1-12, número desde 1)`)
  if (!llave || !existsSync(llave)) throw new Error('falta --llave (archivo de la llave que firma)')
  const rama = git(['branch', '--show-current']).stdout.trim()
  if (rama !== RAMA) throw new Error(`estás en «${rama}»: las versiones salen solo de ${RAMA}`)
  if (git(['status', '--porcelain', '--untracked-files=all']).stdout.trim()) throw new Error('hay cambios sin guardar: guárdalos o apártalos antes')
  const malas = revisarLlaves(REPO)
  if (malas.length) throw new Error(`las llaves no están listas:\n  · ${malas.join('\n  · ')}`)
  const nuestras = git(['tag', '-l', 'v*']).stdout.split('\n').map((t) => t.trim().slice(1)).filter(esVersionNeurona)
  const ultima = nuestras.reduce((a, b) => (!a || mayor(b, a) ? b : a), '')
  if (ultima && !mayor(version, ultima)) throw new Error(`la última versión es ${ultima}: ${version} no sube`)
  const actual = readFileSync(join(REPO, 'VERSION'), 'utf8').trim()
  if (/^\d+\.\d+\.\d+$/.test(actual) && !mayor(version, actual)) throw new Error(`VERSION dice ${actual}: ${version} no sube`)
  if (git(['rev-parse', '-q', '--verify', `refs/tags/v${version}`], { ok: false }).status === 0) throw new Error(`la etiqueta v${version} ya existe`)

  writeFileSync(join(REPO, 'VERSION'), `${version}\n`)
  git(['add', 'VERSION'])
  git(['commit', '-q', '--no-verify', '-m', `Neurona ${version}`])
  // Llave del chip (sk-…): ssh-keygen firma por medio del proveedor de la Mac, que pide la huella.
  const publica = readFileSync(existsSync(`${llave}.pub`) ? `${llave}.pub` : llave, 'utf8').trim()
  const env = /^sk-/.test(publica) ? { SSH_SK_PROVIDER: process.env.SSH_SK_PROVIDER || PROVEEDOR_CHIP } : {}
  const mensaje = [`Neurona v${version}`, '', ...String(extra).split('\n').map((l) => l.trimEnd()).filter(Boolean)].join('\n') + '\n'
  git(['-c', 'gpg.format=ssh', '-c', `user.signingkey=${llave}`, 'tag', '-s', `v${version}`, '-F', '-'], { env, entrada: mensaje })
  return { version }
}

function verificarLocal(version) {
  const r = spawnSync('git', ['-c', 'gpg.format=ssh', '-c', 'gpg.ssh.program=ssh-keygen', '-c', `gpg.ssh.allowedSignersFile=${join(REPO, '.github', 'firmas-permitidas')}`, 'verify-tag', `v${version}`], { cwd: REPO, encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } })
  return r.status === 0 && /Good "git" signature/.test(r.stderr + r.stdout)
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2)
  const valor = (b) => { const i = args.indexOf(b); return i < 0 ? undefined : args.splice(i, 2)[1] }
  const llave = valor('--llave'), extra = valor('--extra')
  const [version] = args
  try {
    etiquetar(version, { llave: llave && resolve(llave), extra: extra ? readFileSync(extra, 'utf8') : '' })
    if (!verificarLocal(version)) throw new Error(`v${version} quedó creada pero NO verifica contra .github/firmas-permitidas: bórrala (git tag -d v${version}) y revisa la llave`)
    console.log(`ETIQUETA=v${version}`)
    console.log('SIGUIENTE=candado privado (entrega/candado-virgen.mjs) y luego: git push origin main v' + version)
  } catch (e) {
    console.log(`NO SE ETIQUETÓ: ${e.message}`)
    process.exit(1)
  }
}
