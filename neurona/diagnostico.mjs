#!/usr/bin/env node
/**
 * «Manda diagnóstico» (pre-mortem A6): un texto para pegar en soporte o en la comunidad cuando algo falla, SIN llaves.
 *
 *   node neurona/diagnostico.mjs            imprime el diagnóstico (nada sale de la Mac: la persona lo copia y lo pega)
 *
 * Junta lo que soporte necesita para entender un fallo: versión y firma, Mac (modelo de chip y macOS), Node, si el motor
 * corre, manos y voz (instaladas, huella, sin llave), y las últimas líneas de los registros. Antes de imprimir, TAPA todo
 * lo que parezca llave, token, contraseña, correo o teléfono, y cambia la carpeta personal por «~». Nunca lee
 * llaves.json, el llavero, .env ni las conversaciones.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Tapa lo que puede ser secreto o dato personal. Pura. */
export function tapar(texto, home = homedir()) {
  let t = String(texto)
  if (home && home.length > 1) t = t.split(home).join('~')
  return t
    .replace(/\b(sk-[a-z]{0,6}-?|gsk_|ghp_|gho_|github_pat_|xox[bp]-|AKIA|AIza|AQ\.)[A-Za-z0-9_\-.]{8,}/g, '[llave tapada]')
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[llave tapada]')
    .replace(/\b(token|secret|secreto|password|contrase(?:ñ|n)a|llave|key|authorization|bearer)(["'\s:=]+)[^\s"',}]{6,}/gi, '$1$2[tapado]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}/g, '[correo]')
    .replace(/\+?\d[\d\s-]{9,}\d/g, '[número]')
    .replace(/\b[A-Za-z0-9+/_-]{32,}={0,2}\b/g, (m) => (/^[0-9a-f]{40}$|^[0-9a-f]{64}$/.test(m) ? m : '[cadena larga tapada]'))
    // 26.12.17 (ronda 11): el diagnóstico lo pega la persona: la marca interna sale como Neurona (igual que armar.mjs).
    .replace(/ARBRAIN/g, 'NEURONA').replace(/Arbrain/g, 'Neurona').replace(/arbrain/gi, 'neurona')
}

const leer = (f) => { try { return readFileSync(f, 'utf8') } catch { return null } }
const corre = (cmd, args, cwd = REPO) => { const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 20_000 }); return `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() }
const cola = (f, n = 20) => { const t = leer(f); return t == null ? '(no existe)' : t.split('\n').slice(-n).join('\n') }

export function diagnostico({ home = homedir() } = {}) {
  const o = []
  const sec = (titulo, cuerpo) => o.push(`## ${titulo}\n${String(cuerpo).trim() || '(vacío)'}`)
  sec('Neurona', [
    `VERSION: ${(leer(join(REPO, 'VERSION')) ?? '?').trim()}`,
    `commit: ${corre('git', ['rev-parse', '--short=12', 'HEAD'])} · rama: ${corre('git', ['branch', '--show-current'])}`,
    `etiqueta: ${corre('git', ['describe', '--tags', '--always'])}`,
    `cambios sin guardar: ${corre('git', ['status', '--porcelain']).split('\n').filter(Boolean).length} archivos`,
    `ancla de firmas: ${existsSync(join(home, '.config', 'neurona', 'firmas-permitidas')) ? 'sí' : 'NO'}`,
  ].join('\n'))
  sec('Mac', [
    `macOS ${corre('sw_vers', ['-productVersion'])} · ${process.arch} · ${corre('sysctl', ['-n', 'machdep.cpu.brand_string'])}`,
    `Node ${process.version} · git ${corre('git', ['--version']).replace('git version ', '')} · Claude Code ${corre('claude', ['--version']) || 'no encontrado'}`,
  ].join('\n'))
  sec('Motor', corre(process.execPath, ['scripts/servidor.mjs', 'estado'], join(REPO, 'arbrain')))
  sec('Manos', corre(process.execPath, ['neurona/manos.mjs', 'estado']))
  sec('Voz en vivo (módulo; la llave nunca se lee)', corre(process.execPath, ['neurona/voz/modulo.mjs', 'estado']))
  const datos = join(home, 'Library', 'Application Support', 'ai.arbrain.servidor', 'logs')
  sec('Arranque (últimas 20 líneas)', cola(join(home, '.arbrain', 'arranque.log')))
  for (const f of existsSync(datos) ? readdirSync(datos).filter((n) => n.endsWith('.log')).sort() : []) {
    sec(`${f} (últimas 20 líneas, ${Math.round(statSync(join(datos, f)).size / 1024)} KB)`, cola(join(datos, f)))
  }
  return tapar(`# Diagnóstico de Neurona · ${new Date().toISOString()}\n\n${o.join('\n\n')}\n`, home)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(diagnostico())
