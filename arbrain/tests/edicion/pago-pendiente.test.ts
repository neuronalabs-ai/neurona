// 26.12.22 en Windows de verdad: con la suscripción de Claude vencida (403), la app mandaba a «Recargar crédito en
// Anthropic» porque el aviso trae la dirección «…/settings/billing», y la bienvenida decía «Nuri conectado».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as regla from '../../src/features/primer-arranque/lib/sin-saldo'
import { RECARGAR, reprobarAlVolver } from '../../src/features/primer-arranque/lib/llaves'

const { clasificarFalloDeCuenta, esSinSaldo, esLlaveRechazada, mensajeFalloDeCuenta, turnoSinCredito, turnoPagoPendiente } = regla
const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')
const EN = JSON.parse(fuente('server/src/i18n/en.json')) as Record<string, string>
const en = (t: string, v?: Record<string, string | number>) => (EN[t] ?? t).replace(/\{(\w+)\}/g, (_, k) => String(v?.[k] ?? k))
/** Lo que contestó Claude Code, tal cual. */
const VENCIDO = "Claude Code can't use your Claude subscription, usually because a payment is past due · Pay or renew at https://claude.ai/settings/billing (if you just paid, try again shortly), or use an Anthropic API key instead"

test('el 403 de pago vencido es pago pendiente: ni crédito agotado ni sesión vencida', () => {
  assert.equal(clasificarFalloDeCuenta({ texto: VENCIDO }), 'pago_pendiente')
  assert.equal(clasificarFalloDeCuenta({ status: 403, error: 'billing_error' }), 'pago_pendiente')
  assert.equal(clasificarFalloDeCuenta({ error: 'authentication_failed', texto: VENCIDO }), 'pago_pendiente')
  assert.equal(esSinSaldo(VENCIDO), false)
})

test('lo de siempre no cambia: crédito de API agotado y sesión vencida', () => {
  assert.equal(clasificarFalloDeCuenta({ texto: 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.' }), 'sin_saldo')
  assert.equal(clasificarFalloDeCuenta({ status: 400, error: 'billing_error' }), 'sin_saldo')
  assert.equal(clasificarFalloDeCuenta({ status: 402 }), 'sin_saldo')
  assert.equal(clasificarFalloDeCuenta({ status: 403 }), 'llave_invalida')
  assert.equal(clasificarFalloDeCuenta({ texto: 'Not logged in · Please run /login' }), 'llave_invalida')
})

test('el aviso dice qué pasa y adónde ir, en los dos idiomas, y el chat lo reconoce aunque no traiga el detalle', () => {
  for (const [tr, frase] of [[undefined, /^Tu suscripción de Claude tiene un pago pendiente/], [en, /^Your Claude subscription has a payment due/]] as const) {
    for (const detalle of [VENCIDO, 'API Error: 403 (billing_error)']) {
      const m = mensajeFalloDeCuenta('pago_pendiente', 'suscripcion', detalle, tr ? { tr } : {})
      assert.match(m, frase)
      assert.match(m, /claude\.ai\/settings\/billing/)
      const msg = { error: true, diagnostic: m, content: '' }
      assert.ok(turnoPagoPendiente(msg))
      assert.ok(!turnoSinCredito(msg) && !esLlaveRechazada(msg))
    }
  }
  assert.ok(!turnoPagoPendiente({ error: false, diagnostic: VENCIDO }))
  assert.ok(!turnoPagoPendiente({ error: true, diagnostic: mensajeFalloDeCuenta('sin_saldo', 'anthropic', 'API Error: 402') }))
})

test('con OpenRouter, un 403 de cobro no culpa a la suscripción de Claude', () => {
  assert.match(mensajeFalloDeCuenta('pago_pendiente', 'openrouter', 'API Error: 403 (billing_error)'), /^Tu cuenta de OpenRouter se quedó sin crédito/)
})

test('chat, llaves y bienvenida: el botón va a claude.ai y nada dice «conectado»', () => {
  assert.equal(RECARGAR.suscripcion, 'https://claude.ai/settings/billing')
  assert.equal(reprobarAlVolver({ ok: false, code: 'pago_pendiente' }), true)
  assert.match(fuente('server/src/cliente/probar-llave.ts'), /esPagoPendiente\(t\)\) return \{ code: CODIGO_PAGO_PENDIENTE/)
  assert.match(fuente('src/features/chat/components/ChatPanel.tsx'), /turnoPagoPendiente\(msg\) \? \(\s*<RecargaEnChat pago /)
  const panel = fuente('src/features/primer-arranque/components/PanelLlaves.tsx')
  assert.match(panel, /pagoPendiente \? tr\('Pago pendiente'\) : tr\('En uso'\)/)
  const p = fuente('src/features/primer-arranque/components/PrimerArranque.tsx')
  // El caso va antes de «Levy conectado con tu Claude Code».
  assert.ok(p.indexOf(": pagoPendiente ? <Resumen tono=\"alerta\">") > 0)
  assert.ok(p.indexOf(": pagoPendiente ? <Resumen tono=\"alerta\">") < p.indexOf("tr('Levy conectado con tu Claude Code (tu suscripción)')"))
})
