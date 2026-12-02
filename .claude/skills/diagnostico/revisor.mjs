#!/usr/bin/env node
/**
 * Revisor de llaves (skill «diagnostico», y lo usa también «respaldo-github»). Sin dependencias.
 *
 *   node revisor.mjs <archivo>     revisa un archivo; sale 0 si no hay nada, 1 si encontró algo
 *   node revisor.mjs -             lo mismo con lo que llega por la entrada
 *
 * Imprime HALLAZGOS=n y, por cada uno, HALLAZGO=<línea>|<tipo>|<muestra tapada>. Nunca imprime una llave completa:
 * la muestra deja ver solo los primeros 4 caracteres.
 *
 * Dos usos:
 *   buscarLlaves(texto)  dónde hay algo que parece llave, contraseña o token.
 *   limpiar(texto)       quita esas líneas enteras (no las tapa: una llave a medias sigue siendo una llave) y además
 *                        tapa correos, teléfonos y el nombre de usuario de las rutas. Devuelve qué quitó.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Lo que nunca puede salir. El orden importa solo para el nombre que se reporta (gana el primero). */
export const PATRONES = [
  ['anthropic', /sk-ant-[A-Za-z0-9_-]{16,}/],
  ['openrouter', /sk-or-(?:v1-)?[A-Za-z0-9]{16,}/],
  ['openai', /sk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{20,}/],
  ['google', /AIza[0-9A-Za-z_-]{30,}/],
  ['google', /\bAQ\.[A-Za-z0-9_-]{20,}/],
  ['groq', /gsk_[A-Za-z0-9]{20,}/],
  ['github', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,})/],
  ['slack', /xox[abprs]-[A-Za-z0-9-]{10,}/],
  ['aws', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['stripe', /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}/],
  ['telegram', /\b\d{8,10}:AA[A-Za-z0-9_-]{30,}/],
  ['llave-privada', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
  ['bearer', /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*/i],
  ['url-con-clave', /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@]+:[^\s/@]{3,}@/i],
  ['asignacion', /\b(?:pass(?:word)?|passwd|contrase(?:ñ|n)a|secret|secreto|token|api[_-]?key|llave|clave|auth)["']?\s*[:=]\s*["']?[^\s"',;]{8,}/i],
  // Tokens sin prefijo conocido: 40+ caracteres seguidos con mayúsculas, minúsculas y números. Sin «/» a propósito:
  // así no pegan las rutas de los registros ni las huellas (hex en minúsculas).
  ['cadena-larga', /(?<![A-Za-z0-9_-])(?=[A-Za-z0-9_-]*[A-Z])(?=[A-Za-z0-9_-]*[a-z])(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{40,}(?![A-Za-z0-9_-])/],
]

const tapar = (s) => `${s.slice(0, 4)}…(${s.length})`

/** Cada línea con algo que parece llave. Una entrada por línea (el primer patrón que pega). Pura. */
export function buscarLlaves(texto) {
  const out = []
  String(texto).split('\n').forEach((l, i) => {
    for (const [tipo, re] of PATRONES) {
      const m = re.exec(l)
      if (m) { out.push({ linea: i + 1, tipo, muestra: tapar(m[0]) }); break }
    }
  })
  return out
}

const CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
const TELEFONO = /(?<![\w.])\+\d[\d ()-]{8,}\d(?![\w.])/g
const USUARIO = /\/Users\/[^/\s"']+/g

/** Tapa lo personal que no es llave. Pura. */
export function taparPersonal(texto) {
  return String(texto).replace(USUARIO, '/Users/~').replace(CORREO, '[correo]').replace(TELEFONO, '[teléfono]')
}

/** Quita las líneas con llaves y tapa lo personal. Pura. */
export function limpiar(texto) {
  const hallazgos = buscarLlaves(texto)
  const malas = new Map(hallazgos.map((h) => [h.linea, h.tipo]))
  // Una llave privada ocupa varias líneas: se quita todo el bloque, de BEGIN a END.
  let dentro = false
  String(texto).split('\n').forEach((l, i) => {
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(l)) dentro = true
    if (dentro && !malas.has(i + 1)) { malas.set(i + 1, 'llave-privada'); hallazgos.push({ linea: i + 1, tipo: 'llave-privada' }) }
    if (/-----END [A-Z ]*PRIVATE KEY-----/.test(l)) dentro = false
  })
  hallazgos.sort((a, b) => a.linea - b.linea)
  const lineas = String(texto).split('\n').map((l, i) => (malas.has(i + 1) ? `[línea quitada: parecía una llave (${malas.get(i + 1)})]` : l))
  return { texto: taparPersonal(lineas.join('\n')), quitadas: hallazgos.map(({ linea, tipo }) => ({ linea, tipo })) }
}

export function main(argv = process.argv.slice(2)) {
  const f = argv[0]
  if (!f) { console.log('Uso: revisor.mjs <archivo | ->'); return 2 }
  const texto = f === '-' ? readFileSync(0, 'utf8') : readFileSync(f, 'utf8')
  const h = buscarLlaves(texto)
  console.log([`HALLAZGOS=${h.length}`, ...h.map((x) => `HALLAZGO=${x.linea}|${x.tipo}|${x.muestra}`)].join('\n'))
  return h.length ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main()
