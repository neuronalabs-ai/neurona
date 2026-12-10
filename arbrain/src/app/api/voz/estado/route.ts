// Voz en vivo (V3): «estado» de un folio de la voz (solo sus folios). Solo con la credencial de voz (lib/voz/puerta.ts).
import { CLAUDECLAW_TOKEN, urlDaemonCliente } from '@/lib/claudeclaw'
import { atenderVoz, estadoDeFolio } from '@/lib/voz/puerta'

export async function POST(request: Request) {
  return atenderVoz(request, async () => {
    const cuerpo = await request.json().catch(() => ({})) as { folio?: unknown; enSegundoPlano?: unknown }
    return estadoDeFolio(cuerpo, { url: urlDaemonCliente(), token: CLAUDECLAW_TOKEN })
  })
}
