// C1 (26.12.5, clientes de mentira): el diario de conversaciones (.claude/daily/) guardaba en git lo que la persona
// pegaba en el chat, llaves incluidas (el saneado solo tapaba sk-…, gh?_… y llaves privadas), y el respaldo de la clase
// 9 lo subía. Prueba de punta a punta en una casa de mentira: pegar llaves falsas en el chat → actualizar (guardar lo
// mío y sacar el diario del índice) → respaldar a un «GitHub» local → ni la historia de la casa ni la del respaldo
// tienen la llave, y el diario se queda en el disco, fuera de git.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as actualizar from '../../scripts/actualizar.mjs'

const OBRA = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
// Armadas en el momento, para que ningún escáner del repo las vea como llaves reales.
const LLAVES = {
  google: 'AI' + 'za' + 'Sy' + 'Q'.repeat(33),
  groq: 'gs' + 'k_' + 'Z'.repeat(40),
  openrouter: ['sk', 'or', 'v1', 'a'.repeat(48)].join('-'),
  anthropic: ['sk', 'ant', 'api03', 'X'.repeat(30) + 'aB3'].join('-'),
  telegram: '7' + '123456789:AA' + 'h'.repeat(33),
}
const GIT_ENV = { GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' }

function sh(cmd: string, args: string[], cwd: string, env: Record<string, string> = {}, entrada?: string) {
  const s = spawnSync(cmd, args, { cwd, encoding: 'utf8', input: entrada, env: { ...process.env, ...GIT_ENV, ...env } })
  if (s.status !== 0) throw new Error(`${cmd} ${args.join(' ')}: ${s.stderr}${s.stdout}`)
  return s.stdout.trim()
}
const copiar = (de: string, a: string) => { mkdirSync(dirname(a), { recursive: true }); copyFileSync(de, a) }
const escribir = (ruta: string, texto: string) => { mkdirSync(dirname(ruta), { recursive: true }); writeFileSync(ruta, texto) }
const sinLlaves = (texto: string, donde: string) => { for (const [k, v] of Object.entries(LLAVES)) assert.ok(!texto.includes(v), `${donde}: quedó la llave ${k}`) }

function montarCasa() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'neurona-diario-')))
  const home = join(base, 'home'), raiz = join(home, 'Arbrain'), autor = join(base, 'autor.git'), github = join(base, 'github.git')
  sh('git', ['init', '-q', '--bare', '-b', 'main', autor], base)
  sh('git', ['init', '-q', '--bare', '-b', 'main', github], base)
  // La Neurona de fábrica: lo que trae el repo (el .gitignore y el gancho de esta obra, el respaldo y su revisor).
  const fab = join(base, 'fabrica')
  sh('git', ['init', '-q', '-b', 'main', fab], base)
  for (const f of ['.gitignore', 'CAPAS.json', '.claude/hooks/capture-conversation.py', '.claude/skills/respaldo-github/respaldo.mjs', '.claude/skills/diagnostico/revisor.mjs']) copiar(join(OBRA, f), join(fab, f))
  if (existsSync(join(OBRA, '.gitattributes'))) copiar(join(OBRA, '.gitattributes'), join(fab, '.gitattributes'))
  escribir(join(fab, 'arbrain/EDICION'), 'cliente\n')
  escribir(join(fab, 'VERSION'), '26.12.5\n')
  sh('git', ['add', '-A'], fab); sh('git', ['commit', '-q', '-m', 'v26.12.5'], fab); sh('git', ['tag', 'v26.12.5'], fab)
  sh('git', ['push', '-q', autor, 'main', '--tags'], fab)
  mkdirSync(home, { recursive: true })
  sh('git', ['clone', '-q', '--origin', 'dani', autor, raiz], base)
  sh('git', ['switch', '-q', '-c', 'mi-arbrain'], raiz)
  sh('git', ['config', `url.${github}.insteadOf`, 'https://github.com/ana/mi-neurona-respaldo.git'], raiz)
  sh('git', ['remote', 'add', 'origin', 'https://github.com/ana/mi-neurona-respaldo.git'], raiz)
  escribir(join(raiz, '.claude/hooks/.host-slug'), 'mac\n')
  escribir(join(raiz, '.claude/memory/RETRATO.md'), '# Retrato\nAna, repostera.\n')
  // Una casa que viene de 26.12.4: su diario ya estaba en git (antes no se ignoraba).
  const sesion = 'sesion-ana'
  const sid = createHash('sha256').update(sesion).digest('hex').slice(0, 20)
  const viejo = `.claude/daily/2026-11-30.mac.claude-${sid}.md`
  escribir(join(raiz, viejo), '# Conversación 2026-11-30 · mac · claude\n\nhola\n')
  sh('git', ['add', '-A'], raiz); sh('git', ['add', '-f', '--', viejo], raiz); sh('git', ['commit', '-q', '-m', 'lo mío (26.12.4)'], raiz)
  // gh de mentira: sesión de «ana», el repo privado ya existe.
  const gh = join(base, 'gh')
  writeFileSync(gh, `#!/bin/sh
case "$1 $2" in
  "auth status") exit 0 ;;
  "auth setup-git") exit 0 ;;
  "api user") echo ana ;;
  "repo view") echo true ;;
  *) echo "gh falso: no sé $*" >&2; exit 1 ;;
esac
`)
  chmodSync(gh, 0o755)
  return { base, home, raiz, github, gh, sesion, viejo }
}

