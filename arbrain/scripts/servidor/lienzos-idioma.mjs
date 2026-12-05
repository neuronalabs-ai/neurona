/**
 * 26.12.17 (ronda 11): las páginas de inicio del lienzo en el idioma de la casa también cuando la casa ya existía.
 *
 * Una casa en inglés que se instaló antes de la 26.12.17 tiene «Mi plan · mes, semana y día» y «Calendario de 12 semanas»
 * con su nombre en español: la siembra solo nombraba en inglés a las casas nuevas. Al arrancar, una vez por página:
 *   - se le pone su nombre en inglés (sin tocar lo que tiene dentro);
 *   - si su contenido sigue siendo el de la siembra (nadie escribió nada propio), se redibuja con el contenido en inglés.
 *     Si ya tiene algo suyo (su plan, lo que dibujó a mano), su contenido no se toca: «bajar a tierra» lo redibuja en
 *     el idioma del nombre la próxima vez.
 * Funciones puras: el servidor (`servidor.mjs › sembrarLienzos`) hace las llamadas a la web local.
 */

const normal = (s) => String(s).replace(/\s+/g, ' ').trim()

/** Todos los textos que puede pintar un spec (títulos, leyendas, elementos y etiquetas). */
export function textosDeSpec(spec) {
  const out = new Set()
  const ir = (v) => {
    if (typeof v === 'string') { const n = normal(v); if (n) out.add(n) }
    else if (Array.isArray(v)) v.forEach(ir)
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (!['id', 'role', 'from', 'to', 'kind'].includes(k)) ir(x)
  }
  ir(spec)
  return out
}

/** Los textos que se ven en una página: cada `text` o `label` de sus elementos (también dentro de los textos ligados). */
export function textosDeElementos(elementos) {
  const out = []
  const ir = (v) => {
    if (Array.isArray(v)) return v.forEach(ir)
    if (!v || typeof v !== 'object') return
    for (const [k, x] of Object.entries(v)) {
      if ((k === 'text' || k === 'label') && typeof x === 'string') { const n = normal(x); if (n) out.push(n) }
      else if (k !== 'lines') ir(x)
    }
  }
  ir(elementos)
  return out
}

/**
 * ¿La página solo tiene lo que puso la siembra? (`lienzo`: el archivo de la siembra, { regionId, spec, textosAnteriores }.)
 *   - cada elemento es de su región (lo que la persona dibuja o pega a mano no tiene ese origen) y nadie lo editó;
 *   - cada texto sale del spec de la siembra o de una siembra anterior (`textosAnteriores`: la 26.12.16 decía «Levy…»);
 *     la leyenda la escribe el dibujante en el idioma de la app y no cuenta, ni los números sueltos.
 * Si el plan ya se dibujó encima (misma región, otros textos), no sigue sembrada: su contenido no se toca.
 */
export function sigueSembrada(elementos, lienzo) {
  const { regionId, spec, textosAnteriores = [] } = lienzo
  const propios = elementos.filter((e) => !String(e?.origin?.nodeId ?? '').startsWith('leyenda'))
  if (!elementos.every((e) => e?.origin?.regionId === regionId && (e.version ?? 1) === 1)) return false
  const permitidos = [...textosDeSpec(spec), ...textosAnteriores.map(normal)]
  return textosDeElementos(propios).every((t) => /^[\d\s.·…-]*$/.test(t) || permitidos.some((p) => p.includes(t)))
}

/**
 * Qué páginas renombrar en una casa en inglés. `lienzos`: las specs de inicio ({ regionId, nombre, en: { nombre, spec } }).
 * Solo si existe la página con el nombre español, no existe ya una con el inglés y esa página no se tradujo antes.
 * @param {{ paginas: Array<{ id: string, nombre?: string, name?: string }>, lienzos: any[], traducidos?: string[] }} p
 */
export function porTraducir({ paginas, lienzos, traducidos = [] }) {
  const nombreDe = (x) => x.nombre ?? x.name
  const out = []
  for (const l of lienzos) {
    if (!l?.en?.nombre || traducidos.includes(l.regionId)) continue
    const es = paginas.find((x) => nombreDe(x) === l.nombre)
    if (!es || paginas.some((x) => nombreDe(x) === l.en.nombre)) continue
    out.push({ regionId: l.regionId, paginaId: es.id, de: l.nombre, a: l.en.nombre })
  }
  return out
}
