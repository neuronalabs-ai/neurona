// 26.12.18 (ronda 11, frases imprecisas): lo que el contrato y las skills hacen decir a Nuri, contra el código.
// Autocorrecciones a media respuesta, género por el nombre («tú misma»), «si encienda», «escribe "Retomar el recorrido"»
// (es un botón), «plantillas vacías» sin abrir la página y «no lo he comprobado» donde el código sí responde.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')
const contrato = sinSaltos(raiz('CLAUDE.md'))

test('tono y trato: sin autocorrecciones, sin «misma/mismo» ni «juntas» por el nombre, «si enciende» de usted', () => {
  assert.match(contrato, /nada de corregirte a media respuesta \(«perdón, me corrijo»/)
  assert.match(contrato, /«tú misma\/mismo», «usted misma\/mismo» \(di «tú» o «por tu cuenta»\), «juntas\/juntos» \(di «tú y yo»\)/)
  assert.match(contrato, /«si enciende», nunca «si encienda»/)
})

test('«Oye Nuri» y «Hey Nuri» despiertan las dos y la escucha es en la Mac: el contrato lo dice como el código', () => {
  // El motor de la voz: el nombre de fábrica es Nuri y despierta con «Oye» y con «Hey».
  assert.match(raiz('neurona/voz/motor.mjs'), /NOMBRE_POR_DEFECTO = 'Nuri'/)
  assert.match(raiz('neurona/voz/motor.mjs'), /«Oye Nuri» \/ «Hey Nuri»/)
  assert.match(contrato, /«"Oye Nuri" y "Hey Nuri" la despiertan las dos\. Mientras espera esa frase, la escucha es dentro de tu Mac y ese audio no sale/)
  assert.match(sinSaltos(raiz('.claude/skills/voz-en-vivo/SKILL.md')), /«Oye Nuri» y «Hey Nuri» despiertan las dos; mientras espera esa frase, la escucha es dentro de la Mac/)
})

test('las capturas de manos y ojos quedan en la Mac (código) y el texto lo dice', () => {
  // Las capturas se escriben como archivos privados (0600) en su carpeta de datos o en la temporal del sistema.
  assert.match(raiz('arbrain/server/src/manos/cerebro.ts'), /writeFileSync\(ruta, Buffer\.from\(png, 'base64'\), \{ mode: 0o600 \}\)/)
  assert.match(raiz('arbrain/server/src/manos/adaptadores/casa.ts'), /join\(tmpdir\(\), `manos-casa-/)
  assert.match(contrato, /las capturas de tu pantalla van a tu cuenta de Claude y también quedan en tu Mac, como archivos privados de tu usuario/)
  assert.match(sinSaltos(raiz('arbrain/cerebro/manuales/computer-use.md')), /además quedan en tu Mac, como archivos privados de tu usuario/)
})

test('«Retomar el recorrido» es un botón (el de la app) y una página se describe solo después de abrirla', () => {
  assert.match(raiz('arbrain/src/features/primer-arranque/components/BarraTour.tsx'), /tr\('Retomar el recorrido · \{n\}'/)
  assert.match(sinSaltos(raiz('.claude/skills/tour-bienvenida/SKILL.md')), /es un botón: dile que toque \*\*Retomar el recorrido\*\* \(Resume the tour\) abajo del chat \(no que lo escriba en el chat\)/)
  assert.match(sinSaltos(raiz('.claude/skills/canvas/SKILL.md')), /Lo que hay dentro de una página se dice solo después de abrirla con `pagina`/)
})
