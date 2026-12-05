// 26.12.16 (ronda 8 de clientes de prueba, intento 1): antes de encender Manos y ojos, Nuri le prometió a Rubén
// «te lo enseño y tú das el clic final» y se corrigió sola en el mensaje siguiente. Lo sacó del contrato y del manual
// de computer use, que decían que lo irreversible pide siempre su clic; en Autónomo, lo que la persona pidió sale sin
// clic (freno.ts, I8). Aquí, que los dos textos digan la regla según el modo y no vuelva la versión de «siempre».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')

test('el contrato: lo irreversible de las manos sigue el modo y no promete «tú das el clic final»', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.doesNotMatch(c, /irreversible pide su cita textual en `confirmacion` y su clic/)
  assert.match(c, /Lo irreversible \(enviar, borrar, publicar\) sigue la regla 11: en «Preguntar siempre» y «Automático en mi carpeta» pide su clic; en Autónomo, lo que pidió sale sin clic\./)
  assert.match(c, /No le prometas «tú das el clic final» ni inventes su cita\./)
})

test('el manual de computer use: el freno, el sitio nuevo y la prueba dicen qué pasa en cada modo', () => {
  const m = sinSaltos(raiz('arbrain/cerebro/manuales/computer-use.md'))
  assert.doesNotMatch(m, /Nuri te pide tus palabras y, además, tu clic en «Permitir esta acción»/)
  assert.doesNotMatch(m, /Para lo irreversible pasa en `confirmacion` sus palabras textuales y espera su clic/)
  assert.match(m, /En los modos «Preguntar siempre» y «Automático en mi carpeta», además, tu clic en «Permitir esta acción» de Neurona\. En el modo Autónomo, lo que pediste sale sin ese clic/)
  assert.match(m, /pagar está bloqueado siempre/)
  assert.match(m, /nunca inventes su cita ni le prometas un clic que su modo no pide/)
  assert.match(m, /en el modo Autónomo, el sitio que pediste se abre sin ese clic/)
  assert.match(m, /\*\*El freno\*\* \(en «Preguntar siempre» o «Automático en mi carpeta»\)/)
})
