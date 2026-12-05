#!/usr/bin/env node
/**
 * ¿Está Google conectado? La revisión de fábrica, de solo lectura (ronda 6 de clientes de prueba, 26.12.15): antes Nuri
 * armaba sus propios comandos para ver si había `gog` y cada uno pedía un clic sin cambiar nada.
 *
 *   node .claude/skills/google-workspace/estado.mjs
 *
 * Corre `gog --json auth list --check` (prueba cada cuenta guardada contra Google; no cambia nada) y dice qué hay.
 * Nunca imprime llaves ni tokens: solo el correo de cada cuenta y si sirve. Sin argumentos y sin dependencias: la app lo
 * deja correr sin clic solo si es idéntico al de la versión firmada.
 *
 * Imprime líneas CLAVE=valor:
 *   ESTADO=SIN_GOG | SIN_CUENTAS | CONECTADO | REVISAR
 *   CUENTAS=<n>
 *   CUENTA_<i>=<correo>|valida|no_valida|sin_saber
 *   MOTIVO=<por qué REVISAR>
 *   SIGUIENTE=clase-8 | reconectar
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Dónde lo deja el manual de la clase 8 (Homebrew en Mac, ~/.local/bin en Linux, Programs\gog en Windows). */
export function rutasGog(home = homedir(), env = process.env) {
  return [
    '/opt/homebrew/bin/gog',
    '/usr/local/bin/gog',
    join(home, '.local', 'bin', 'gog'),
    ...(env.LOCALAPPDATA ? [join(env.LOCALAPPDATA, 'Programs', 'gog', 'gog.exe')] : []),
  ]
}

const CORREO = /^[^\s@|=]{1,64}@[^\s@|=]{1,190}$/

/** Lo que devolvió gog, en cuentas. Pura. */
export function leerCuentas(salida) {
  let j
  try { j = JSON.parse(salida) } catch { return null }
  if (!j || !Array.isArray(j.accounts)) return null
  return j.accounts
    .filter((a) => a && typeof a.email === 'string' && CORREO.test(a.email))
    .map((a) => ({ correo: a.email, estado: a.valid === true ? 'valida' : a.valid === false ? 'no_valida' : 'sin_saber' }))
}

/** El estado, sin imprimir. `correr` y `rutas` se cambian en las pruebas. */
export function estado({ rutas = rutasGog(), correr = (gog) => spawnSync(gog, ['--json', 'auth', 'list', '--check'], { encoding: 'utf8', timeout: 60_000, windowsHide: true }) } = {}) {
  const gog = rutas.find((r) => existsSync(r))
  if (!gog) return { ESTADO: 'SIN_GOG', CUENTAS: 0, SIGUIENTE: 'clase-8' }
  const r = correr(gog)
  const cuentas = r && r.status === 0 ? leerCuentas(r.stdout ?? '') : null
  if (!cuentas) return { ESTADO: 'REVISAR', CUENTAS: 0, MOTIVO: 'gog-no-respondio', SIGUIENTE: 'reconectar' }
  if (!cuentas.length) return { ESTADO: 'SIN_CUENTAS', CUENTAS: 0, SIGUIENTE: 'clase-8' }
  const fuera = Object.fromEntries(cuentas.map((c, i) => [`CUENTA_${i + 1}`, `${c.correo}|${c.estado}`]))
  if (cuentas.some((c) => c.estado === 'valida')) return { ESTADO: 'CONECTADO', CUENTAS: cuentas.length, ...fuera }
  return { ESTADO: 'REVISAR', CUENTAS: cuentas.length, ...fuera, MOTIVO: 'ninguna-cuenta-valida', SIGUIENTE: 'reconectar' }
}

export function main() {
  const e = estado()
  console.log(Object.entries(e).map(([k, v]) => `${k}=${v}`).join('\n'))
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main()
