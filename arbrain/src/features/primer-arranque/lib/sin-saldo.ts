// «Sin crédito» en la web: la MISMA regla del daemon (server/src/cliente/sin-saldo.ts), reexportada, no copiada.
// La usan el chat (burbuja de error → «Recargar», solo en la edición cliente) y las pruebas.
import { esPagoPendiente, esSinSaldo } from '../../../../server/src/cliente/sin-saldo.ts'
export * from '../../../../server/src/cliente/sin-saldo.ts'

/**
 * ¿El turno falló porque la cuenta no tiene crédito? El diagnóstico (mensaje del daemon) manda; el texto del turno solo
 * cuenta si es corto (el SDK a veces deja el aviso del proveedor como texto, p. ej. «Credit balance is too low»), para
 * no confundir una respuesta larga que hable de facturación con un 402.
 */
export const turnoSinCredito = (msg: Turno): boolean => turnoDice(msg, esSinSaldo)
/** ¿O porque la suscripción de Claude tiene un pago pendiente? Misma lectura del turno. */
export const turnoPagoPendiente = (msg: Turno): boolean => turnoDice(msg, esPagoPendiente)

type Turno = { error?: boolean; diagnostic?: string; content?: string }
function turnoDice(msg: Turno, es: (texto: unknown) => boolean): boolean {
  if (!msg.error) return false
  return es(msg.diagnostic) || ((msg.content ?? '').length < 400 && es(msg.content))
}
