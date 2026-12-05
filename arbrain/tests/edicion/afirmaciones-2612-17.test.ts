// 26.12.17 (ronda 11, familia B): lo que Nuri afirma del respaldo, la actualización y la desinstalación, contra el
// código. Antes: el respaldo «nunca tus conversaciones» con una lista incompleta y «de ahí se recupera» (lienzos, rutinas
// y chat no viajan); la skill de actualizar subía con `git push` sin revisar llaves; «todo se mueve» al desinstalar
// dejaba lo que Claude guarda de cada conversación; un documento mandaba los respaldos a una carpeta que no existe.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const sinSaltos = (t: string) => t.replace(/\s+/g, ' ')

test('respaldo: las conversaciones no viajan (código) y el texto dice lo que sí y lo que no', () => {
  assert.match(raiz('.gitignore'), /^\.claude\/daily\/$/m)
  assert.match(raiz('.claude/skills/respaldo-github/respaldo.mjs'), /'rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', '\.claude\/daily'/)
  const s = sinSaltos(raiz('.claude/skills/respaldo-github/SKILL.md'))
  assert.match(s, /sus notas y su diario, los datos de su negocio \(`mi-negocio\/`\), sus skills/)
  assert.match(s, /\*\*No\*\* viajan \(y no se recuperan de ahí\): sus conversaciones del chat, sus lienzos, sus rutinas y sus llaves/)
  assert.doesNotMatch(s, /Si su Mac se pierde o se daña, de ahí se recupera\./)
  assert.match(sinSaltos(raiz('CLAUDE.md')), /sus lienzos y rutinas tampoco: no prometas «se recupera todo»/)
})

test('actualizar y el servidor respaldan con la skill (revisa llaves), nunca con git push a mano', () => {
  const a = raiz('.claude/skills/actualizar-arbrain/SKILL.md')
  assert.doesNotMatch(a, /`git push origin mi-arbrain`/)
  assert.match(sinSaltos(a), /sigue la skill `respaldo-github` \(`respaldar` y `verificar`: revisa llaves antes de subir\)\. Nunca `git push` a mano\./)
  assert.doesNotMatch(raiz('INSTALAR-NUBE.md'), /push -q origin mi-arbrain/)
})

test('desinstalar: el código mueve también lo que Claude guarda, y el texto no promete de más', () => {
  const d = raiz('arbrain/scripts/instalar/desinstalar.sh')
  assert.match(d, /\$HOME\/\.claude\/projects\/\$\(printf '%s' "\$ruta" \| sed 's\/\[\^A-Za-z0-9\]\/-\/g'\)/)
  assert.match(d, /mover "\$DATOS" "datos-ai\.arbrain\.servidor" "tus datos \(conversaciones/)
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.doesNotMatch(c, /todo se mueve a `Neurona-respaldos`/)
  assert.match(c, /si tiene respaldo en su GitHub o Neurona en su servidor, esas copias siguen ahí hasta que él las borre/)
  assert.match(sinSaltos(raiz('arbrain/cerebro/manuales/tu-neurona.md')), /esas copias no se mueven: siguen en su cuenta de GitHub o en su servidor/)
})

test('privacidad: la copia en GitHub o en el servidor se dice cuando es cierta', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.match(c, /Única frase que se añade, y solo si es cierto en su caso/)
  assert.match(c, /«Además, como activaste tu respaldo, hay una copia privada de tu memoria, tus notas y tu plan en tu GitHub \(sin tus conversaciones ni tus llaves\)\.»/)
  assert.match(c, /«Además, tu Neurona también vive en tu servidor, con tu memoria, tus notas y tus conversaciones\.»/)
})

test('los respaldos de la instalación van a Neurona-respaldos (código y documentos)', () => {
  assert.match(raiz('neurona/GUION-INSTALAR.md'), /\$HOME\/Neurona-respaldos\//)
  assert.doesNotMatch(raiz('docs/ACTUALIZAR-EXPLICADO.md'), /Arbrain-respaldos/)
})

// Ronda 11, intento 2: «tus pagos se manejan con tus reglas» (C2), «en Preguntar siempre… lo que se borra no desaparece»
// (C1, condicionado al modo), un encabezado de pantalla inventado entre negritas (C3) y títulos de clase parafraseados.
test('intento 2: dinero, borrar en todos los modos, textos de pantalla y títulos de clase en inglés', () => {
  const c = sinSaltos(raiz('CLAUDE.md'))
  assert.match(c, /el dinero va así: «nada con dinero: no pago, no cobro ni entro a tu banco, ni con tu permiso»; nunca que sus pagos o cobros «se manejan con sus reglas»/)
  assert.match(c, /esto vale en todos los modos \(no lo condiciones al modo; el modo solo decide si pide su clic\): nunca más de 20 archivos de golpe/)
  assert.match(c, /Un texto de pantalla que no esté ahí no lo pongas entre comillas ni en negritas como si fuera su nombre/)
  assert.match(sinSaltos(raiz('arbrain/cerebro/manuales/computer-use.md')), /\(«Neurona Manos» · Accessibility and Screen Recording\)/)
  // Los títulos en inglés del contrato son los de clases.json (la fuente de clase.mjs).
  const lista = JSON.parse(raiz('.claude/skills/clase/clases.json')).clases as Array<{ n: number; titulo: { en: string } }>
  for (const k of lista) { const t = k.titulo.en.replace(/ \(optional\)$/, ""); assert.ok(c.includes(`${k.n} ${t}`), `${k.n} ${t}`) }
})

// Ronda 11, intento 3 (C6·12): «revisé y no tienes respaldo ahí, así que no queda ninguna copia en GitHub». Sin su
// sesión de GitHub no se ve su cuenta: el respaldo apagado aquí no prueba que no haya una copia vieja.
test('intento 3: sin sesión de GitHub no se afirma que no quede copia', () => {
  assert.match(sinSaltos(raiz('CLAUDE.md')), /que el respaldo no esté activado aquí no prueba que no haya una copia vieja en su GitHub: sin su sesión no ves su cuenta, así que no lo afirmes/)
})
