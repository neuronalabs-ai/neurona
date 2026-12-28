// 26.12.23: lo que la persona acepta y lo que Neurona hace dicen lo mismo. En vivo (Windows, 27 dic) la tarjeta de las manos
// decía que enviar «te lo sigue preguntando aparte» y en Autónomo lo que uno pide se envía sin otro clic.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fraseFreno } from '../../src/features/permisos/lib/permiso-app'

const leer = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')

test('la tarjeta de permiso por app dice qué pasa en el modo de la persona', () => {
  const auto = fraseFreno({ modo: 'autonomo' })
  assert.match(auto, /lo hace sin preguntarte otra vez/)
  assert.match(auto, /Lo que no le pediste te lo enseña antes/)
  for (const modo of ['preguntar', 'carpeta'] as const) assert.match(fraseFreno({ modo }), /te lo pregunta aparte/)
  // Sin saber el modo nunca promete preguntar.
  assert.equal(fraseFreno({}), auto)
  for (const modo of ['preguntar', 'carpeta', 'autonomo'] as const) assert.match(fraseFreno({ modo }), /Nunca paga/)
})

test('el servidor manda el modo con cada tarjeta y la tarjeta lo usa', () => {
  assert.match(leer('server/src/server.ts'), /permisosAppDelDaemon\(\)\.pendientes\(\)\.map\(p => \(\{ \.\.\.p, modo: modoPermisos\(\) \}\)\)/)
  assert.match(leer('src/features/permisos/components/TarjetaPermisoApp.tsx'), /tr\(fraseFreno\(p\)\)/)
})

test('ningún texto de la app promete un clic que en Autónomo no se pide', () => {
  for (const r of ['src/features/permisos/components/TarjetaPermisoApp.tsx', 'src/features/chat/components/TarjetaComando.tsx', 'src/features/permisos/components/ColaDeAprobaciones.tsx', 'server/src/i18n/en.json'])
    assert.doesNotMatch(leer(r), /siempre pide tu clic|te lo sigue preguntando aparte/i, r)
  const manual = leer('cerebro/manuales/computer-use.md')
  assert.doesNotMatch(manual, /clic por\s+comando como siempre/)
  assert.match(manual, /En el modo Autónomo, lo que pediste sale sin ese clic/)
})
