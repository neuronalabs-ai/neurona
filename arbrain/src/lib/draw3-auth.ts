/**
 * Unified auth for the draw3 canvas API.
 *
 * The canvas runs on three surfaces that must all reach the same API:
 *  1. Agent (Levy / ClaudeClaw)  → Bearer OPENCLAW_GATEWAY_TOKEN
 *  2. Desktop app (Tauri)        → localhost + MISSION_CONTROL_DESKTOP_EMBED bypass
 *  3. Web (Vercel)               → authenticated Supabase session (cookie)
 *
 * Before this helper, the routes only accepted (1) and (2), so the web app got
 * 401s (stuck "Loading Canvas v3…" + empty drawings list). This accepts all three.
 */
import { isDesktopAuthBypassRequest, sameSecret } from '@/lib/desktop-auth'
import { createClient } from '@/lib/supabase/server'

export async function authenticateDraw3(request: Request): Promise<boolean> {
  // 1. Desktop localhost bypass (fast, no cookie read)
  if (isDesktopAuthBypassRequest(request)) return true

  // 2. Agent gateway token, o el pase de agente (26.12.17). Contrato v2: los agentes de la edición cliente ya no tienen
  //    el token del daemon; dibujan con `ARBRAIN_PASE_AGENTE` (ayudante `.claude/skills/canvas/lienzo.mjs`). El proxy ya
  //    lo dejaba pasar a /api/canvas (`bearerDelDaemon`), pero aquí se rechazaba: el lienzo contestaba 401 a Nuri.
  const authHeader = request.headers.get('authorization')
  const token = process.env.OPENCLAW_GATEWAY_TOKEN
  if (token && authHeader && sameSecret(authHeader.replace('Bearer ', ''), token)) return true
  if (paseDeAgente(authHeader)) return true

  // 3. Authenticated web session (Supabase cookie). server.ts also resolves the
  //    desktop bypass user, so this covers logged-in web users.
  try {
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    return Boolean(data?.user)
  } catch {
    return false
  }
}

/** ¿Trae el pase de agente (32+ caracteres, como `proxy-cliente.ts › bearerDelDaemon`)? Pura salvo el entorno. */
export function paseDeAgente(autorizacion: string | null, pase = process.env.ARBRAIN_PASE_AGENTE ?? ''): boolean {
  if (!autorizacion?.startsWith('Bearer ') || pase.length < 32) return false
  return sameSecret(autorizacion.slice(7).trim(), pase)
}
