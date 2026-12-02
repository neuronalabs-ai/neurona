// Voz en vivo (V3): la «ficha» del día, al instante y sin modelo. Solo con la credencial de voz (lib/voz/puerta.ts).
import { atenderVoz, fichaDelDia } from '@/lib/voz/puerta'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return atenderVoz(request, async () => fichaDelDia())
}