test('C1: llaves pegadas en el chat → actualizar → respaldar: ni el diario, ni git, ni el respaldo tienen la llave', async () => {
  const c = montarCasa()
  // 1. La persona pega sus llaves en el chat (dos días: el del diario ya versionado y uno nuevo).
  const transcript = join(c.base, 'sesion.jsonl')
  const linea = (uuid: string, ts: string, texto: string) => JSON.stringify({ type: 'user', uuid, timestamp: ts, message: { role: 'user', content: [{ type: 'text', text: texto }] } })
  writeFileSync(transcript, [
    linea('u1', '2026-11-30T15:00:00Z', `mi llave de Gemini es ${LLAVES.google} y la de Groq ${LLAVES.groq}`),
    linea('u2', '2026-12-01T15:00:00Z', `por si acaso: ${LLAVES.openrouter} / ${LLAVES.anthropic} / bot ${LLAVES.telegram}`),
  ].join('\n') + '\n')
  const gancho = spawnSync('python3', [join(c.raiz, '.claude/hooks/capture-conversation.py'), '--runtime', 'claude'], {
    cwd: c.raiz, encoding: 'utf8', input: JSON.stringify({ transcript_path: transcript, session_id: c.sesion, cwd: c.raiz }),
    env: { PATH: process.env.PATH, HOME: c.home, ARBRAIN_EDICION: 'cliente', ARBRAIN_TZ: 'UTC' } as unknown as NodeJS.ProcessEnv,
  })
  assert.equal(gancho.status, 0, gancho.stderr)
  const diarios = readdirSync(join(c.raiz, '.claude/daily')).filter(f => f.endsWith('.md'))
  assert.equal(diarios.length, 2, `el diario tiene sus dos días: ${diarios.join(', ')}`)
  for (const f of diarios) sinLlaves(readFileSync(join(c.raiz, '.claude/daily', f), 'utf8'), `diario ${f}`)
  const registro = join(c.raiz, 'arbrain/server/store/conversation-capture')
  for (const f of readdirSync(registro).filter(f => f.endsWith('.json'))) sinLlaves(readFileSync(join(registro, f), 'utf8'), `registro ${f}`)
  assert.match(readFileSync(join(c.raiz, c.viejo), 'utf8'), /\[TOKEN REDACTED\]/)

  // 2. Actualizar: «Mis cambios antes de actualizar» no guarda el diario y el diario sale del índice (sigue en el disco).
  const am = actualizar as Record<string, unknown>
  assert.equal(typeof am.sacarDiarioDelIndice, 'function', 'actualizar.mjs debe sacar el diario del índice')
  escribir(join(c.raiz, '.claude/memory/nota.md'), 'algo nuevo mío\n')
  const antes = sh('git', ['rev-parse', 'HEAD'], c.raiz)
  ;(am.guardarLoMio as (m: string, cwd: string) => unknown)('Mis cambios antes de actualizar', c.raiz)
  assert.notEqual(sh('git', ['rev-parse', 'HEAD'], c.raiz), antes, 'guardó lo suyo')
  assert.equal(sh('git', ['diff', '--name-only', antes, 'HEAD', '--', '.claude/daily'], c.raiz), '', 'guardar lo mío no toca el diario')
  ;(am.sacarDiarioDelIndice as (cwd: string) => unknown)(c.raiz)
  assert.equal(sh('git', ['ls-files', '--', '.claude/daily'], c.raiz), '', 'el diario ya no está en git')
  assert.ok(existsSync(join(c.raiz, c.viejo)), 'el diario sigue en su lugar')

  // 3. Respaldar (clase 9): sube mi-arbrain sin el diario.
  const r = spawnSync(process.execPath, [join(c.raiz, '.claude/skills/respaldo-github/respaldo.mjs'), 'respaldar'], {
    encoding: 'utf8', env: { PATH: process.env.PATH, HOME: c.home, NEURONA_RAIZ: c.raiz, NEURONA_GH: c.gh, ...GIT_ENV } as unknown as NodeJS.ProcessEnv,
  })
  assert.match(r.stdout, /^ESTADO=OK$/m, `${r.stdout}\n${r.stderr}`.slice(0, 1500))
  assert.equal(sh('git', ['--git-dir', c.github, 'ls-tree', '-r', '--name-only', 'mi-arbrain', '--', '.claude/daily'], c.base), '', 'el respaldo no lleva el diario')
  assert.ok(sh('git', ['--git-dir', c.github, 'ls-tree', '-r', '--name-only', 'mi-arbrain'], c.base).includes('.claude/memory/RETRATO.md'))

  // 4. git log --all -p: ni en la casa ni en el respaldo.
  sinLlaves(sh('git', ['log', '--all', '-p', '--no-color'], c.raiz), 'git log de la casa')
  sinLlaves(sh('git', ['--git-dir', c.github, 'log', '--all', '-p', '--no-color'], c.base), 'git log del respaldo')
  assert.equal(sh('git', ['status', '--porcelain', '--', '.claude/daily'], c.raiz), '', 'el diario ya no ensucia git status')
})

test('C1: el saneado del gancho tapa las llaves que pide la app, también en un registro viejo que ya las tenía', () => {
  const s = spawnSync('python3', ['-c', `
import importlib.util,json,sys
spec=importlib.util.spec_from_file_location('c',sys.argv[1]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
print(json.dumps([m.clean(t) for t in json.loads(sys.argv[2])]))
`, join(OBRA, '.claude/hooks/capture-conversation.py'), JSON.stringify(Object.values(LLAVES).map(v => `x ${v} y`))], { encoding: 'utf8' })
  assert.equal(s.status, 0, s.stderr)
  const limpios = JSON.parse(s.stdout) as string[]
  for (const t of limpios) { sinLlaves(t, 'clean()'); assert.match(t, /^x \[TOKEN REDACTED\] y$/) }
})
