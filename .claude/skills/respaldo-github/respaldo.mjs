#!/usr/bin/env node
/**
 * Respaldo de la Neurona en un repositorio PRIVADO del GitHub del dueño (skill «respaldo-github», clase 9, opcional).
 * Sin dependencias. Usa git y la herramienta oficial de GitHub (gh). Nunca lee ni imprime llaves ni el token de GitHub:
 * el inicio de sesión es el de GitHub en su navegador, y gh guarda su llave en el llavero de la Mac.
 *
 *   node .claude/skills/respaldo-github/respaldo.mjs estado              qué falta (gh, sesión, repo, origen)
 *   node .claude/skills/respaldo-github/respaldo.mjs instalar-gh         baja gh oficial a ~/.config/neurona/bin (sin admin)
 *   node .claude/skills/respaldo-github/respaldo.mjs entrar              abre el inicio de sesión de GitHub (código de un uso)
 *   node .claude/skills/respaldo-github/respaldo.mjs crear [--nombre X]  crea el repo PRIVADO y lo deja como «origin»
 *   node .claude/skills/respaldo-github/respaldo.mjs respaldar           revisa llaves, guarda lo suyo y sube mi-arbrain
 *   node .claude/skills/respaldo-github/respaldo.mjs verificar           privado, de hoy, sin llaves y un archivo recuperado
 *   node .claude/skills/respaldo-github/respaldo.mjs recuperar <ruta>    trae ese archivo del respaldo a ~/Downloads (no pisa nada)
 *
 * Imprime líneas CLAVE=valor: ESTADO siempre, MOTIVO cuando se detiene, SIGUIENTE cuando hay un paso claro.
 *
 * Reglas que el script hace cumplir:
 *   - Solo sube la rama mi-arbrain y solo al remoto «origin», que tiene que ser github.com/<su usuario>/<repo> PRIVADO.
 *   - Nunca al remoto de la Neurona («dani» o cualquier dirección de neuronalabs-ai / arbrain-ai).
 *   - Nunca --force, nunca etiquetas, nunca reescribe historia.
 *   - Antes de subir, el revisor de llaves (skill «diagnostico») revisa lo que el dueño agregó y lo que se va a guardar.
 *     Con un solo hallazgo, no sube nada.
 *
 * Para pruebas: NEURONA_RAIZ (la copia), NEURONA_GH (ruta a gh), NEURONA_SALIDA (dónde deja lo recuperado).
 */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buscarLlaves } from '../diagnostico/revisor.mjs'

const AQUI = dirname(fileURLToPath(import.meta.url))
export const RAMA = 'mi-arbrain'
export const REMOTO_AUTOR = 'dani'
export const NOMBRE_POR_DEFECTO = 'mi-neurona-respaldo'
const AJENOS = /github\.com[/:](?:neuronalabs-ai|arbrain-ai)\//i

export const raiz = (env = process.env) => resolve(env.NEURONA_RAIZ?.trim() || join(AQUI, '..', '..', '..'))
const dirNeurona = () => join(homedir(), '.config', 'neurona')

function run(cmd, args, { cwd, input, timeout = 120_000, env } = {}) {
  const s = spawnSync(cmd, args, { cwd, input, encoding: 'utf8', timeout, env: env ?? process.env, maxBuffer: 256 * 1024 * 1024 })
  return { ok: s.status === 0, out: (s.stdout ?? '').trim(), err: (s.stderr ?? '').trim(), status: s.status }
}

export function rutaGh(env = process.env) {
  if (env.NEURONA_GH?.trim()) return env.NEURONA_GH.trim()
  for (const p of [join(dirNeurona(), 'bin', 'gh'), '/opt/homebrew/bin/gh', '/usr/local/bin/gh']) if (existsSync(p)) return p
  return run('/bin/sh', ['-c', 'command -v gh']).out || null
}

