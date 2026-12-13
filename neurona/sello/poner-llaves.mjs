#!/usr/bin/env node
/**
 * Las llaves que firman las versiones de Neurona viven en CUATRO lugares que deben decir lo mismo:
 *   .github/firmas-permitidas                          (el archivo que rota el ancla de cada persona)
 *   .claude/skills/actualizar-arbrain/verificar.py     (HUELLAS_DE_FABRICA: crea el ancla de quien no la tiene)
 *   neurona/GUION-INSTALAR.md                          (los bloques <<'LLAVES' que crean el ancla al instalar; INSTALAR.md es solo de la persona)
 *   .github/SECURITY.md                                (la tabla de huellas que se publica, entre <!-- huellas --> y su cierre)
 *   neurona/windows/instalar-neurona.ps1               (26.12.20: el bloque $LLAVES con que Instalar-Neurona.exe crea el ancla)
 *
 *   node neurona/sello/poner-llaves.mjs <firmas-permitidas>   escribe las tres a partir de ese archivo
 *   node neurona/sello/poner-llaves.mjs --revisar             comprueba que coinciden (sale con 1 si no)
 *
 * El archivo de entrada es allowed_signers de OpenSSH: un renglón por llave, «<nombre> namespaces="git" <tipo> <base64>»
 * (publicación y reserva). Solo llaves PÚBLICAS: este guion nunca ve una privada.
 * Nunca acepta las llaves del autor original (arbrain-ai): nuestras versiones no se firman con su sello ni al revés.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const FIRMAS = '.github/firmas-permitidas'
const VERIFICAR = '.claude/skills/actualizar-arbrain/verificar.py'
const INSTALAR = 'neurona/GUION-INSTALAR.md'
const SEGURIDAD = '.github/SECURITY.md'
const WINDOWS = 'neurona/windows/instalar-neurona.ps1'
const BLOQUE_WINDOWS = /(\$LLAVES = @'\r?\n)([\s\S]*?)(\r?\n'@)/
/** Las del autor original (publicación y reserva, públicas en su repo): nunca valen aquí. */
export const HUELLAS_AJENAS = new Set([
  'SHA256:4P8nBVDwu6QSpWvwbNtSqauB2uznLzx7ubE0tR6lNbg',
  'SHA256:aUWS32K1l0qkStFPnCSMFmWu9QMQGCiZ6SwENG22Jy8',
])
const LLAVE = /^([\w.@-]+)\s+namespaces="git"\s+((?:ssh-ed25519|ecdsa-sha2-\S+|sk-ssh-ed25519@openssh\.com|sk-ecdsa-sha2-nistp256@openssh\.com)\s+[A-Za-z0-9+/=]+)\s*$/
const BLOQUE_HUELLAS = /HUELLAS_DE_FABRICA: set\[str\] = \{\n[\s\S]*?\n?\}\n/
const BLOQUE_LLAVES = /(<<'LLAVES'\n)([\s\S]*?)(\nLLAVES\n)/g
const BLOQUE_TABLA = /(<!-- huellas:[^\n]*-->\n)([\s\S]*?)(\n<!-- \/huellas -->)/

const leer = (rel, raiz = REPO) => readFileSync(join(raiz, rel), 'utf8')

export function huella(llavePublica) {
  const r = spawnSync('ssh-keygen', ['-lf', '-'], { input: `${llavePublica}\n`, encoding: 'utf8' })
  const h = /SHA256:[A-Za-z0-9+/]+/.exec(r.stdout ?? '')
  if (r.status !== 0 || !h) throw new Error(`llave no válida: ${llavePublica.slice(0, 40)}…`)
  return h[0]
}

/** Renglones de llave de un allowed_signers (los comentarios se ignoran). Falla con cualquier otro renglón. */
export function llavesDe(texto) {
  const out = []
  for (const l of texto.split('\n').map((x) => x.trim())) {
    if (!l || l.startsWith('#')) continue
    const m = LLAVE.exec(l)
    if (!m) throw new Error(`renglón que no es una llave pública con namespaces="git": ${l.slice(0, 60)}`)
    out.push({ nombre: m[1], publica: m[2], renglon: `${m[1]} namespaces="git" ${m[2]}`, huella: huella(m[2]) })
  }
  return out
}

const conjunto = (xs) => [...new Set(xs)].sort().join(' ')

/** Lo que dice cada uno de los tres lugares. */
export function estado(raiz = REPO) {
  const enFirmas = llavesDe(leer(FIRMAS, raiz)).map((k) => k.huella)
  const bloque = BLOQUE_HUELLAS.exec(leer(VERIFICAR, raiz))
  const enVerificar = bloque ? [...bloque[0].matchAll(/'(SHA256:[A-Za-z0-9+/]+)'/g)].map((m) => m[1]) : null
  const enInstalar = [...leer(INSTALAR, raiz).matchAll(BLOQUE_LLAVES)].map((m) => llavesDe(m[2]).map((k) => k.huella))
  const tabla = BLOQUE_TABLA.exec(leer(SEGURIDAD, raiz))
  const enSeguridad = tabla ? [...tabla[2].matchAll(/`(SHA256:[A-Za-z0-9+/]+)`/g)].map((m) => m[1]) : null
  const win = existsSync(join(raiz, WINDOWS)) ? BLOQUE_WINDOWS.exec(leer(WINDOWS, raiz)) : null
  const enWindows = win ? llavesDe(win[2].replace(/\r/g, '')).map((k) => k.huella) : null
  return { enFirmas, enVerificar, enInstalar, enSeguridad, enWindows }
}

