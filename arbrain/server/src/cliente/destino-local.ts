/**
 * 26.12.18 (ronda 11, lección 3): un `curl` a la propia Neurona (127.0.0.1, localhost o `$MISSION_CONTROL_ORIGIN`) no
 * es «Enviar datos a internet» ni trae contenido de afuera. Pura.
 *
 * Solo cuenta como local un `curl` con opciones conocidas que no cambian a dónde va (nada de `-L`, `--proxy`,
 * `--connect-to`, `--resolve`, `-K`…) y cuyas direcciones son todas de esta computadora. Cualquier duda: no es local.
 */
import { basename } from 'node:path'

const CON_VALOR = new Set(['-X', '--request', '-H', '--header', '-d', '--data', '--data-raw', '--data-binary', '--data-urlencode', '--data-ascii',
  '--json', '-F', '--form', '--form-string', '-o', '--output', '-w', '--write-out', '-m', '--max-time', '--connect-timeout', '-A', '--user-agent'])
const SIN_VALOR = new Set(['--silent', '--show-error', '--fail', '--fail-with-body', '--compressed', '--include', '--verbose'])
const CORTAS_SIN_VALOR = /^-[sSfiv]+$/
const CORTAS_PEGADAS = /^-[sSfiv]*[XHdFowmA].+$/
const LOCAL = /^(?:https?:\/\/)?(?:127\.0\.0\.1|localhost|\[::1\])(?::(?:\d{1,5}|\$\{?MC_SERVER_PORT\}?))?(?:[/?#]|$)/i
const ORIGEN = /^\$\{?MISSION_CONTROL_ORIGIN\}?(?:[/?#]|$)/

/** `argv` de un comando (sin comillas): ¿es un curl que solo habla con esta computadora? */
export function curlSoloLocal(argv: string[]): boolean {
  if (basename(argv[0] ?? '') !== 'curl') return false
  let destinos = 0
  for (let k = 1; k < argv.length; k++) {
    const w = argv[k]
    if (w === '--') return false
    if (w.startsWith('--')) {
      const [nombre, pegado] = w.split(/=(.*)/s, 2)
      if (SIN_VALOR.has(nombre) && pegado === undefined) continue
      if (!CON_VALOR.has(nombre)) return false
      if (pegado === undefined) k++
      continue
    }
    if (w.startsWith('-')) {
      if (CORTAS_SIN_VALOR.test(w)) continue
      if (CORTAS_PEGADAS.test(w)) continue
      if (/^-[sSfiv]*[XHdFowmA]$/.test(w)) { k++; continue }
      return false
    }
    if (!LOCAL.test(w) && !ORIGEN.test(w)) return false
    destinos++
  }
  return destinos > 0
}

/** Parte el texto de un comando en comandos simples (`;`, `&&`, `||`, `|`, salto de línea fuera de comillas) y cada uno
 *  en palabras sin comillas. Aproximado: solo sirve para `curlSoloLocal` sobre el texto crudo. */
export function comandosCrudos(cmd: string): string[][] {
  const out: string[][] = []
  let palabras: string[] = [], actual = '', hay = false, q: '"' | "'" | null = null
  const cortar = () => { if (hay) palabras.push(actual); actual = ''; hay = false }
  const cerrar = () => { cortar(); if (palabras.length) out.push(palabras); palabras = [] }
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i]
    if (q) { if (c === q) q = null; else actual += c; continue }
    if (c === '"' || c === "'") { q = c; hay = true; continue }
    if (c === '\\' && i + 1 < cmd.length) { actual += cmd[++i]; hay = true; continue }
    if (c === ' ' || c === '\t') { cortar(); continue }
    if (c === ';' || c === '\n' || c === '|' || c === '&') { cerrar(); continue }
    actual += c; hay = true
  }
  cerrar()
  return out
}
