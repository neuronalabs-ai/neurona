// Textos legales finales (31 oct 2026; docs/builds/legal-2026-10-31/REVISION.md): sin aviso de borrador ni huecos
// [COMPLETAR], el aviso de privacidad trae los seis elementos del art. 15 de la LFPDPPP, los términos no eximen de dolo
// ni culpa grave, y la huella fijada obliga a subir VERSION_TEXTOS al cambiar una palabra (la app vuelve a pedirlos).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { AVISO_VERSION, DOCUMENTOS_LEGALES, LICENCIA, PRIVACIDAD, RESPONSABLE, TERMINOS, VERSION_TEXTOS } from '../../src/features/primer-arranque/textos/legales'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')
const huella = () => createHash('sha256').update(`${VERSION_TEXTOS}\n${DOCUMENTOS_LEGALES.map(d => `${d.titulo}\n${d.resumen}\n${d.cuerpo}`).join('\n\n')}`).digest('hex')

test('la huella de los textos está fijada a su versión: cambiar una palabra exige subir VERSION_TEXTOS', () => {
  assert.equal(VERSION_TEXTOS, 'neurona-local-prueba-2026-12-02')
  assert.equal(huella(), 'ddac78fd471d3684fcc4d3719a27b04df676a715241848b658b4dcef87e6de5e', 'cambiaste un texto legal: sube VERSION_TEXTOS y actualiza esta huella')
})

// Capa Neurona (A5, 2 dic 2026): los textos son los de Neurona Labs para la Neurona LOCAL, en versión de prueba y sin abogado todavía.
test('versión de prueba dicha en cada documento, sin huecos [COMPLETAR] ni aviso amarillo, y sin nombres del autor de la fuente', () => {
  assert.match(AVISO_VERSION, /^Versión de prueba /)
  for (const d of DOCUMENTOS_LEGALES) {
    assert.ok(d.cuerpo.startsWith('## Versión de prueba\n'), d.id)
    assert.ok(!/\[COMPLETAR|\[NOMBRE|\[PENDIENTE|BORRADOR/i.test(`${d.resumen}\n${d.cuerpo}`), d.id)
  }
  assert.equal(RESPONSABLE.nombre, 'Neurona Labs LLC')
  assert.ok(!/Daniel|Carre[óo]n|Jorge|saasfactory|arbrain|Levy/i.test(fuente('src/features/primer-arranque/textos/legales.ts')), 'nombres ajenos en legales.ts')
  const ui = fuente('src/features/primer-arranque/components/DocumentosLegales.tsx')
  assert.match(ui, /\{AVISO_VERSION\}/)
  assert.ok(!/AVISO_BORRADOR|bg-warning/.test(ui))
  assert.ok(!/bg-warning/.test(fuente('src/features/seguridad/components/ConsentimientoAutonomia.tsx')))
  assert.ok(!/Borrador pendiente de revisión legal/.test(fuente('src/features/primer-arranque/components/PrimerArranque.tsx')))
})

test('aviso de privacidad: los seis elementos del art. 15 LFPDPPP', () => {
  const c = PRIVACIDAD.cuerpo
  assert.ok(c.includes(`${RESPONSABLE.nombre}${RESPONSABLE.domicilio ? `, con domicilio en ${RESPONSABLE.domicilio}` : ''} («Neurona Labs», «nosotros»), es responsable`), 'I. identidad y domicilio del responsable')
  assert.match(c, /## Lo que sí nos llega\nNada automático/, 'II. datos')
  assert.match(c, /## Datos sensibles\nNo te pedimos datos sensibles/, 'II. sensibles identificados')
  assert.match(c, /Finalidades necesarias: [^\n]+\n\nFinalidades secundarias: ninguna/, 'III. finalidades')
  assert.match(c, /## Cómo limitar su uso/, 'IV. limitar uso o divulgación')
  assert.match(c, /20 días hábiles[^\n]+15 días hábiles[^\n]+Es gratis/, 'V. derechos ARCO (arts. 31 y 34)')
  assert.match(c, /## Cambios a este aviso\nSi cambia, te mostramos la versión nueva/, 'VI. cambios')
  assert.match(c, /No transferimos tus datos a terceros/, 'art. 35')
  // Neurona local: todo se queda en su computadora; nada del alojado (servidor nuestro, respaldos nuestros, cuenta).
  assert.match(c, /Tu Neurona corre en tu computadora/)
  assert.match(c, /no hay una puerta de Neurona Labs a tu computadora/)
  assert.match(c, /GitHub recibe la dirección IP/)
  for (const d of DOCUMENTOS_LEGALES) assert.ok(!/nuestro servidor|alojad|Somos encargados|darte de alta|tu plan tiene costo/i.test(d.cuerpo), `${d.id}: texto del cerebro alojado`)
  if (RESPONSABLE.correo) assert.ok(c.includes(RESPONSABLE.correo), 'V. correo para derechos')
})

test('términos y licencia: sin exención de dolo, sin tribunal inventado y sin ostentar una marca como registrada', () => {
  assert.match(TERMINOS.cuerpo, /Nada de esto limita nuestra responsabilidad por dolo o culpa grave/)
  assert.match(TERMINOS.cuerpo, /Procuraduría Federal del Consumidor/)
  assert.ok(!/renunciando a cualquier otro fuero|se limita a/.test(TERMINOS.cuerpo))
  assert.match(LICENCIA.cuerpo, /signos distintivos de Neurona Labs LLC/)
  assert.ok(!/registrad[ao]|IMPI/.test(LICENCIA.cuerpo), 'LFPPI art. 386-XVI: no decir «registrada» sin registro')
  // Apache-2.0, sección 4: la licencia, los avisos y la lista de archivos cambiados viajan con el sistema.
  assert.match(LICENCIA.cuerpo, /Apache License 2\.0/)
  assert.match(LICENCIA.cuerpo, /archivo LICENSE, archivo NOTICE y el historial del repositorio/)
})
