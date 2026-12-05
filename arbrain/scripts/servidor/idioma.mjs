/**
 * El idioma de la persona para lo que el servidor le enseña mientras enciende (26.12.17): la pantalla de carga de la
 * app de escritorio y la línea «INSTALAR_SIGUE bajando (…)» del instalador repiten el último aviso del servidor, y en
 * una casa en inglés salía en español («Bajando Neurona v26.12.16 ya compilada…»).
 *
 * Misma precedencia que el daemon (server/src/idioma.ts), la app de escritorio (`servidor::idioma`) y
 * `actualizar.mjs › idiomaInstalacion`: `ARBRAIN_IDIOMA` > `<config>/idioma.json` (Ajustes; el instalador lo escribe
 * con `--idioma=en` antes de arrancar) > marcador `arbrain/IDIOMA` (o `IDIOMA`) de la copia > español. Sin dependencias.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const normalizar = (v) => (typeof v === 'string' && /^(en|en-.*|english|ingl[eé]s)$/i.test(v.trim()) ? 'en' : 'es')

/** 'es' o 'en'. Lee los archivos en cada llamada (son chicos): si la persona cambia el idioma en Ajustes, se nota. */
export function idiomaPersona({ env = process.env, config, repo } = {}) {
  if (env.ARBRAIN_IDIOMA?.trim()) return normalizar(env.ARBRAIN_IDIOMA)
  if (config) {
    try { return normalizar(JSON.parse(readFileSync(join(config, 'idioma.json'), 'utf8').replace(/^﻿/, ''))?.idioma) } catch { /* sin Ajustes */ }
  }
  for (const marcador of repo ? [join(repo, 'arbrain', 'IDIOMA'), join(repo, 'IDIOMA')] : []) {
    try {
      const l = readFileSync(marcador, 'utf8').replace(/^﻿/, '').split(/\r?\n/).map((x) => x.trim()).find((x) => x && !x.startsWith('#'))
      if (l) return normalizar(l)
    } catch { /* sin marcador */ }
  }
  return 'es'
}

/** El texto en el idioma pedido. Pura. */
export const en2 = (idioma, es, en) => (idioma === 'en' ? en : es)
