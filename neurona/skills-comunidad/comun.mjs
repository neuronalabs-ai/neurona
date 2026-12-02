// Ayudas de las pruebas: una «casa» falsa (HOME, copia de la Neurona y carpeta de datos) en una carpeta temporal.
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const OBRA = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const SKILL = (n, f) => join(OBRA, '.claude', 'skills', n, f)

/** Llaves falsas armadas en el momento, para que ningún escáner de este repo las vea como llaves reales. */
export const FALSA = {
  anthropic: () => ['sk', 'ant', 'api03', 'X'.repeat(30) + 'aB3'].join('-'),
  google: () => 'AI' + 'za' + 'Sy' + 'Q'.repeat(33),
}

export function casa() {
  const base = mkdtempSync(join(tmpdir(), 'neurona-prueba-'))
  const home = join(base, 'home')
  const raiz = join(home, 'Arbrain')
  const datos = join(home, 'Library', 'Application Support', 'ai.arbrain.servidor')
  for (const d of [raiz, datos, join(home, 'Downloads')]) mkdirSync(d, { recursive: true })
  return { base, home, raiz, datos }
}

export function escribir(ruta, texto) {
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, texto)
}

export function correr(script, args, c, extra = {}) {
  const env = { PATH: process.env.PATH, HOME: c.home, NEURONA_RAIZ: c.raiz, NEURONA_DATOS: c.datos, NEURONA_SALIDA: join(c.home, 'Downloads'), ...extra }
  const s = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', env, timeout: 60_000 })
  const claves = {}
  for (const l of (s.stdout ?? '').split('\n')) { const m = /^([A-Z0-9_]+)=(.*)$/.exec(l); if (m) claves[m[1]] = m[2] }
  return { status: s.status, out: s.stdout, err: s.stderr, k: claves }
}

export function sh(cmd, args, cwd, env = {}) {
  const s = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p', ...env } })
  if (s.status !== 0) throw new Error(`${cmd} ${args.join(' ')}: ${s.stderr}`)
  return s.stdout.trim()
}