/** ¿Este «origin» se puede usar para su respaldo? Pura. */
export function origenSeguro(url, login, urlAutor) {
  if (!url) return { ok: false, motivo: 'sin-origen' }
  if (AJENOS.test(url)) return { ok: false, motivo: 'origen-de-neurona' }
  if (urlAutor && url.replace(/\.git$/, '') === urlAutor.replace(/\.git$/, '')) return { ok: false, motivo: 'origen-de-neurona' }
  const m = /^https:\/\/github\.com\/([^/]+)\/([^/]+?)(?:\.git)?$/.exec(url) ?? /^git@github\.com:([^/]+)\/([^/]+?)(?:\.git)?$/.exec(url)
  if (!m) return { ok: false, motivo: 'origen-no-es-github' }
  if (login && m[1].toLowerCase() !== login.toLowerCase()) return { ok: false, motivo: 'origen-de-otra-cuenta' }
  return { ok: true, dueno: m[1], repo: m[2] }
}

const git = (r, ...a) => run('git', ['-C', r, ...a])

/** Lo que el dueño agregó y aún no está en la Neurona de fábrica: commits fuera de las ramas y etiquetas del autor. */
export function textoAgregado(r) {
  const hayAutor = git(r, 'for-each-ref', '--format=%(refname)', `refs/remotes/${REMOTO_AUTOR}`).out
  const excluir = hayAutor ? ['--not', `--remotes=${REMOTO_AUTOR}`, '--tags'] : ['--not', '--tags']
  const log = git(r, 'log', '-p', '--no-color', '--format=commit %h', RAMA, ...excluir)
  const preparado = git(r, 'diff', '--cached', '--no-color')
  // Solo las líneas que se AGREGAN (+). Lo que se quitó ya no se sube como contenido nuevo.
  const sumadas = (t) => t.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1))
  return { historia: sumadas(log.out).join('\n'), preparado: sumadas(preparado.out).join('\n') }
}

/** Dónde está cada hallazgo, sin mostrar la llave: solo el tipo. */
export function revisarAgregado(r) {
  const { historia, preparado } = textoAgregado(r)
  return { historia: buscarLlaves(historia).map((h) => h.tipo), preparado: buscarLlaves(preparado).map((h) => h.tipo) }
}

