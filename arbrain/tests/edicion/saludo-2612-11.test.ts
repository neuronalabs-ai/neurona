// 26.12.11 (prueba en una cuenta limpia, 3-dic): el saludo de Nuri dice lo mismo que el paso «Todo listo» sobre manos y ojos, no
// nombra un «programa» de origen y, en la Neurona (modo servidor), dice «archivo privado de la app», nunca «llavero».
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mensajeBienvenida } from '../../src/features/primer-arranque/textos/bienvenida'

const fuente = (r: string) => readFileSync(new URL(`../../${r}`, import.meta.url), 'utf8')

test('manos y ojos: si quedaron encendidos en la bienvenida, el saludo lo dice; si no, cómo encenderlos', () => {
  const on = mensajeBienvenida('Dedo', { computerUse: true, manosEncendidas: true })
  assert.match(on, /Manos y ojos[^\n]*están encendidos por esta apertura/)
  assert.doesNotMatch(on, /vienen apagados/)
  const onAuto = mensajeBienvenida('Dedo', { computerUse: true, manosEncendidas: true, modo: 'autonomo' })
  // 26.12.21 (14-dic): en Autónomo, como el autor el 7-dic: vienen encendidos y la primera vez el sistema pide permisos.
  assert.match(onAuto, /Manos y ojos[^\n]*vienen encendidos: la primera vez que los uso, tu sistema te pide sus permisos\. Los apagas cuando quieras en Ajustes › Esta computadora/)
  const off = mensajeBienvenida('Dedo', { computerUse: true, manosEncendidas: false })
  assert.match(off, /vienen apagados: los enciendes en Ajustes › Esta computadora/)
  // La ruta lee el estado real del interruptor (el daemon), no solo si existe.
  assert.match(fuente('src/app/api/primer-arranque/route.ts'), /manosEncendidas/)
})

test('llaves y privacidad: sin «programa» ni «Privacidad» de origen; en modo servidor, archivo privado', () => {
  const m = mensajeBienvenida('Dedo')
  assert.doesNotMatch(m, /programa|recibe cifras|Ajustes › Privacidad|expediente/)
  const src = fuente('src/features/primer-arranque/textos/bienvenida.ts')
  assert.match(src, /esModoServidor\(\) \? tr\('- Tus llaves están en un archivo privado de la app en esta computadora/)
})

test('recorrido: «Tu meta» y «Tu retrato» sin el programa ni el expediente (es, en, guion y copia incorporada)', () => {
  for (const f of ['src/features/primer-arranque/textos/tour-guion.ts', 'src/features/primer-arranque/textos/tour-guion-en.ts', '../.claude/skills/tour-bienvenida/guion.md', '../.claude/skills/tour-bienvenida/guion.en.md']) {
    assert.doesNotMatch(fuente(f), /con el programa|to the program|expediente|from your intake/, f)
  }
})

test('voz en vivo: el aviso no da por hecho que hay pacientes', () => {
  const s = fuente('src/features/voz-en-vivo/SeccionVozEnVivo.tsx')
  assert.doesNotMatch(s, /No la uses con datos de pacientes\./)
  assert.match(s, /datos delicados de otras personas \(pacientes, clientes\)/)
})
