// Respaldo de punta a punta sin red: «GitHub» es un repo desnudo local y gh es un sustituto que solo sabe lo justo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { casa, correr, escribir, FALSA, SKILL, sh } from './comun.mjs'
import { origenSeguro } from '../../.claude/skills/respaldo-github/respaldo.mjs'

const RESPALDO = SKILL('respaldo-github', 'respaldo.mjs')

test('origin seguro: solo github.com/<su usuario>/<repo>; nunca el de la Neurona ni otra cuenta', () => {
  assert.equal(origenSeguro('https://github.com/ana/mi-neurona-respaldo.git', 'ana').ok, true)
  assert.equal(origenSeguro('git' + '@github.com:Ana/x.git', 'ana').ok, true)
  assert.equal(origenSeguro('https://github.com/neuronalabs-ai/neurona.git', 'ana').motivo, 'origen-de-neurona')
  assert.equal(origenSeguro('https://github.com/arbrain-ai/arbrain', 'ana').motivo, 'origen-de-neurona')
  assert.equal(origenSeguro('https://github.com/beto/x.git', 'ana').motivo, 'origen-de-otra-cuenta')
  assert.equal(origenSeguro('https://gitlab.com/ana/x.git', 'ana').motivo, 'origen-no-es-github')
  assert.equal(origenSeguro('https://github.com/ana/fork.git', 'ana', 'https://github.com/ana/fork').motivo, 'origen-de-neurona')
})

function montar() {
  const c = casa()
  const autor = join(c.base, 'autor.git'); const gh = join(c.base, 'github.git'); const estadoGh = join(c.base, 'gh-estado')
  sh('git', ['init', '-q', '--bare', '-b', 'main', autor], c.base)
  sh('git', ['init', '-q', '--bare', '-b', 'main', gh], c.base)
  // La Neurona de fábrica: un commit con una «llave» de ejemplo en su código (no es del dueño: no debe frenar nada).
  const fab = join(c.base, 'fabrica'); sh('git', ['init', '-q', '-b', 'main', fab], c.base)
  escribir(join(fab, 'VERSION'), '0.2.30\n'); escribir(join(fab, 'pruebas-del-autor.txt'), `ejemplo ${FALSA.google()}\n`)
  escribir(join(fab, '.gitignore'), '.env\n*.log\n')
  sh('git', ['add', '-A'], fab); sh('git', ['commit', '-q', '-m', 'v0.2.30'], fab); sh('git', ['tag', 'v0.2.30'], fab)
  sh('git', ['push', '-q', autor, 'main', '--tags'], fab)
  sh('git', ['clone', '-q', '--origin', 'dani', autor, c.raiz], c.base)
  sh('git', ['switch', '-q', '-c', 'mi-arbrain'], c.raiz)
  sh('git', ['config', 'user.email', 'yo' + '@mi.local'], c.raiz); sh('git', ['config', 'user.name', 'yo'], c.raiz)
  sh('git', ['config', `url.${gh}.insteadOf`, 'https://github.com/ana/mi-neurona-respaldo.git'], c.raiz)
  escribir(join(c.raiz, '.claude/memory/RETRATO.md'), '# Retrato\nAna, repostera.\n')
  sh('git', ['add', '-A'], c.raiz); sh('git', ['commit', '-q', '-m', 'lo mío'], c.raiz)
  // gh de mentira: sesión iniciada como «ana», crea repos privados y sirve archivos del repo desnudo.
  const falso = join(c.base, 'gh')
  writeFileSync(falso, `#!/bin/sh
case "$1 $2" in
  "auth status") exit 0 ;;
  "auth setup-git") exit 0 ;;
  "api user") echo ana ;;
  "repo view") [ -f "${estadoGh}" ] && echo true || exit 1 ;;
  "repo create") case "$*" in *--private*) touch "${estadoGh}" ;; *) exit 1 ;; esac ;;
  "api repos/"*) p=$(echo "$2" | sed -e 's#^repos/[^/]*/[^/]*/contents/##' -e 's#?ref=.*##'); git --git-dir="${gh}" show "mi-arbrain:$p" | base64 ;;
  *) echo "gh falso: no sé $*" >&2; exit 1 ;;
esac
`)
  chmodSync(falso, 0o755)
  return { ...c, gh, falso, env: { NEURONA_GH: falso, GIT_CONFIG_GLOBAL: '/dev/null' } }
}