function salida(lineas) { console.log(Object.entries(lineas).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`).join('\n')) }

function loginDe(gh) {
  const st = run(gh, ['auth', 'status', '--hostname', 'github.com'])
  if (!st.ok) return null
  return run(gh, ['api', 'user', '--jq', '.login']).out || null
}

export function estado(env = process.env) {
  const r = raiz(env)
  if (!existsSync(join(r, '.git'))) return { ESTADO: 'DETENIDO', MOTIVO: 'no-es-git' }
  const rama = git(r, 'branch', '--show-current').out
  if (rama !== RAMA) return { ESTADO: 'DETENIDO', MOTIVO: `rama-${rama || 'ninguna'}` }
  const gh = rutaGh(env)
  if (!gh) return { ESTADO: 'NECESITA_GH', SIGUIENTE: 'instalar-gh' }
  const login = loginDe(gh)
  if (!login) return { ESTADO: 'NECESITA_ENTRAR', SIGUIENTE: 'entrar' }
  const url = git(r, 'config', '--get', 'remote.origin.url').out
  if (!url) return { ESTADO: 'SIN_REPO', USUARIO: login, SIGUIENTE: 'crear' }
  const seg = origenSeguro(url, login, git(r, 'config', '--get', `remote.${REMOTO_AUTOR}.url`).out)
  if (!seg.ok) return { ESTADO: 'DETENIDO', MOTIVO: seg.motivo, USUARIO: login }
  const v = run(gh, ['repo', 'view', `${seg.dueno}/${seg.repo}`, '--json', 'isPrivate', '--jq', '.isPrivate'])
  if (!v.ok) return { ESTADO: 'DETENIDO', MOTIVO: 'repo-no-existe', USUARIO: login, REPO: `${seg.dueno}/${seg.repo}` }
  if (v.out !== 'true') return { ESTADO: 'DETENIDO', MOTIVO: 'repo-publico', USUARIO: login, REPO: `${seg.dueno}/${seg.repo}` }
  let ultimo = '-'
  try { ultimo = JSON.parse(readFileSync(join(dirNeurona(), 'respaldo-ultimo.json'), 'utf8')).fecha } catch {}
  return { ESTADO: 'LISTO', USUARIO: login, REPO: `${seg.dueno}/${seg.repo}`, ULTIMO: ultimo, SIGUIENTE: 'respaldar' }
}

async function instalarGh() {
  const arq = process.arch === 'arm64' ? 'arm64' : 'amd64'
  if (process.platform !== 'darwin') return { ESTADO: 'DETENIDO', MOTIVO: 'solo-mac' }
  const rel = await (await fetch('https://api.github.com/repos/cli/cli/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })).json()
  const zip = rel.assets?.find((a) => new RegExp(`_macOS_${arq}\\.zip$`).test(a.name))
  const sumas = rel.assets?.find((a) => /_checksums\.txt$/.test(a.name))
  if (!zip || !sumas) return { ESTADO: 'DETENIDO', MOTIVO: 'no-encontre-gh' }
  const datos = Buffer.from(await (await fetch(zip.browser_download_url)).arrayBuffer())
  const lista = await (await fetch(sumas.browser_download_url)).text()
  const esperada = lista.split('\n').find((l) => l.trim().endsWith(zip.name))?.split(/\s+/)[0]
  const real = createHash('sha256').update(datos).digest('hex')
  if (!esperada || esperada !== real) return { ESTADO: 'DETENIDO', MOTIVO: 'huella-no-coincide' }
  const tmp = join(tmpdir(), `gh-${process.pid}`)
  mkdirSync(tmp, { recursive: true })
  writeFileSync(join(tmp, zip.name), datos)
  const x = run('ditto', ['-x', '-k', join(tmp, zip.name), tmp])
  if (!x.ok) return { ESTADO: 'DETENIDO', MOTIVO: 'no-pude-abrir-el-zip' }
  const bin = join(dirNeurona(), 'bin')
  mkdirSync(bin, { recursive: true })
  const origen = join(tmp, zip.name.replace(/\.zip$/, ''), 'bin', 'gh')
  writeFileSync(join(bin, 'gh'), readFileSync(origen))
  chmodSync(join(bin, 'gh'), 0o755)
  return { ESTADO: 'OK', GH: join(bin, 'gh'), VERSION: rel.tag_name, SIGUIENTE: 'entrar' }
}

/** Arranca el inicio de sesión de GitHub en segundo plano y devuelve el código de un uso que el dueño escribe en GitHub. */
async function entrar(env = process.env) {
  const gh = rutaGh(env)
  if (!gh) return { ESTADO: 'NECESITA_GH', SIGUIENTE: 'instalar-gh' }
  if (loginDe(gh)) return { ESTADO: 'OK', USUARIO: loginDe(gh), SIGUIENTE: 'crear' }
  mkdirSync(dirNeurona(), { recursive: true })
  const log = join(dirNeurona(), 'gh-entrar.log')
  const fd = openSync(log, 'w', 0o600)
  const p = spawn(gh, ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--scopes', 'repo'], { detached: true, stdio: ['ignore', fd, fd] })
  p.unref(); closeSync(fd)
  for (let i = 0; i < 30; i++) {
    await new Promise((res) => setTimeout(res, 500))
    const t = readFileSync(log, 'utf8')
    const codigo = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(t)?.[1]
    if (codigo) return { ESTADO: 'ESPERANDO', CODIGO: codigo, PAGINA: 'https://github.com/login/device', SIGUIENTE: 'estado' }
  }
  return { ESTADO: 'DETENIDO', MOTIVO: 'gh-no-dio-codigo' }
}

function crear(argv, env = process.env) {
  const e = estado(env)
  if (e.ESTADO !== 'SIN_REPO') return e.ESTADO === 'LISTO' ? { ...e, ESTADO: 'YA_EXISTE' } : e
  const r = raiz(env); const gh = rutaGh(env); const login = e.USUARIO
  const nombre = argv.includes('--nombre') ? argv[argv.indexOf('--nombre') + 1] : NOMBRE_POR_DEFECTO
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(nombre ?? '')) return { ESTADO: 'DETENIDO', MOTIVO: 'nombre-invalido' }
  const v = run(gh, ['repo', 'view', `${login}/${nombre}`, '--json', 'isPrivate', '--jq', '.isPrivate'])
  if (v.ok && v.out !== 'true') return { ESTADO: 'DETENIDO', MOTIVO: 'ya-existe-publico', REPO: `${login}/${nombre}` }
  if (!v.ok) {
    const c = run(gh, ['repo', 'create', `${login}/${nombre}`, '--private', '--description', 'Respaldo privado de mi Neurona'])
    if (!c.ok) return { ESTADO: 'DETENIDO', MOTIVO: 'no-pude-crear-el-repo' }
  }
  const url = `https://github.com/${login}/${nombre}.git`
  if (!git(r, 'remote', 'add', 'origin', url).ok) return { ESTADO: 'DETENIDO', MOTIVO: 'no-pude-agregar-origin' }
  run(gh, ['auth', 'setup-git', '--hostname', 'github.com'])
  return { ESTADO: 'OK', REPO: `${login}/${nombre}`, REUSADO: v.ok ? 'si' : 'no', SIGUIENTE: 'respaldar' }
}

function respaldar(env = process.env) {
  const e = estado(env)
  if (e.ESTADO !== 'LISTO') return e
  const r = raiz(env)
  // 1. Lo de antes (ya guardado en su rama): si trae una llave, no se sube; reescribir historia no lo hacemos solos.
  const antes = revisarAgregado(r)
  if (antes.historia.length) return { ESTADO: 'DETENIDO', MOTIVO: 'llave-en-la-historia', TIPOS: [...new Set(antes.historia)].join(',') }
  // 2. Lo nuevo: se prepara, se revisa y, si trae algo, se deja como estaba (sin guardar nada). El diario de
  // conversaciones (.claude/daily/) nunca viaja (C1, 26.12.5): si una copia vieja lo tenía en git, sale del índice aquí.
  git(r, 'rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', '.claude/daily')
  git(r, 'add', '-A')
  const ahora = revisarAgregado(r)
  if (ahora.preparado.length) {
    git(r, 'reset', '-q')
    return { ESTADO: 'DETENIDO', MOTIVO: 'llave-en-cambios-nuevos', TIPOS: [...new Set(ahora.preparado)].join(','), ARCHIVOS: archivosConLlave(r) }
  }
  const hay = git(r, 'diff', '--cached', '--quiet').status === 1
  if (hay) {
    const c = git(r, 'commit', '-q', '-m', `Respaldo de mi Neurona ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`)
    if (!c.ok) { git(r, 'reset', '-q'); return { ESTADO: 'DETENIDO', MOTIVO: 'no-pude-guardar' } }
  }
  const p = git(r, 'push', '-u', 'origin', `${RAMA}:${RAMA}`)
  if (!p.ok) return { ESTADO: 'DETENIDO', MOTIVO: /rejected|non-fast-forward/.test(p.err) ? 'respaldo-distinto-en-github' : 'no-pude-subir' }
  const commit = git(r, 'rev-parse', 'HEAD').out
  mkdirSync(dirNeurona(), { recursive: true })
  writeFileSync(join(dirNeurona(), 'respaldo-ultimo.json'), `${JSON.stringify({ fecha: new Date().toISOString(), repo: e.REPO, commit }, null, 1)}\n`)
  return { ESTADO: 'OK', REPO: e.REPO, COMMIT: commit.slice(0, 7), GUARDADO: hay ? 'si' : 'nada-nuevo', SIGUIENTE: 'verificar' }
}

/** Los archivos preparados que traen algo que parece llave (solo nombres). */
function archivosConLlave(r) {
  git(r, 'add', '-A')
  const nombres = git(r, 'diff', '--cached', '--name-only').out.split('\n').filter(Boolean)
  const malos = nombres.filter((f) => buscarLlaves(git(r, 'diff', '--cached', '--no-color', '--', f).out.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).join('\n')).length)
  git(r, 'reset', '-q')
  return malos.slice(0, 10).join(',') || '-'
}

