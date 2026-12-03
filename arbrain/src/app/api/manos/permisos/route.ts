import { alDaemon, NOCACHE, soloAppCliente } from '@/lib/daemon-local'

// Permisos de macOS de Neurona Manos (26.12.12, hallazgos 9, 10 y 23). GET = estado (si faltaba Grabación de pantalla,
// el daemon reinicia antes las manos: así, tras dar el permiso, no hay que cerrar nada). POST { pedir: true } = que
// macOS se los pida a Neurona Manos (la app aparece sola en la lista y se abre su panel); POST { abrir } = el panel
// exacto. Solo la app; el daemon es quien habla con las manos y con macOS.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const no = await soloAppCliente()
  if (no) return no
  return alDaemon('/manos/permisos', { plazoMs: 25_000 })
}

export async function POST(request: Request) {
  const no = await soloAppCliente(request, true)
  if (no) return no
  const body = await request.json().catch(() => ({})) as { pedir?: unknown; abrir?: unknown }
  const cuerpo = body.pedir === true ? { pedir: true } : (body.abrir === 'accesibilidad' || body.abrir === 'pantalla') ? { abrir: body.abrir } : null
  if (!cuerpo) return Response.json({ error: 'pedir o abrir' }, { status: 400, headers: NOCACHE })
  return alDaemon('/manos/permisos', { method: 'POST', body: JSON.stringify(cuerpo), plazoMs: 40_000 })
}
