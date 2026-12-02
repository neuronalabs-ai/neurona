// Capa de entrega: el manifiesto del teléfono con el nombre del sistema, el del asistente y el logo de `mi-marca/`.
// Sin `mi-marca/` devuelve el del autor tal cual. Un logo PNG o WebP debe ser cuadrado, de 512 px.
import base from '../../../../../public/manifest-cliente.json'
import { dirMiMarca, leerLogo, leerMiMarca } from '@/lib/mi-marca'
import { conNombres, nombreSuelto } from '@/lib/mi-marca-texto'
import { tr } from '@/shared/i18n/tr'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const dir = dirMiMarca()
  const m = await leerMiMarca(dir)
  const logo = m.logo ? await leerLogo(dir) : null
  const icono = m.logo && logo ? { src: m.logo, sizes: logo.tipo === 'image/svg+xml' ? 'any' : '512x512', type: logo.tipo } : null
  const propio = m.nombre ? nombreSuelto(m.nombre) : base.name
  return Response.json({
    ...base,
    name: propio,
    short_name: propio,
    // En inglés, lo que el catálogo traduce sale traducido (los accesos directos); lo demás sigue en español.
    description: conNombres(tr(base.description), m),
    icons: icono ? [{ ...icono, purpose: 'any' }] : base.icons,
    shortcuts: base.shortcuts.map((s) => ({ ...s, name: conNombres(tr(s.name), m), icons: icono ? [icono] : s.icons })),
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' } })
}