/** Un archivo del dueño que exista en el respaldo, para la prueba de recuperar. */
function archivoDePrueba(r) {
  for (const f of ['.claude/memory/RETRATO.md', '.claude/memory/MEMORY.md', 'CLAUDE.local.md']) if (git(r, 'cat-file', '-e', `HEAD:${f}`).ok) return f
  return git(r, 'ls-files', '.claude/memory').out.split('\n').filter(Boolean)[0] ?? 'CAPAS.json'
}

function traerDeGithub(gh, repo, ruta) {
  const c = run(gh, ['api', `repos/${repo}/contents/${ruta.split('/').map(encodeURIComponent).join('/')}?ref=${RAMA}`, '--jq', '.content'])
  return c.ok ? Buffer.from(c.out.replace(/\s/g, ''), 'base64') : null
}

function verificar(env = process.env) {
  const e = estado(env)
  if (e.ESTADO !== 'LISTO') return e
  const r = raiz(env); const gh = rutaGh(env)
  const remoto = git(r, 'ls-remote', 'origin', `refs/heads/${RAMA}`).out.split(/\s+/)[0]
  const local = git(r, 'rev-parse', 'HEAD').out
  if (!remoto) return { ESTADO: 'FALTA', MOTIVO: 'no-hay-respaldo-en-github' }
  let fecha = null
  try { fecha = JSON.parse(readFileSync(join(dirNeurona(), 'respaldo-ultimo.json'), 'utf8')).fecha } catch {}
  if (!fecha || Date.now() - Date.parse(fecha) > 24 * 3600 * 1000) return { ESTADO: 'FALTA', MOTIVO: 'respaldo-de-mas-de-un-dia' }
  const llaves = revisarAgregado(r)
  if (llaves.historia.length) return { ESTADO: 'FALTA', MOTIVO: 'llave-en-la-historia' }
  const f = archivoDePrueba(r)
  const deGithub = traerDeGithub(gh, e.REPO, f)
  const enRespaldo = run('git', ['-C', r, 'show', `${remoto}:${f}`]).out
  const ok = deGithub && enRespaldo !== '' && deGithub.toString('utf8').trim() === enRespaldo.trim()
  if (!ok) return { ESTADO: 'FALTA', MOTIVO: 'no-pude-recuperar-un-archivo', ARCHIVO: f }
  return { ESTADO: 'OK', REPO: e.REPO, PRIVADO: 'si', AL_DIA: remoto === local ? 'si' : 'no', FECHA: fecha, LLAVES: 0, RECUPERADO: f }
}

