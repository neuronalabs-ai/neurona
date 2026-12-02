// Voz en vivo (V3): «consultar» y «encargar» dejan aquí su recado. Solo con la credencial de voz (lib/voz/puerta.ts).
import { CLAUDECLAW_TOKEN, urlDaemonCliente } from '@/lib/claudeclaw'
import { atenderVoz, dejarRecado } from '@/lib/voz/puerta'

export async function POST(request: Request) {
  return atenderVoz(request, async () => {
    const cuerpo = await request.json().catch(() => ({})) as { texto?: unknown; rapido?: unknown }
    return dejarRecado(cuerpo, { url: urlDaemonCliente(), token: CLAUDECLAW_TOKEN })
  })
}
