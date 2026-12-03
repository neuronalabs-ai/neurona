import { NOCACHE, soloAppCliente, tokenDaemon } from '@/lib/daemon-local'
import { esModoServidor, urlControl } from '@/lib/modo-servidor'
import { tr } from '@/shared/i18n'

// Ajustes › Voz en vivo (Neurona Labs, pieza V4, 2-dic 2026). Reenvía al control del motor (neurona/voz/motor.mjs):
//   GET                                  estado (encendida, llave sí/no, módulo, corriendo, motivo)
//   POST {accion:'ajustes', encendida?, nombre?, voz?}   guarda voz.json y arranca o apaga
//   POST {accion:'probar' | 'llamar' | 'colgar'}
//   POST {accion:'pedir-permisos'}      la mini-app «Neurona Voz» pide micrófono y reconocimiento (bienvenida, 26.12.12)
//   POST {accion:'permisos-estado'}     qué tiene «Neurona Voz» (mic, speech: granted | denied | unknown) (26.12.13)
//   POST {accion:'pedir-permiso', que:'mic'|'speech'}   pide uno solo (paso «Permisos» de la bienvenida, 26.12.13)
//   POST {accion:'llave-portapapeles'}   el motor toma la llave de Gemini del portapapeles de la Mac (no pasa por aquí)
// Exige la sesión de la web y, al cambiar algo, origen propio. No es /api/voz: esa es la puerta del módulo de voz, con
// su credencial propia; esta es la de la persona. La llave de Gemini NO pasa por aquí (va por /api/llaves/servidor).

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ACCIONES = new Set(['ajustes', 'probar', 'llamar', 'colgar', 'llave-portapapeles', 'pedir-permisos', 'permisos-estado', 'pedir-permiso'])

async function alControl(ruta: string, metodo: 'GET' | 'POST', cuerpo?: Record<string, unknown>) {
  const control = urlControl()
  const token = tokenDaemon()
  if (!control || !token) return Response.json({ error: tr('El motor de Neurona no le pasó a la web su control. Reinícialo.') }, { status: 503, headers: NOCACHE })
  try {
    const r = await fetch(`${control}${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(metodo === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
      body: metodo === 'POST' ? JSON.stringify(cuerpo ?? {}) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })
    if (r.status === 404) return Response.json({ estado: 'motor-viejo', error: tr('Tu Neurona corre una versión sin voz en vivo. Actualízala.') }, { status: 200, headers: NOCACHE })
    const j = await r.json().catch(() => ({ error: tr('Respuesta ilegible del motor de Neurona.') }))
    return Response.json(j, { status: r.status, headers: NOCACHE })
  } catch {
    return Response.json({ error: tr('No pude hablar con el motor de Neurona. ¿Sigue corriendo?') }, { status: 503, headers: NOCACHE })
  }
}

export async function GET(request: Request) {
  if (!esModoServidor()) return Response.json({ estado: 'sin-modo-servidor' }, { status: 200, headers: NOCACHE })
  const no = await soloAppCliente(request)
  if (no) return no
  return alControl('/voz', 'GET')
}

export async function POST(request: Request) {
  if (!esModoServidor()) return Response.json({ error: tr('No disponible en esta edición.') }, { status: 404, headers: NOCACHE })
  const no = await soloAppCliente(request, true)
  if (no) return no
  const j = await request.json().catch(() => ({})) as Record<string, unknown>
  const accion = typeof j.accion === 'string' && ACCIONES.has(j.accion) ? j.accion : null
  if (!accion) return Response.json({ error: tr('Acción no permitida.') }, { status: 400, headers: NOCACHE })
  if (accion === 'pedir-permiso') return j.que === 'mic' || j.que === 'speech' ? alControl('/voz/pedir-permiso', 'POST', { que: j.que }) : Response.json({ error: 'que: mic | speech' }, { status: 400, headers: NOCACHE })
  if (accion !== 'ajustes') return alControl(`/voz/${accion}`, 'POST')
  // Solo los tres campos de voz.json; nada más viaja al motor.
  const cambio: Record<string, unknown> = {}
  for (const k of ['encendida', 'nombre', 'voz'] as const) if (k in j) cambio[k] = j[k]
  return alControl('/voz/ajustes', 'POST', cambio)
}
