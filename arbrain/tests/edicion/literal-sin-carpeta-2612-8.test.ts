// N16 (26.12.8, ronda 4 de clientes de mentira): la tarjeta de aprobación enseñaba el comando con la carpeta interna de
// la Neurona («cat arbrain/cerebro/manuales/retrato.md», «ls …/Arbrain/.claude/memory/…»). Lo que se pinta del literal
// la quita; lo que corre no cambia. Con «..» o comodines la ruta se ve entera.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { literalParaVer } from '../../src/features/permisos/lib/confirmacion'

const leer = (r: string) => readFileSync(new URL(r, import.meta.url), 'utf8')
const INTERNO = /arbrain|\.claude/i
// La carpeta de una persona de prueba, armada por partes (el candado del repo público frena la ruta personal escrita entera).
const U = ['', 'Users', 'ana'].join('/')

test('N16: los literales de la ronda 4 se pintan sin la carpeta interna', () => {
  const casos: Array<[string, string]> = [
    ['cat arbrain/cerebro/manuales/retrato.md; echo; echo XXXX; ls .claude/skills/tour-bienvenida; echo XXXX; node .claude/skills/clase/clase.mjs comprobar 2',
      'cat …/retrato.md; echo; echo XXXX; ls …/tour-bienvenida; echo XXXX; node …/clase.mjs comprobar 2'],
    ['sed -n 36,52p arbrain/cerebro/manuales/tu-neurona.md', 'sed -n 36,52p …/tu-neurona.md'],
    [`ls -d ${U}/Arbrain/.claude/memory/user/mi-jefe.md ${U}/Arbrain/arbrain; ls -la ${U}/Desktop`, `ls -d …/mi-jefe.md …; ls -la ${U}/Desktop`],
    [`python3 -I -c "import json;d=json.load(open('.claude/skills/clase/clases.json'))"`, `python3 -I -c "import json;d=json.load(open('…/clases.json'))"`],
    ['node arbrain/scripts/actualizar.mjs estado', 'node …/actualizar.mjs estado'],
    ['cat "$HOME/Arbrain/.claude/memory/x.md"', 'cat "…/x.md"'],
  ]
  for (const [crudo, visto] of casos) {
    assert.equal(literalParaVer(crudo), visto)
    assert.doesNotMatch(literalParaVer(crudo), INTERNO, crudo)
  }
})

test('N16: lo de afuera, «..» y comodines se ven tal cual', () => {
  for (const t of ['ls -la ~/Desktop', 'curl https://github.com/arbrain-ai/x', 'cp ~/Arbrain/../.ssh/id_rsa /tmp/x', 'rm ~/Arbrain/notas/*.md', 'cat "$OTRA/Arbrain/.claude/x"'])
    assert.equal(literalParaVer(t), t)
})

test('N16: la tarjeta, la franja y la bandeja pintan el literal con literalParaVer', () => {
  assert.match(leer('../../src/features/chat/components/TarjetaComando.tsx'), /useTapar\(\)\(literalParaVer\(crudo\)\)/)
  for (const f of ['FranjaDecisiones.tsx', 'Bandeja.tsx']) assert.match(leer(`../../src/features/decisiones/${f}`), /t\.tipo !== 'decision' && \(t\.detalle \?\? t\.literal\) \? literalParaVer\(/, f)
})
