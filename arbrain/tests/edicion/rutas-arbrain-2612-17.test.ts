// 26.12.17 (ronda 11, familia D): la tarjeta del chat tapaba `~/Arbrain`, pero otras superficies no (la ventana de
// permiso fuera del chat, «Cómo lo hice», la regla de «Permitir siempre», «Lo que hizo Nuri»), la capa no reconocía
// `~/.arbrain`, `~/Arbrain-respaldos` ni `ai.arbrain.servidor`, y varios textos y salidas que Nuri cita traían la ruta.
// Aquí: la capa los tapa, cada superficie la usa, y lo que Nuri lee o corre ya no le da la ruta para repetir.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { literalParaVer } from '../../src/features/permisos/lib/confirmacion'
import { tapar } from '../../../neurona/diagnostico.mjs'
import { comprobarNeuronaInstalada } from '../../../.claude/skills/clase/clase.mjs'

const raiz = (r: string) => readFileSync(new URL(`../../../${r}`, import.meta.url), 'utf8')
const U = ['', 'Users', 'ana'].join('/')

test('la capa tapa también ~/.arbrain, Arbrain-respaldos y la carpeta de datos', () => {
  const casos: Array<[string, string]> = [
    ['. ~/.arbrain/entorno.sh 2>/dev/null; cd arbrain && node scripts/servidor.mjs estado', '. …/entorno.sh 2>/dev/null; cd … && node scripts/servidor.mjs estado'],
    [`ls -d "$HOME/Arbrain"`, 'ls -d "…"'],
    [`ls ${U}/Arbrain-respaldos/2026-12-01-traido`, 'ls …/2026-12-01-traido'],
    [`du -sh ${U}/.local/share/ai.arbrain.servidor/daemon`, 'du -sh …/daemon'],
    [`lee fuera de tu cerebro (${U}/Arbrain-respaldos)`, 'lee fuera de tu cerebro (…)'],
  ]
  for (const [entra, sale] of casos) assert.equal(literalParaVer(entra), sale, entra)
  // Lo que no es carpeta interna se ve igual.
  assert.equal(literalParaVer(`ls ${U}/Desktop/arbrain-notas.txt`), `ls ${U}/Desktop/arbrain-notas.txt`)
})

test('cada superficie que pinta un comando, una regla o un resumen pasa por la capa', () => {
  const usa: Array<[string, RegExp]> = [
    ['arbrain/src/features/permisos/components/ConfirmacionesHumanas.tsx', /literalParaVer\(literalVisible\(c\.literal\)\.texto\)[\s\S]*literalParaVer\(tr\(c\.resumen\)\)[\s\S]*literalParaVer\(tr\(c\.detalle\)\)/],
    ['arbrain/src/features/chat/components/TarjetaComando.tsx', /patron: literalParaVer\(c\.patron\)[\s\S]*<code>\{literalParaVer\(c\.patron\)\}<\/code>/],
    ['arbrain/src/features/permisos/components/ReglasSiempre.tsx', /\{literalParaVer\(r\.patron\)\}/],
    ['arbrain/src/features/chat/lib/rastro.ts', /corto\(literalParaVer\(nucleo/],
    ['arbrain/src/features/chat/components/ToolCallCard.tsx', /literalParaVer\(tapar\(inputCrudo\)\)[\s\S]*literalParaVer\(tapar\(outputCrudo\.content\)\)/],
    ['arbrain/src/features/seguridad/components/Seguridad.tsx', /\{literalParaVer\(a\.que\)\}/],
  ]
  for (const [f, re] of usa) assert.match(raiz(f), re, f)
})

test('lo que Nuri corre y cita ya no trae la marca ni la ruta interna', () => {
  const diag = tapar(`[arbrain] Datos: ${U}/Library/Application Support/ai.arbrain.servidor · ai.arbrain.servidor.plist`, U)
  assert.doesNotMatch(diag, /arbrain/i)
  const clase = comprobarNeuronaInstalada(new URL('../../../', import.meta.url).pathname)
  assert.doesNotMatch(clase.detalle, /arbrain|rama/i)
  const serv = raiz('arbrain/scripts/servidor.mjs')
  assert.doesNotMatch(serv, /console\.log\(`\[arbrain\] Datos: \$\{DATOS\}`\)/)
  assert.doesNotMatch(raiz('neurona/voz/motor.mjs'), /Falta el módulo de voz en esta Mac \(\$\{dir\}\)/)
})

test('los textos que Nuri lee no le dan rutas con Arbrain para repetir', () => {
  assert.doesNotMatch(raiz('docs/ACTUALIZAR-EXPLICADO.md'), /Arbrain-respaldos|~\/\.arbrain\/actualizacion\.json|Dentro de `~\/Arbrain`/)
  assert.doesNotMatch(raiz('.claude/skills/artificial-brain/references/medula.md'), /ai\.arbrain\.app/)
  const cir = raiz('arbrain/cerebro/manuales/cirujano-del-cerebro.md')
  // A la persona (privacidad y paso 1); las reglas para el cirujano sí nombran su rama.
  assert.doesNotMatch(cir, /`cd ~\/Arbrain`|abierta en `~\/Arbrain`|viven en tu rama `mi-arbrain`/)
  const tel = raiz('TELEFONO.md')
  assert.doesNotMatch(tel.split('---')[0], /~\/Arbrain/, 'la parte «Para la persona» de TELEFONO.md')
  assert.match(tel, /Si eres Nuri dentro de la app Neurona/)
  assert.doesNotMatch(raiz('.claude/skills/actualizar-arbrain/SKILL.md'), /\(~\/Arbrain salvo que diga otra\)/)
  // La prosa de INSTALAR-NUBE (lo que Nuri le dice a la persona) habla de Neurona; las rutas y comandos siguen igual.
  const nube = raiz('INSTALAR-NUBE.md').replace(/```[\s\S]*?```|`[^`\n]*`/g, '')
  assert.doesNotMatch(nube, /(?<![~/\-.\w])Arbrain(?![/\w-])/)
})
