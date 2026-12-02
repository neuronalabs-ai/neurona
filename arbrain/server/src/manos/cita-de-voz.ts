/**
 * Voz en vivo (Neurona Labs, pieza V3, 2 dic 2026): ¿este mensaje del chat cuenta como «cita» de la persona para el freno
 * de las manos (politica.ts › registrarVoz / citaReal)?
 *
 * Lo que llega por la puerta de la voz (`/api/voz`, la web lo marca `origen: 'voz'`) NO cuenta: no lo escribió la
 * persona, lo resumió su asistente de voz, y ese asistente también oye las respuestas del cerebro (que pueden traer
 * texto de afuera). Si contara, lo que dijo la voz podría autorizar una acción irreversible de las manos sin el clic de
 * la persona. La voz no aprueba nada: lo delicado se confirma en pantalla.
 *
 * Marcar `origen: 'voz'` solo QUITA permisos; cualquier otro valor (o ninguno) se comporta como siempre.
 */
export function cuentaComoCita(cuerpo: Record<string, unknown>): boolean {
  return cuerpo['origen'] !== 'voz'
}
