// Capa Neurona (2-dic): lo que la app guarda a nombre del asistente (bienvenida, tour, primer día) lo lee después el
// modelo. Se guarda con los nombres de esta Neurona, no con los del autor (lib/neurona-guardar.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { marcaParaGuardar, paraGuardar } from '../../src/lib/neurona-guardar'
import { conFabrica } from '../../src/lib/neurona-fabrica'
import { mensajeBienvenida } from '../../src/features/primer-arranque/textos/bienvenida'
import { GUION_INCORPORADO } from '../../src/features/primer-arranque/textos/tour-guion'
import { GUION_INCORPORADO_EN } from '../../src/features/primer-arranque/textos/tour-guion-en'
import { fijarIdiomaPrueba } from '../../src/shared/i18n/tr'

const FABRICA = conFabrica({ nombre: null, logo: null })

test('de fábrica: «Levy» se guarda como Nuri y «Arbrain» como Neurona', async () => {
  assert.equal(await paraGuardar('Soy Levy. Abre Arbrain.', FABRICA), 'Soy Nuri. Abre Neurona.')
  // Las rutas internas no cambian.
  assert.equal(await paraGuardar('Tu carpeta es ~/Arbrain', FABRICA), 'Tu carpeta es ~/Arbrain')
})

test('con el nombre que puso el dueño en mi-marca', async () => {
  const raiz = mkdtempSync(join(tmpdir(), 'neurona-guardar-'))
  mkdirSync(join(raiz, 'mi-marca'))
  writeFileSync(join(raiz, 'mi-marca', 'marca.json'), JSON.stringify({ asistente: 'Luna' }))
  const antes = { ...process.env }
  process.env.ARBRAIN_EDICION = 'cliente'
  process.env.ARBRAIN_HOME = raiz
  try {
    const marca = await marcaParaGuardar()
    assert.equal(marca.asistente, 'Luna')
    assert.equal(marca.nombre, 'Neurona')
    assert.equal(await paraGuardar('Hola. Soy Levy.'), 'Hola. Soy Luna.')
    assert.match(mensajeBienvenida('Ana', { asistente: marca.asistente }), /^Hola, Ana\. Soy Luna\./)
  } finally {
    process.env = antes
  }
})

test('la bienvenida dice Nuri en español y en inglés, nunca Levy', () => {
  assert.match(mensajeBienvenida('Fulano'), /^Hola, Fulano\. Soy Nuri\./)
  fijarIdiomaPrueba('en')
  try {
    assert.match(mensajeBienvenida('Fulano'), /^Hi, Fulano\. I'm Nuri\./)
    assert.match(mensajeBienvenida(null), /^Hi\. I'm Nuri\./)
  } finally {
    fijarIdiomaPrueba(null)
  }
})

test('el tour incorporado se presenta como Nuri en los dos idiomas', () => {
  assert.match(GUION_INCORPORADO, /Soy Nuri, tu socio estratégico/)
  assert.match(GUION_INCORPORADO_EN, /I'm Nuri, your strategic partner/)
  for (const g of [GUION_INCORPORADO, GUION_INCORPORADO_EN]) assert.doesNotMatch(g, /\bLevy\b|\bArbrain\b/)
})
