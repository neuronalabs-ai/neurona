// Voz en vivo (V3): el módulo de voz comprueba aquí que su credencial vale, sin tocar el cerebro (lib/voz/puerta.ts).
import { atenderVoz } from '@/lib/voz/puerta'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return atenderVoz(request, async () => ({ ok: true }))
}
