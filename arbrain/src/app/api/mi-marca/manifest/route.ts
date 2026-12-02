// Capa de entrega: el manifiesto del teléfono con el nombre del sistema, el del asistente y el logo de `mi-marca/`.
// Sin `mi-marca/`, el de Neurona. Un logo PNG o WebP debe ser cuadrado, de 512 px.
import base from '../../../../../public/manifest-cliente.json'
import { dirMiMarca, leerLogo, leerMiMarca } from '@/lib/mi-marca'
import { conNombres, nombreSuelto } from '@/lib/mi-marca-texto'
import { tr } from '@/shared/i18n/tr'
import { conFabrica, ICONOS_DE_FABRICA } from '@/lib/neurona-fabrica'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET() {
  const dir = dirMiMarca()
  const propia = await leerMiMarca(dir)
  const logo = propia.logo ? await leerLogo(dir) : null
  // Capa Neurona (A5): sin marca del dueño, nombre y logo de Neurona (lib/neurona-fabrica.ts).
  const m = conFabrica(propia)
  const icono = propia.logo && logo ? { src: m.logo, sizes: logo.tipo === 'image/svg+xml' ? 'any' : '512x512', type: logo.tipo } : null
  const propio = m.nombre ? nombreSuelto(m.nombre) : base.name
  return Response.json({
    ...base,
    name: propio,
    short_name: propio,
    // En inglés, lo que el catálogo traduce sale traducido (los accesos directos); lo demás sigue en español.
    description: conNombres(tr(base.description), m),
    icons: icono ? [{ ...icono, purpose: 'any' }] : ICONOS_DE_FABRICA,
    shortcuts: base.shortcuts.map((s) => ({ ...s, name: conNombres(tr(s.name), m), icons: icono ? [icono] : [ICONOS_DE_FABRICA[0]] })),
  }, { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'no-cache' } })
}
