// 26.12.14 (ronda de laboratorio 1 con 26.12.13 en una Mac virtual limpia, 3-dic-2026): arreglos 3 a 8.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mensajeBienvenida } from '../../src/features/primer-arranque/textos/bienvenida'
import { mensajeOferta, PASOS } from '../../src/features/primer-dia/modelo'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')

test('4 · encendidos sin el permiso de macOS: «Todo listo» y el primer mensaje dicen lo mismo, y ya no se apagan al salir', () => {
  const m = mensajeBienvenida('Ana', { computerUse: true, manosEncendidas: true, manosFalta: 'Accesibilidad', modo: 'autonomo' })
  assert.match(m, /están encendidos, pero falta el permiso de Accesibilidad de macOS/)
  assert.doesNotMatch(m, /vienen apagados/)
  // Con el permiso dado, el texto de siempre.
  assert.match(mensajeBienvenida('Ana', { computerUse: true, manosEncendidas: true, modo: 'autonomo' }), /vienen encendidos\. Los apagas cuando quieras/)
  const pa = fuente('src/features/primer-arranque/components/PrimerArranque.tsx')
  // 26.12.21: la bienvenida del autor ya no tiene paso «Permisos»; el permiso que falta lo dice el primer mensaje (arriba).
  assert.doesNotMatch(pa, /JSON\.stringify\(\{ encendido: false \}\)/, 'el paso final ya no apaga manos y ojos')
  const ruta = fuente('src/app/api/primer-arranque/route.ts')
  assert.match(ruta, /alDaemon\('\/manos\/permisos\?ligero=1'/)
  assert.match(ruta, /manosFalta/)
})

test('5 · la página que se ve al abrir la app lleva la marca, no «Arbrain»', () => {
  const r = fuente('src/app/api/desktop/entrar/route.ts')
  assert.doesNotMatch(r, /Entrar a Arbrain|<title>Arbrain/)
  assert.match(r, /MARCA_DE_FABRICA\.nombre/)
})

test('6 · clase 7: el paso 1 nombra las dos formas de conectar', () => {
  const m = fuente('cerebro/manuales/rutinas.md')
  assert.match(m, /Clase 7 \(Rutinas con tope\), paso 1: di siempre las dos formas/)
  assert.match(m, /«Otras formas de conectar \(pegar una llave\)»\*\*, más abajo/)
})

test('7 · «Tu primer día» habla a un cliente de Neurona, no a un alumno', () => {
  const textos = [mensajeOferta('Ana'), ...PASOS.map(p => `${p.titulo} ${p.que} ${p.deja}`)].join('\n')
  assert.doesNotMatch(textos, /primer cliente|tu cuello/)
  assert.match(textos, /la etapa donde se atora tu negocio/)
})

test('8 · el paso «Permisos» y la clase 4 avisan antes de la contraseña de la Mac', () => {
  const p = fuente('src/features/primer-arranque/components/PasoPermisosMac.tsx')
  assert.match(p, /macOS te pedirá la contraseña de tu Mac \(o tu huella\)\. Es normal: escríbela en la ventana de macOS, nunca en el chat\./)
  assert.match(p, /data-aviso-contrasena-mac/)
  const cu = fuente('cerebro/manuales/computer-use.md')
  assert.match(cu, /En el paso 2, \*\*antes\*\* de que pulse, avísale en una línea: «macOS te va a pedir la\ncontraseña de tu Mac/)
})
