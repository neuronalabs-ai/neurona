// El build que sirve este servidor. La app de escritorio lo compara con el suyo para recargar tras un deploy.
export const dynamic = 'force-dynamic'

export function GET() {
  // `instancia` (26.12.15): el supervisor reconoce SU web (otra instalación en el mismo puerto no cuenta como «corriendo»).
  return Response.json({ build: process.env.NEXT_PUBLIC_ARBRAIN_BUILD ?? null, instancia: process.env.ARBRAIN_INSTANCIA ?? null }, { headers: { 'Cache-Control': 'no-store' } })
}
