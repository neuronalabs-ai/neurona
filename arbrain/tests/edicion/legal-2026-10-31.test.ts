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
  assert.equal(VERSION_TEXTOS, 'neurona-prueba-2026-11-17')
  assert.equal(huella(), 'd2b0d83ad9156c2df78cbcd5d10f15c90a7cbf3e5c85ecb351cf110e1350b24c', 'cambiaste un texto legal: sube VERSION_TEXTOS y actualiza esta huella')
})

// Capa de entrega (17 nov 2026): los textos son los de Neurona Labs, en versión de prueba y sin abogado todavía.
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
  assert.match(c, /## Los datos de tu cuenta\n- tu nombre, tu correo/, 'II. datos')
  assert.match(c, /## Datos sensibles\nNo te pedimos datos sensibles/, 'II. sensibles identificados')
  assert.match(c, /Finalidades necesarias: [^\n]+\n\nFinalidades secundarias: ninguna/, 'III. finalidades')
  assert.match(c, /## Cómo limitar su uso/, 'IV. limitar uso o divulgación')
  assert.match(c, /20 días hábiles[^\n]+15 días hábiles[^\n]+Es gratis/, 'V. derechos ARCO (arts. 31 y 34)')
  assert.match(c, /## Cambios a este aviso\nSi cambia, te mostramos la versión nueva/, 'VI. cambios')
  assert.match(c, /No transferimos tus datos a terceros/, 'art. 35')
  // Cerebro alojado: quién guarda qué, y que el contenido no se lee.
  assert.match(c, /Somos encargados de lo que tú guardas en tu cerebro/)
  assert.match(c, /está fuera de México/)
  assert.match(c, /Vemos el estado de tu cerebro, no su contenido/)
  assert.match(c, /sin tu permiso expreso para una ayuda concreta, y cada entrada queda anotada/)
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
  assert.match(LICENCIA.cuerpo, /archivo LICENSE\.txt, archivo NOTICE y lista de archivos modificados/)
})
