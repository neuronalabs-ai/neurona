import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { casa, correr, escribir, FALSA, SKILL, sh } from './comun.mjs'
import { buscarLlaves, limpiar } from '../../.claude/skills/diagnostico/revisor.mjs'
import { veredicto } from '../../.claude/skills/diagnostico/armar.mjs'

const ARMAR = SKILL('diagnostico', 'armar.mjs')
const REVISOR = SKILL('diagnostico', 'revisor.mjs')

test('el revisor encuentra cada tipo de llave y no confunde huellas, rutas ni fechas', () => {
  const llaves = [
    FALSA.anthropic(), FALSA.google(), 'sk-or-v1-' + 'a1'.repeat(16), 'gsk_' + 'Ab1'.repeat(10), 'ghp_' + 'Zz9'.repeat(12),
    'Authorization: Bearer ' + 'tok3n'.repeat(6), 'password=SuperSecreta123', 'https://ana:clave123' + '@' + 'github.com/ana/x.git',
    '-----BEGIN OPENSSH ' + 'PRIVATE KEY-----', 'token ' + 'Ab9'.repeat(15),
  ]
  for (const l of llaves) assert.equal(buscarLlaves(l).length, 1, `no detectó: ${l.slice(0, 12)}`)
  const inocentes = [
    'commit 4f9a2c1e8b7d6a5f4e3d' + '2c1b0a9f8e7d6c5b4a39',
    'sha256 9916aa2251f9e2f17dc189336a31701a51a4154e87916a1b4c1bb1c6a8205735',
    '2026-12-02T10:07:33.123Z servidor listo en 127.0.0.1:4310',
    'at /_next/static/chunks/app/(main)/chat/page-1a2B3c4D5e6F7a8B9c0D1e2F3a4B5c6D.js:1:2345',
    'GET /api/idioma 200 12ms', 'versión 0.2.30 · rama mi-arbrain',
  ]
  for (const l of inocentes) assert.equal(buscarLlaves(l).length, 0, `falso positivo: ${l}`)
})

test('limpiar quita la línea entera, el bloque de llave privada completo, y tapa correo, teléfono y usuario', () => {
  const t = ['ok 1', `error con ${FALSA.anthropic()} al conectar`, '-----BEGIN RSA ' + 'PRIVATE KEY-----', 'MIIEow', 'abc', '-----END RSA PRIVATE KEY-----',
    'escribió ana.perez@gmail.com desde +52 984 ' + '123 4567 en /Users' + '/anaperez/Arbrain', 'ok 2'].join('\n')
  const { texto, quitadas } = limpiar(t)
  assert.equal(quitadas.length, 5)
  assert.doesNotMatch(texto, /sk-ant|MIIEow|ana\.perez|984 123|anaperez/)
  assert.match(texto, /\[correo\].*\[teléfono\].*\/Users\/~\/Arbrain/)
  assert.match(texto, /^ok 1$/m); assert.match(texto, /^ok 2$/m)
  assert.equal(buscarLlaves(texto).length, 0)
})

test('paquete con una llave falsa sembrada en los registros: el revisor la detecta y no sale en el diagnóstico', () => {
  const c = casa()
  const sembrada = `2026-12-02T10:00:00Z [daemon] conectando con llave ${FALSA.anthropic()}`
  escribir(join(c.datos, 'logs/daemon.log'), ['2026-12-02T09:59:00Z [daemon] arrancó', sembrada, '2026-12-02T10:00:01Z [daemon] error 401 de ana@ejemplo.com'].join('\n') + '\n')
  escribir(join(c.datos, 'logs/servidor.log'), 'servidor listo\n')
  escribir(join(c.datos, 'web/logs/errores-pantalla.jsonl'), JSON.stringify({ fecha: 'x', mensaje: 'Cannot read properties of undefined', ruta: '/chat', build: 'b1', stack: 'at x', conversacion: 'TEXTO PRIVADO DE UNA CONVERSACION' }) + '\n')
  escribir(join(c.datos, 'daemon/config/llaves.json'), JSON.stringify({ gemini: FALSA.google() }))
  escribir(join(c.home, '.arbrain/actualizacion.json'), JSON.stringify({ id: 'x', estado: 'ok', version: '0.2.30', url: 'http://127.0.0.1:4310/?t=secreto', app: 'reiniciada', fecha: '2026-12-02' }))
  escribir(join(c.raiz, 'VERSION'), '0.2.30\n')

  // El revisor solo, sobre el registro crudo: lo encuentra y sale con 1 (no deja pasar).
  const crudo = correr(REVISOR, [join(c.datos, 'logs/daemon.log')], c)
  assert.equal(crudo.status, 1)
  assert.equal(crudo.k.HALLAZGOS, '1')
  assert.match(crudo.k.HALLAZGO, /^2\|anthropic\|sk-a…\(\d+\)$/)
  assert.doesNotMatch(crudo.out, /XXXXXXXX/)

  const r = correr(ARMAR, [], c)
  assert.equal(r.status, 0)
  assert.equal(r.k.ESTADO, 'LISTO')
  assert.equal(r.k.LINEAS_QUITADAS, '1')
  assert.equal(r.k.TIPOS_QUITADOS, 'anthropic')
  assert.equal(r.k.REVISOR, '0')
  const paquete = readFileSync(r.k.ARCHIVO, 'utf8')
  assert.doesNotMatch(paquete, /sk-ant|AIza|ana@ejemplo|TEXTO PRIVADO|secreto|t=/)
  assert.match(paquete, /versión: 0\.2\.30/)
  assert.match(paquete, /Cannot read properties of undefined/)
  assert.match(paquete, /línea quitada: parecía una llave \(anthropic\)/)
  assert.equal(correr(REVISOR, [r.k.ARCHIVO], c).status, 0)
  const ultimo = JSON.parse(readFileSync(join(c.home, '.config/neurona/diagnostico-ultimo.json'), 'utf8'))
  assert.equal(ultimo.estado, 'LISTO'); assert.equal(ultimo.revisor, 0)
})

test('el diagnóstico sale en inglés si se pide, y funciona sin carpeta de datos', () => {
  const c = casa()
  const r = correr(ARMAR, ['--idioma', 'en'], { ...c, datos: join(c.base, 'no-existe') }, { NEURONA_DATOS: '' })
  assert.equal(r.k.ESTADO, 'LISTO')
  assert.match(readFileSync(r.k.ARCHIVO, 'utf8'), /^# Neurona diagnostic/)
})

test('el último candado: si algo con forma de llave quedara en el texto final, no se guarda', () => {
  assert.equal(veredicto('todo bien\nversión 0.2.30'), 'LISTO')
  assert.equal(veredicto(`se coló ${FALSA.google()}`), 'BLOQUEADO')
})
