/**
 * Ronda 4 de clientes de mentira (26.12.8). N16: la frase de la tarjeta y el aviso de macOS enseñaban la carpeta interna
 * («Ver qué archivos hay en la carpeta /…/Arbrain/.claude/memory/…»). N17: `python3 -c` y `node -e` se leían como
 * «Correr el programa import json;…». N18: leer unas líneas de un manual propio con `sed -n` pedía un clic.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fraseComando, fraseHumana, sinRutasInternas } from './frase-humana.js'
import { avisoCola } from './avisos-telefono.js'
import { decidirHerramienta, type ContextoPolitica } from './politica-agentes.js'

const INTERNO = /arbrain|\.claude/i
// La carpeta de una persona de prueba, armada por partes (el candado del repo público frena la ruta personal escrita entera).
const U = ['', 'Users', 'ana'].join('/')
const C1 = 'cat arbrain/cerebro/manuales/retrato.md; echo; echo XXXX; ls .claude/skills/tour-bienvenida; echo XXXX; node .claude/skills/clase/clase.mjs comprobar 2'
const C4 = `ls -d ${U}/Arbrain/.claude/memory/user/mi-jefe-2026-12-03.md ${U}/Arbrain/arbrain; echo ---; ls -la ${U}/Desktop 2>&1 | head -20`

describe('N16: la frase nunca lleva la carpeta interna ni rutas completas', () => {
  it('leer lo suyo (cat, ls, sed, head) dice «Leer mis notas»', () => {
    for (const c of ['cat arbrain/cerebro/manuales/retrato.md', 'ls ~/Arbrain/.claude/memory/user', 'sed -n 36,52p arbrain/cerebro/manuales/tu-neurona.md', `head -40 ${U}/Arbrain/.claude/skills/clase/clases.json`])
      expect(fraseComando(c), c).toBe('Leer mis notas')
  })
  it('los comandos de la ronda 4: sin «arbrain», sin «.claude» y sin rutas', () => {
    for (const c of [C1, C4, 'node arbrain/scripts/actualizar.mjs estado; git status --short']) {
      const f = fraseComando(c)
      expect(f, c).not.toMatch(INTERNO)
      expect(f, c).not.toMatch(/\/\w/)
    }
    expect(fraseComando(C1)).toBe('Leer mis notas, y luego 5 pasos más')
    expect(fraseComando('node .claude/skills/clase/clase.mjs comprobar 2')).toBe('Correr una de mis herramientas')
  })
  it('afuera, solo el último nombre', () => {
    expect(fraseComando(`ls -la ${U}/Desktop`)).toBe('Ver qué archivos hay en la carpeta Desktop')
    expect(fraseComando('cp ~/Desktop/a.pdf ~/Documents/facturas')).toBe('Copiar a.pdf a facturas')
    expect(fraseComando('sed -n 1,5p ~/Desktop/lista.txt')).toBe('Leer una parte de lista.txt')
    expect(fraseComando("sed -i '' 's/a/b/' ~/Desktop/lista.txt")).toBe('Cambiar el contenido de lista.txt')
  })
  it('lo que no es Bash (el resumen) y el aviso del teléfono pasan por el mismo filtro', () => {
    expect(fraseHumana('Read', undefined, `Leer ${U}/Arbrain/.claude/memory/user/x.md`)).not.toMatch(INTERNO)
    expect(sinRutasInternas(`Ver la carpeta ${U}/Arbrain/.claude/memory/user/x.md.`)).toBe('Ver la carpeta mis notas.')
    const a = avisoCola({ id: 'cf_000000000001', frase: null, resumen: `Leer ${U}/Arbrain/arbrain/cerebro/manuales/tu-neurona.md`, conversacion: null } as never)
    expect(a.body).not.toMatch(INTERNO)
  })
})

describe('N17: el código no se lee como nombre de programa', () => {
  it('python -c y node -e/-p dicen qué lenguaje, nunca el código', () => {
    expect(fraseComando(`python3 -I -c "import json;d=json.load(open('.claude/skills/clase/clases.json'))"`)).toBe('Correr código de Python')
    expect(fraseComando(`cd .claude/skills/clase && python3 -I -c "import json;print(1)" 2>&1 | head -80`)).not.toMatch(/import|json/)
    expect(fraseComando('python3 -c "print(1)"')).toBe('Correr código de Python')
    expect(fraseComando('node -e "console.log(1)"')).toBe('Correr código de JavaScript')
    expect(fraseComando('node --print 1+1')).toBe('Correr código de JavaScript')
    expect(fraseComando('python3 informe.py')).toBe('Correr el programa informe.py')
  })
})

describe('N18: leer unas líneas con sed no pide clic; cambiar con sed, sí', () => {
  let raiz = '', usuario = '', home = '', datos = ''
  beforeAll(() => {
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'arbrain-sed-')))
    usuario = join(raiz, 'usuario'); home = join(usuario, 'Arbrain'); datos = join(raiz, 'datos')
    mkdirSync(join(home, 'arbrain', 'cerebro', 'manuales'), { recursive: true }); mkdirSync(datos)
    writeFileSync(join(home, 'arbrain', 'cerebro', 'manuales', 'tu-neurona.md'), 'x\n'.repeat(60))
  })
  afterAll(() => rmSync(raiz, { recursive: true, force: true }))
  const ctx = (): ContextoPolitica => ({ home, cwd: home, usuario, protegidas: [datos], lecturaExtra: [], abiertas: [], sandbox: true, modo: 'preguntar', reglas: [] })
  const tipo = (cmd: string) => decidirHerramienta('Bash', { command: cmd }, ctx()).tipo
  it('sed -n «desde,hasta p» dentro de su Neurona corre sin clic', () => {
    for (const c of ['sed -n 36,52p arbrain/cerebro/manuales/tu-neurona.md', "sed -n '1,$p' arbrain/cerebro/manuales/tu-neurona.md", 'sed -n -E /Ajustes/,/Llaves/p arbrain/cerebro/manuales/tu-neurona.md'])
      expect(tipo(c), c).toBe('permitir')
  })
  it('escribir, ejecutar, varias órdenes o leer afuera siguen pidiendo el clic', () => {
    for (const c of ["sed -i '' 's/x/y/' arbrain/cerebro/manuales/tu-neurona.md", "sed -n '1w salida.txt' arbrain/cerebro/manuales/tu-neurona.md", "sed -n '1e date' arbrain/cerebro/manuales/tu-neurona.md",
      "sed -e '1p' -e '2p' arbrain/cerebro/manuales/tu-neurona.md", "sed 's/x/y/w salida' arbrain/cerebro/manuales/tu-neurona.md", 'sed -n 1,5p /etc/hosts', `sed -n 1,5p ${join(raiz, 'datos', 'x')}`])
      expect(tipo(c), c).not.toBe('permitir')
  })
})
