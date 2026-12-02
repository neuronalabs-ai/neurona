/**
 * Capa Neurona (A5): la marca con la que nace una Neurona local, antes de que el dueño la bautice.
 *
 * Sin `mi-marca/marca.json` (o sin nombre, asistente o logo dentro), la ventana, el manifiesto del teléfono y los
 * avisos salen como Neurona y no con los nombres del autor. Lo que el dueño ponga en `mi-marca/` siempre gana.
 * Vive aparte de `lib/mi-marca.ts` (del autor) para no cambiar lo que esa función devuelve ni sus pruebas.
 */
/** El sistema se llama Neurona; el asistente, hasta que el dueño le ponga nombre, «tu asistente». */
export const MARCA_DE_FABRICA = { nombre: 'Neurona', asistente: 'tu asistente' } as const

/** El logo de Neurona Labs (public/neurona/). También es la cara del asistente: el retrato del autor no se licencia. */
export const LOGO_DE_FABRICA = '/neurona/icon-512.png'
export const ICONOS_DE_FABRICA = [
  { src: '/neurona/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/neurona/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/neurona/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
]

/** La marca del dueño, con la de fábrica en lo que falte. Pura. */
export function conFabrica<T extends { nombre: string | null; logo: string | null; asistente?: string | null; avatar?: string | null }>(m: T | null): T {
  const base = (m ?? { nombre: null, logo: null }) as T
  return {
    ...base,
    nombre: base.nombre || MARCA_DE_FABRICA.nombre,
    asistente: base.asistente || MARCA_DE_FABRICA.asistente,
    logo: base.logo || LOGO_DE_FABRICA,
    avatar: base.avatar || base.logo || LOGO_DE_FABRICA,
  }
}
