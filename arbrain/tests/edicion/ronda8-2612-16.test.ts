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
  assert.match(m, /En los modos «Preguntar siempre» y «Automático en mi carpeta», además, tu clic en el botón de la tarjeta de Neurona: «Sí, enviarlo», «Sí, borrar» o «Sí, publicarlo» \(Yes, send it \/ Yes, delete \/ Yes, publish it\) y, para lo demás, «Permitir esta acción» \(Allow this action\)\. En el modo Autónomo, lo que pediste sale sin ese clic/)
  assert.match(m, /pagar está bloqueado siempre/)
  assert.match(m, /nunca inventes su cita ni le prometas un clic que su modo no pide/)
  assert.match(m, /en el modo Autónomo, el sitio que pediste se abre sin ese clic/)
  assert.match(m, /\*\*El freno\*\* \(en «Preguntar siempre» o «Automático en mi carpeta»\)/)
})

// Intento 2: «Give me five minutes» al abrir el primer encuentro (C3), un tiempo inventado. Venía del «Son 5 minutos»
// del manual del retrato; el contrato ya prohíbe minutos por su cuenta («Cifras y tiempos»).
test('el primer encuentro y el retrato no prometen minutos', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.match(c, /Pregunta, de una en una y sin prometer cuántos minutos toma:/)
  const r = sinSaltos(raiz('arbrain/cerebro/manuales/retrato.md'))
  assert.doesNotMatch(r, /Son 5 minutos/)
  assert.match(r, /Sin decirle cuántos minutos toma\./)
})

// Intento 2: también «a lo mejor lo arreglamos en un minuto» (C4) y «2 and 3 are quick» (C6).
test('«Cifras y tiempos» nombra los tiempos de la conversación, no solo los de guardar', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.match(c, /ni cuánto te va a llevar a ti o a la persona \(«dame cinco minutos», «lo arreglamos en un minuto», «son rápidas»\)/)
})