function recuperar(argv, env = process.env) {
  const ruta = argv[1]
  if (!ruta || ruta.startsWith('/') || ruta.includes('..')) return { ESTADO: 'DETENIDO', MOTIVO: 'ruta-invalida' }
  const e = estado(env)
  if (e.ESTADO !== 'LISTO') return e
  const datos = traerDeGithub(rutaGh(env), e.REPO, ruta)
  if (!datos) return { ESTADO: 'DETENIDO', MOTIVO: 'no-esta-en-el-respaldo' }
  const carpeta = join(resolve(env.NEURONA_SALIDA?.trim() || join(homedir(), 'Downloads')), `recuperado-de-mi-respaldo-${new Date().toISOString().slice(0, 10)}`)
  mkdirSync(carpeta, { recursive: true })
  let destino = join(carpeta, basename(ruta)); let i = 2
  while (existsSync(destino)) destino = join(carpeta, `${i++}-${basename(ruta)}`)
  writeFileSync(destino, datos)
  return { ESTADO: 'OK', ARCHIVO: destino }
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const orden = argv[0]
  const r = orden === 'estado' ? estado(env)
    : orden === 'instalar-gh' ? await instalarGh()
    : orden === 'entrar' ? await entrar(env)
    : orden === 'crear' ? crear(argv, env)
    : orden === 'respaldar' ? respaldar(env)
    : orden === 'verificar' ? verificar(env)
    : orden === 'recuperar' ? recuperar(argv, env)
    : null
  if (!r) { console.log('Uso: respaldo.mjs estado | instalar-gh | entrar | crear [--nombre X] | respaldar | verificar | recuperar <ruta>'); return 2 }
  salida(r)
  return r.ESTADO === 'OK' || r.ESTADO === 'LISTO' || r.ESTADO === 'ESPERANDO' || r.ESTADO === 'YA_EXISTE' ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().then((c) => { process.exitCode = c })