/** Motivos por los que las llaves NO están listas para una versión (vacío = listas). */
export function revisar(raiz = REPO) {
  const motivos = []
  let e
  try { e = estado(raiz) } catch (err) { return [err.message] }
  if (!e.enVerificar) motivos.push(`${VERIFICAR}: no encuentro el bloque HUELLAS_DE_FABRICA`)
  if (!e.enFirmas.length) motivos.push(`${FIRMAS}: sin llaves (sello pendiente)`)
  if (e.enInstalar.length < 2) motivos.push(`${INSTALAR}: esperaba 2 bloques <<'LLAVES' y hay ${e.enInstalar.length}`)
  const base = conjunto(e.enFirmas)
  if (e.enVerificar && conjunto(e.enVerificar) !== base) motivos.push(`${VERIFICAR}: HUELLAS_DE_FABRICA no coincide con ${FIRMAS}`)
  e.enInstalar.forEach((h, i) => { if (conjunto(h) !== base) motivos.push(`${INSTALAR}: el bloque de llaves ${i + 1} no coincide con ${FIRMAS}`) })
  if (!e.enSeguridad) motivos.push(`${SEGURIDAD}: no encuentro la tabla de huellas (<!-- huellas: … --> … <!-- /huellas -->)`)
  else if (conjunto(e.enSeguridad) !== base) motivos.push(`${SEGURIDAD}: la tabla de huellas no coincide con ${FIRMAS}`)
  if (!e.enWindows) motivos.push(`${WINDOWS}: no encuentro el bloque $LLAVES del instalador de Windows`)
  else if (conjunto(e.enWindows) !== base) motivos.push(`${WINDOWS}: las llaves del instalador de Windows no coinciden con ${FIRMAS}`)
  const todas = [...e.enFirmas, ...(e.enWindows ?? []), ...(e.enVerificar ?? []), ...e.enInstalar.flat(), ...(e.enSeguridad ?? [])]
  for (const h of todas) if (HUELLAS_AJENAS.has(h)) { motivos.push(`aparece una llave del autor original (${h}): nuestras versiones no se firman con su sello`); break }
  if (e.enFirmas.length === 1) motivos.push(`${FIRMAS}: solo hay una llave; falta la de reserva (sin ella, perder la principal deja a todos sin actualizaciones)`)
  return motivos
}

export function poner(archivo, raiz = REPO) {
  const llaves = llavesDe(readFileSync(archivo, 'utf8'))
  if (!llaves.length) throw new Error(`${archivo} no trae llaves`)
  for (const k of llaves) if (HUELLAS_AJENAS.has(k.huella)) throw new Error(`${k.nombre} es una llave del autor original: no`)
  const cabecera = leer(FIRMAS, raiz).split('\n').filter((l) => l.startsWith('#') && !/PENDIENTE|^# Huellas:|^#\s+\S+\s+SHA256:/.test(l))
  const huellas = llaves.map((k) => `#   ${k.nombre}  ${k.huella}`)
  writeFileSync(join(raiz, FIRMAS), [...cabecera, '# Huellas:', ...huellas, ...llaves.map((k) => k.renglon), ''].join('\n'))
  const v = leer(VERIFICAR, raiz)
  if (!BLOQUE_HUELLAS.test(v)) throw new Error(`${VERIFICAR}: no encuentro el bloque HUELLAS_DE_FABRICA`)
  writeFileSync(join(raiz, VERIFICAR), v.replace(BLOQUE_HUELLAS, `HUELLAS_DE_FABRICA: set[str] = {\n${llaves.map((k) => `    '${k.huella}',  # ${k.nombre}`).join('\n')}\n}\n`))
  const ins = leer(INSTALAR, raiz)
  writeFileSync(join(raiz, INSTALAR), ins.replace(BLOQUE_LLAVES, (_, a, __, c) => `${a}${llaves.map((k) => k.renglon).join('\n')}${c}`))
  const seg = leer(SEGURIDAD, raiz)
  if (!BLOQUE_TABLA.test(seg)) throw new Error(`${SEGURIDAD}: no encuentro la tabla de huellas`)
  const filas = ['| Llave | Huella |', '|---|---|', ...llaves.map((k) => `| \`${k.nombre}\` | \`${k.huella}\` |`)]
  writeFileSync(join(raiz, SEGURIDAD), seg.replace(BLOQUE_TABLA, (_, a, __, c) => `${a}${filas.join('\n')}${c}`))
  if (existsSync(join(raiz, WINDOWS))) {
    const w = leer(WINDOWS, raiz)
    if (!BLOQUE_WINDOWS.test(w)) throw new Error(`${WINDOWS}: no encuentro el bloque $LLAVES`)
    writeFileSync(join(raiz, WINDOWS), w.replace(BLOQUE_WINDOWS, (_, a, __, c) => `${a}${llaves.map((k) => k.renglon).join('\n')}${c}`))
  }
  return llaves
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [arg] = process.argv.slice(2)
  if (arg === '--revisar') {
    const m = revisar()
    if (m.length) { console.log('LLAVES_NO_LISTAS'); for (const x of m) console.log(`  · ${x}`); process.exit(1) }
    console.log(`LLAVES_OK ${conjunto(estado().enFirmas)}`)
  } else if (arg && !arg.startsWith('-')) {
    const ks = poner(resolve(arg))
    for (const k of ks) console.log(`puesta ${k.nombre} ${k.huella}`)
    const m = revisar()
    for (const x of m) console.log(`  aviso: ${x}`)
  } else {
    console.error('uso: node neurona/sello/poner-llaves.mjs <firmas-permitidas> | --revisar'); process.exit(2)
  }
}
