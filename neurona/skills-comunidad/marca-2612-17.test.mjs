// 26.12.17: lo que la persona ve en su Mac mientras instala, enciende o actualiza Neurona va con la marca Neurona y en
// su idioma. La 26.12.16 dejó «Bajando …» solo en español en la pantalla de carga; aquí se barre otra vez.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { OBRA } from './comun.mjs'
import { en2, idiomaPersona } from '../../arbrain/scripts/servidor/idioma.mjs'
import { ultimoAviso } from '../../arbrain/scripts/actualizar.mjs'

// Archivos cuyos avisos llegan a la persona en la Mac (pantalla de carga, instalador, actualizar, app de escritorio).
const VISIBLES = ['arbrain/scripts/servidor.mjs', 'arbrain/scripts/servidor/programa.mjs', 'arbrain/scripts/servidor/descarga.mjs',
  'arbrain/scripts/servidor/rutas.mjs', 'arbrain/scripts/escritorio.mjs', 'arbrain/scripts/actualizar.mjs', 'arbrain/scripts/revisar-actualizacion.mjs',
  'arbrain/scripts/instalar/instalar.sh', 'arbrain/scripts/instalar/requisitos.sh', 'neurona/manos.mjs', 'neurona/voz/modulo.mjs',
  'arbrain/escritorio/src/main.rs', 'arbrain/escritorio/src/servidor.rs', 'arbrain/escritorio/src/cargando.html']
// Una llamada que habla con la persona y nombra otra marca (las rutas ~/Arbrain y los identificadores no cuentan).
const LLAMADA = /\b(registrar|avisar|di|dl|tx|fallar|no|console\.(log|error)|writeln!|fallo|Estado|Apagado)\s*\(([^\n]*)/g
const AJENO = /\b(Arbrain|Levy|Daniel)\b(?!\.app|\.exe|\.lnk|Manos\.app|-anterior|\.anterior| Servidor\.vbs)/

test('ningún aviso para la persona en la Mac nombra Arbrain, Levy ni Daniel', () => {
  const hallados = []
  for (const f of VISIBLES) {
    readFileSync(join(OBRA, f), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|#|\/\*)/.test(l)) return
      for (const m of l.matchAll(LLAMADA)) {
        const resto = m[3].replace(/~\/Arbrain|\$HOME\/Arbrain|home\(\)\.join\("Arbrain"\)|'Arbrain'\)/g, '')
        // Windows (Arbrain.exe, menú Inicio) no lo ve una Mac: escritorio.mjs › instalarWindows.
        if (AJENO.test(resto) && !/Menú Inicio|menú Inicio|Windows/.test(resto)) hallados.push(`${f}:${i + 1}: ${l.trim().slice(0, 140)}`)
      }
    })
  }
  assert.deepEqual(hallados, [])
})

test('la pantalla de carga y los avisos del arranque traen su versión en inglés', () => {
  const s = readFileSync(join(OBRA, 'arbrain/scripts/servidor/programa.mjs'), 'utf8')
  assert.match(s, /Downloading Neurona \$\{etiqueta\}, ready-made for your system/)
  assert.match(readFileSync(join(OBRA, 'arbrain/scripts/servidor/descarga.mjs'), 'utf8'), /The download was cut off/)
  const r = readFileSync(join(OBRA, 'arbrain/escritorio/src/main.rs'), 'utf8')
  assert.match(r, /encendiendo: "Starting your Neurona…"/)
  assert.match(readFileSync(join(OBRA, 'arbrain/escritorio/src/cargando.html'), 'utf8'), /window\.botones = /)
  // Ningún «registrar('…')» del arranque queda solo en español (iniciar, compilar, programa, manos, voz).
  const srv = readFileSync(join(OBRA, 'arbrain/scripts/servidor.mjs'), 'utf8')
  const iniciar = srv.slice(srv.indexOf('async function iniciar()'), srv.indexOf('S.voz.arrancar()'))
  assert.deepEqual(iniciar.split('\n').filter((l) => /registrar\((`|')/.test(l)), [])
})

test('idiomaPersona: ARBRAIN_IDIOMA > idioma.json de Ajustes > marcador de la copia > español', () => {
  const d = mkdtempSync(join(tmpdir(), 'idioma-'))
  const config = join(d, 'config'), repo = join(d, 'repo')
  mkdirSync(config); mkdirSync(join(repo, 'arbrain'), { recursive: true })
  assert.equal(idiomaPersona({ env: {}, config, repo }), 'es')
  writeFileSync(join(repo, 'arbrain', 'IDIOMA'), '# idioma\nen\n')
  assert.equal(idiomaPersona({ env: {}, config, repo }), 'en')
  writeFileSync(join(config, 'idioma.json'), '{"idioma":"es"}')
  assert.equal(idiomaPersona({ env: {}, config, repo }), 'es')
  writeFileSync(join(config, 'idioma.json'), '﻿{"idioma":"en-US"}')
  assert.equal(idiomaPersona({ env: {}, config, repo }), 'en')
  assert.equal(idiomaPersona({ env: { ARBRAIN_IDIOMA: 'es' }, config, repo }), 'es')
  assert.equal(en2('en', 'hola', 'hi'), 'hi')
  assert.equal(en2('es', 'hola', 'hi'), 'hola')
})

test('actualizar › ultimoAviso: el último aviso del servidor, sin la hora (lo que se le dice si el arranque se detiene)', () => {
  const d = mkdtempSync(join(tmpdir(), 'reinicio-'))
  const log = join(d, 'reinicio.log')
  writeFileSync(log, `[actualizar 1:00:00] arranco Neurona 26.12.17\n[arbrain 1:00:01] Downloading Neurona v26.12.17…\n[arbrain 1:00:09] I couldn't download Neurona v26.12.17: the connection kept dropping (80 of 271 MB saved).\n\n[arbrain] PROGRAMA_SIN_BAJAR la descarga se cortó 6 veces\n`)
  assert.equal(ultimoAviso(log), "I couldn't download Neurona v26.12.17: the connection kept dropping (80 of 271 MB saved).")
  assert.equal(ultimoAviso(join(d, 'no-existe.log')), 'sin registro')
})