test('respaldo completo: estado → crear (privado) → respaldar → verificar → recuperar', () => {
  const c = montar()
  let r = correr(RESPALDO, ['estado'], c, c.env)
  assert.equal(r.k.ESTADO, 'SIN_REPO'); assert.equal(r.k.USUARIO, 'ana')

  r = correr(RESPALDO, ['crear'], c, c.env)
  assert.equal(r.k.ESTADO, 'OK'); assert.equal(r.k.REPO, 'ana/mi-neurona-respaldo'); assert.equal(r.k.REUSADO, 'no')

  escribir(join(c.raiz, '.claude/memory/nota.md'), 'algo nuevo mío\n')
  r = correr(RESPALDO, ['respaldar'], c, c.env)
  assert.equal(r.k.ESTADO, 'OK', r.out + r.err); assert.equal(r.k.GUARDADO, 'si')
  assert.equal(sh('git', ['--git-dir', c.gh, 'rev-parse', 'mi-arbrain'], c.base), sh('git', ['rev-parse', 'HEAD'], c.raiz))
  assert.equal(sh('git', ['--git-dir', c.gh, 'tag'], c.base), '', 'no debe subir etiquetas')
  assert.throws(() => sh('git', ['--git-dir', c.gh, 'rev-parse', '--verify', 'main'], c.base), 'solo sube mi-arbrain')

  r = correr(RESPALDO, ['verificar'], c, c.env)
  assert.equal(r.k.ESTADO, 'OK', r.out + r.err)
  assert.equal(r.k.PRIVADO, 'si'); assert.equal(r.k.LLAVES, '0'); assert.equal(r.k.RECUPERADO, '.claude/memory/RETRATO.md')

  r = correr(RESPALDO, ['recuperar', '.claude/memory/RETRATO.md'], c, c.env)
  assert.equal(r.k.ESTADO, 'OK')
  assert.equal(readFileSync(r.k.ARCHIVO, 'utf8'), '# Retrato\nAna, repostera.\n')
  assert.equal(correr(RESPALDO, ['recuperar', '../../etc/passwd'], c, c.env).k.MOTIVO, 'ruta-invalida')
})

test('una llave en un archivo nuevo del dueño: no se guarda ni se sube nada, y se dice qué archivo', () => {
  const c = montar()
  correr(RESPALDO, ['crear'], c, c.env)
  const antes = sh('git', ['rev-parse', 'HEAD'], c.raiz)
  escribir(join(c.raiz, 'mi-negocio/notas.md'), `mi llave: ${FALSA.anthropic()}\n`)
  const r = correr(RESPALDO, ['respaldar'], c, c.env)
  assert.equal(r.k.ESTADO, 'DETENIDO'); assert.equal(r.k.MOTIVO, 'llave-en-cambios-nuevos')
  assert.equal(r.k.TIPOS, 'anthropic'); assert.equal(r.k.ARCHIVOS, 'mi-negocio/notas.md')
  assert.doesNotMatch(r.out, /XXXXXXXX/)
  assert.equal(sh('git', ['rev-parse', 'HEAD'], c.raiz), antes)
  assert.equal(sh('git', ['diff', '--cached', '--name-only'], c.raiz), '', 'debe dejar todo sin preparar')
  assert.ok(existsSync(join(c.raiz, 'mi-negocio/notas.md')), 'no borra nada del dueño')
  assert.throws(() => sh('git', ['--git-dir', c.gh, 'rev-parse', '--verify', 'mi-arbrain'], c.base), 'no subió nada')
})

test('una llave que ya estaba guardada en su historia: se detiene sin subir', () => {
  const c = montar()
  correr(RESPALDO, ['crear'], c, c.env)
  escribir(join(c.raiz, 'CLAUDE.local.md'), `GEMINI=${FALSA.google()}\n`)
  sh('git', ['add', '-A'], c.raiz); sh('git', ['commit', '-q', '-m', 'oops'], c.raiz)
  const r = correr(RESPALDO, ['respaldar'], c, c.env)
  assert.equal(r.k.MOTIVO, 'llave-en-la-historia'); assert.equal(r.k.TIPOS, 'google')
})

test('nunca respalda hacia la Neurona: un origin de neuronalabs-ai se rechaza', () => {
  const c = montar()
  sh('git', ['remote', 'add', 'origin', 'https://github.com/neuronalabs-ai/neurona.git'], c.raiz)
  const r = correr(RESPALDO, ['respaldar'], c, c.env)
  assert.equal(r.k.ESTADO, 'DETENIDO'); assert.equal(r.k.MOTIVO, 'origen-de-neurona')
})

test('sin gh y sin sesión, dice qué sigue', () => {
  const c = montar()
  let r
  // Sin gh: solo se puede probar en una Mac que no lo tenga instalado de antes (Homebrew).
  if (!['/opt/homebrew/bin/gh', '/usr/local/bin/gh'].some(existsSync)) {
    r = correr(RESPALDO, ['estado'], c, { ...c.env, NEURONA_GH: '', PATH: '/usr/bin:/bin' })
    assert.equal(r.k.ESTADO, 'NECESITA_GH'); assert.equal(r.k.SIGUIENTE, 'instalar-gh')
  }
  const sinSesion = join(c.base, 'gh-sin-sesion'); writeFileSync(sinSesion, '#!/bin/sh\nexit 1\n'); chmodSync(sinSesion, 0o755)
  r = correr(RESPALDO, ['estado'], c, { ...c.env, NEURONA_GH: sinSesion })
  assert.equal(r.k.ESTADO, 'NECESITA_ENTRAR')
})
