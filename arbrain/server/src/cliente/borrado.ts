/**
 * Qué borra un comando (26.12.23). Pura: no toca el disco ni decide; `politica-agentes.ts` decide con esto.
 *
 * Falla vista en Windows el 27 dic 2026: en Autónomo, Nuri mandó a la Papelera una carpeta de Documentos con
 * `powershell.exe -Command "[…FileSystem]::DeleteDirectory(…)"` lanzado desde Bash, sin clic, aunque el texto que la
 * persona aceptó dice que no borra fuera de sus carpetas. El tope de borrado solo conocía `rm`, `trash` y parecidos
 * escritos directo en Bash. En Mac pasaba lo mismo con Finder (`osascript`), Python, Node, `bash -c`, `find -exec` y
 * `xargs`.
 *
 * Aquí un comando se parte como lo haría su shell (Bash, PowerShell o cmd), se entra a los que se llaman entre sí y se
 * devuelve qué rutas borra. Lo que borra pero no deja saber QUÉ (una variable, una lista que llega por tubería, un
 * comodín recursivo) sale como `rutas: null`: quien decide lo trata como lo más peligroso. No ve lo que hace un
 * programa guardado en un archivo (`python limpiar.py`): eso se dice en la ficha de la versión, no se disimula.
 */
import { desplegarBucles } from './shell.js'

export type Lengua = 'bash' | 'powershell' | 'cmd'
export interface Borrado {
  /** Rutas tal como se escribieron; null = no se puede saber cuáles. */
  rutas: string[] | null
  /** Borra carpetas con todo lo que traen. */
  recursivo: boolean
  /** Recursivo y sin preguntar en Windows (`-Recurse -Force`, `/s /q`): el `rm -rf` de allá. */
  forzado?: boolean
  /** `rsync --delete`: la carpeta de origen. De `rutas` solo se borra lo que ella no tiene. */
  espejo?: string
  /** Va a la Papelera: se puede recuperar. */
  papelera?: boolean
  /** Con qué lo hace («Remove-Item», «Finder», «python3»). */
  con: string
  /** Carpeta a la que se movió antes, dentro del mismo comando (`cd x && rm y`). */
  desde: string[]
}

interface Palabra { t: string; duda: boolean }
interface Comando { w: Palabra[]; tubo: boolean; entrada?: string }

const HONDO = 6
/**
 * Va delante de un comando anidado cuyo texto cambia otra shell antes de correrlo (`bash -c "f=a; rm $f"`: ese `$f` es el
 * de afuera). Como las variables solo se leen al principio, con esto no se lee ninguna.
 */
const AJENO = ';'

// ---------- Partir un comando ----------

/** Bash: comillas, `$(…)`, tuberías, here-docs. Tolerante: nunca falla; lo que no se resuelve queda con `duda`. */
function partirBash(texto: string, sub: string[]): Comando[] {
  const s = desplegarBucles(texto) ?? texto
  const out: Comando[] = []
  let w: Palabra[] = [], tubo = false, entrada: string | undefined
  let t = '', duda = false, hay = false, redir = false
  const docs: Array<{ fin: string; tabs: boolean; vivo: boolean; de: { entrada?: string } }> = []
  let ficha: { entrada?: string } = {}
  const palabra = () => { if (hay && !redir) w.push({ t, duda }); if (hay) redir = false; t = ''; duda = false; hay = false }
  const cerrar = (siguienteTubo = false) => {
    palabra(); redir = false
    if (w.length) { const c: Comando = { w, tubo, ...(entrada !== undefined ? { entrada } : {}) }; Object.defineProperty(ficha, 'entrada', { set: (v: string) => { c.entrada = v }, configurable: true }); out.push(c) }
    w = []; tubo = siguienteTubo; entrada = undefined; ficha = {}
  }
  /** Desde `i` (tras el paréntesis), hasta su cierre. */
  const hastaCierre = (i: number): number => {
    let n = 1, q = ''
    for (; i < s.length; i++) {
      const c = s[i]
      if (q) { if (c === '\\' && q === '"') i++; else if (c === q) q = ''; continue }
      if (c === '\\') { i++; continue }
      if (c === '"' || c === "'") q = c
      else if (c === '(') n++
      else if (c === ')' && --n === 0) return i
    }
    return s.length
  }
  const dolar = (i: number): number => {
    if (s[i + 1] === '(') { const f = hastaCierre(i + 2); sub.push(s.slice(i + 2, f)); t += '$()'; duda = true; return f + 1 }
    duda = true; t += '$'; return i + 1
  }
  for (let i = 0; i < s.length;) {
    const c = s[i]
    if (c === '\n') {
      cerrar(); i++
      for (const d of docs.splice(0)) {
        const cuerpo: string[] = []
        while (i < s.length) {
          const f = s.indexOf('\n', i), linea = s.slice(i, f < 0 ? s.length : f)
          i = f < 0 ? s.length : f + 1
          if ((d.tabs ? linea.replace(/^\t+/, '') : linea).trimEnd() === d.fin) break
          cuerpo.push(linea)
        }
        d.de.entrada = (d.vivo && cuerpo.some(x => x.includes('$')) ? AJENO : '') + cuerpo.join('\n')
        if (d.vivo) for (const m of cuerpo.join('\n').matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) sub.push(m[1] ?? m[2])
      }
      continue
    }
    if (c === ' ' || c === '\t' || c === '\r') { palabra(); i++; continue }
    if (c === ';' || c === '(' || c === ')') { cerrar(); i++; continue }
    if (c === '|') { const o = s[i + 1] === '|'; cerrar(!o); i += o || s[i + 1] === '&' ? 2 : 1; continue }
    if (c === '&' && s[i + 1] !== '>') { cerrar(); i += s[i + 1] === '&' ? 2 : 1; continue }
    if (c === '#' && !hay) { while (i < s.length && s[i] !== '\n') i++; continue }
    if (c === '<' && s[i + 1] === '<' && s[i + 2] !== '<') {
      const m = /^<<(-?)\s*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([^\s;|&<>()]+))/.exec(s.slice(i))
      if (m) { palabra(); docs.push({ fin: m[2] ?? m[3] ?? m[4], tabs: m[1] === '-', vivo: m[4] !== undefined, de: ficha }); i += m[0].length; continue }
    }
    if (c === '<' && s.startsWith('<<<', i)) { palabra(); i += 3; const m = /^\s*(?:'([^']*)'|"([^"]*)"|(\S+))/.exec(s.slice(i)); if (m) { entrada = m[1] ?? m[2] ?? m[3]; i += m[0].length } continue }
    if ((c === '<' || c === '>') && s[i + 1] === '(') { const f = hastaCierre(i + 2); sub.push(s.slice(i + 2, f)); t += '<()'; hay = duda = true; i = f + 1; continue }
    if (c === '<' || c === '>' || (c === '&' && s[i + 1] === '>')) {
      if (/^\d+$/.test(t)) { t = ''; hay = false }
      palabra(); while (/[<>&]/.test(s[i] ?? '')) i++
      redir = true; continue
    }
    hay = true
    if (c === '\\') { if (s[i + 1] !== '\n') t += s[i + 1] ?? ''; i += 2; continue }
    if (c === "'") { const f = s.indexOf("'", i + 1), g = f < 0 ? s.length : f; t += s.slice(i + 1, g); i = g + 1; continue }
    if (c === '"') {
      for (i++; i < s.length && s[i] !== '"';) {
        if (s[i] === '\\' && /["\\$`\n]/.test(s[i + 1] ?? '')) { t += s[i + 1]; i += 2; continue }
        if (s[i] === '$') { i = dolar(i); continue }
        if (s[i] === '`') { const f = s.indexOf('`', i + 1), g = f < 0 ? s.length : f; sub.push(s.slice(i + 1, g)); duda = true; i = g + 1; continue }
        t += s[i++]
      }
      i++; continue
    }
    if (c === '`') { const f = s.indexOf('`', i + 1), g = f < 0 ? s.length : f; sub.push(s.slice(i + 1, g)); duda = true; i = g + 1; continue }
    if (c === '$') { i = dolar(i); continue }
    if ((c === '{' || c === '}') && t !== '' || (c === '{' && /^\{[^\s}]*[,.][^\s}]*\}/.test(s.slice(i)))) duda = true
    t += c; i++
  }
  cerrar()
  return out
}

/** PowerShell: `'…'`, `"…"`, acento grave; los paréntesis y las llaves separan (lo de adentro también corre). */
function partirPowerShell(s: string): Comando[] {
  const out: Comando[] = []
  let w: Palabra[] = [], tubo = false, t = '', duda = false, hay = false
  const palabra = () => { if (hay) w.push({ t, duda }); t = ''; duda = false; hay = false }
  const cerrar = (n = false) => { palabra(); if (w.length) out.push({ w, tubo }); w = []; tubo = n }
  for (let i = 0; i < s.length;) {
    const c = s[i]
    if (c === '\n' || c === ';' || c === '(' || c === ')' || c === '{' || c === '}') { cerrar(); i++; continue }
    if (c === '|') { const o = s[i + 1] === '|'; cerrar(!o); i += o ? 2 : 1; continue }
    if (c === '&') { cerrar(); i += s[i + 1] === '&' ? 2 : 1; continue }
    if (/\s/.test(c)) { palabra(); i++; continue }
    if (c === ',') { palabra(); i++; continue }
    if (c === '#' && !hay) { while (i < s.length && s[i] !== '\n') i++; continue }
    hay = true
    if (c === '`') { if (s[i + 1] !== '\n') t += s[i + 1] ?? ''; else hay = t !== ''; i += 2; continue }
    if (c === "'") { for (i++; i < s.length; i++) { if (s[i] !== "'") t += s[i]; else if (s[i + 1] === "'") { t += "'"; i++ } else break } i++; continue }
    if (c === '"') { for (i++; i < s.length && s[i] !== '"'; i++) { if (s[i] === '`') { t += s[++i] ?? ''; continue } if (s[i] === '$') duda = true; t += s[i] } i++; continue }
    if (c === '$' || c === '@') duda = true
    t += c; i++
  }
  cerrar()
  return out
}

/** cmd.exe: solo comillas dobles; `%VAR%` no se resuelve (ni un `$x` que dejó Bash). */
function partirCmd(s: string): Comando[] {
  const out: Comando[] = []
  let w: Palabra[] = [], tubo = false, t = '', hay = false, q = false
  const palabra = () => { if (hay) w.push({ t, duda: /[%!$]/.test(t) || t.startsWith('@') && w.length > 0 }); t = ''; hay = false }
  const cerrar = (n = false) => { palabra(); if (w.length) out.push({ w, tubo }); w = []; tubo = n }
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"') { q = !q; hay = true; continue }
    if (q) { t += c; continue }
    if (c === '^') { t += s[++i] ?? ''; hay = true; continue }
    if (c === '&' || c === '\n' || c === '(' || c === ')') { cerrar(); continue }
    if (c === '|') { const o = s[i + 1] === '|'; cerrar(!o); if (o) i++; continue }
    if (/[\s,;=]/.test(c)) { palabra(); continue }
    // `rd/s/q x`: la opción va pegada al nombre.
    if (c === '/' && w.length === 0 && /^(del|erase|rd|rmdir)$/i.test(t)) palabra()
    t += c; hay = true
  }
  cerrar()
  return out
}

// ---------- Variables que se pueden leer ----------
//
// `f=viejo.md; rm "$f"` deja ver qué borra. Solo se lee la que se escribe una vez, al principio, con un texto fijo, y que
// nada más en el comando puede cambiar. Ante cualquier otra cosa no se lee, y lo que no se ve se niega.

const veces = (s: string, r: RegExp) => (s.match(r) ?? []).length

function variablesBash(guion: string): Map<string, string> {
  const out = new Map<string, string>()
  const inicio = /^(?:\s*[A-Za-z_]\w*=(?:'[^'\n]*'|"[^"$`\\\n]*"|[\w.,/~:@%+-]*)[ \t]*(?:;|\n|&&))+/.exec(guion)?.[0]
  if (!inicio || /\b(?:eval|source|IFS)\b|(?:^|[\s;&|])\.\s/.test(guion)) return out
  for (const [, v, crudo] of inicio.matchAll(/([A-Za-z_]\w*)=('[^']*'|"[^"]*"|[^\s;&]*)/g)) {
    // Suelta (sin `$`) solo puede salir en su asignación: así se descartan `read f`, `for f in`, `unset f`, `f+=`…
    if (veces(guion, new RegExp(`(?<![\\w$-]|\\$\\{)${v}(?!\\w)`, 'g')) !== 1) continue
    const valor = crudo.replace(/^(['"])(.*)\1$/, '$2')
    const entera = veces(guion, new RegExp(`(?<=\\s)"\\$(?:${v}|\\{${v}\\})"(?=[\\s;|&)]|$)`, 'g')) === veces(guion, new RegExp(`\\$\\{?${v}(?!\\w)`, 'g'))
    // Sin comillas al usarla, un espacio o un comodín la parte en varias rutas. `"~/x"` no se expande.
    if (valor && (entera || !/[\s*?[{]/.test(valor)) && !(valor.startsWith('~') && crudo !== valor)) out.set(v, valor)
  }
  return out
}

/** Lo que puede cambiar una variable (o lo que significa `Join-Path`) sin que se vea un `$x =`: con esto no se lee ninguna. */
const CAMBIA_PS = /\b(?:iex|Invoke-Expression|function|filter|param|foreach(?!-Object)|sv|nv|gv|clv|sal|nal|tee|Tee-Object|\w+-Variable|\w+-Alias|PSVariable)\b|(?<![\w\\/.-])set(?=[\s'"])|\bvariable:|\[ref\]|-(?:\w*Variable|(?:out|error|warning|information|pipeline)v\w*|ov|ev|pv|wv|iv)\b|(?:^|[\s;{(&|])\.\s|@['"]|<#|--%/i
/** Marcas internas: la carpeta personal y la carpeta actual. Solo valen al principio de la ruta. */
const CASA = '\u0001', ACA = '\u0002'
/** Lo que puede seguir a una ruta completa. */
const FIN = /^(?:[\s;,)|&}]|$)/

/**
 * El mismo guion de PowerShell con las rutas que se pueden saber ya escritas: `$p = Join-Path $env:USERPROFILE 'X';
 * Remove-Item $p` pasa a `…; Remove-Item '~/X'`. Lee textos fijos, `"$dir\X"`, `$dir\X`, `Join-Path`,
 * `[IO.Path]::Combine` y la suma de textos. Lo que no conoce lo deja como está, y lo que no se ve se niega. `tras`: dónde
 * terminan las líneas de arriba que solo ponen esas rutas.
 */
function escribirRutas(s: string): { texto: string; tras: number } {
  if (s.startsWith(AJENO) || CAMBIA_PS.test(s)) return { texto: s, tras: 0 }
  const vars = new Map<string, string>()
  const casa = !/\$\{?(?:HOME|env:USERPROFILE)\}?\s*=(?!=)|(?<!\$\{?env:|%)USERPROFILE/i.test(s)
  const aca = !/\$\{?PWD\}?\s*=(?!=)|\b(?:set-location|sl|cd|chdir|push-location|pushd|pop-location|popd)\b/i.test(s)
  type Visto = [valor: string, fin: number] | null
  const salta = (i: number) => { while (/[ \t]/.test(s[i] ?? '')) i++; return i }
  const nombrada = (i: number): Visto => {
    const m = /^\$(?:\{([\w:]+)\}|(env:\w+|\w+))/.exec(s.slice(i, i + 80)), n = (m?.[1] ?? m?.[2] ?? '').toLowerCase()
    const v = n === 'home' || n === 'env:userprofile' ? casa ? CASA : undefined : n === 'pwd' ? aca ? ACA : undefined : vars.get(n)
    return m && v !== undefined ? [v, i + m[0].length] : null
  }
  const texto = (i: number): Visto => {
    let v = '', k = i + 1
    if (s[i] === "'") { for (; k < s.length; k++) { if (s[k] !== "'") v += s[k]; else if (s[k + 1] === "'") { v += "'"; k++ } else return [v, k + 1] } return null }
    while (k < s.length && s[k] !== '"') {
      if (s[k] === '`') return null
      if (s[k] !== '$') { v += s[k++]; continue }
      const x = s[k + 1] === '(' ? suma(k + 2) : nombrada(k), fin = x && s[k + 1] === '(' ? s[x[1]] === ')' ? x[1] + 1 : 0 : x?.[1]
      if (!x || !fin || /[:?]/.test(s[fin] ?? '')) return null
      v += x[0]; k = fin
    }
    return s[k] === '"' && s[k + 1] !== '"' ? [v, k + 1] : null
  }
  /** `$dir\sub` sin comillas: PowerShell lo junta cuando es el argumento de un comando. */
  const conCola = (x: Visto): Visto => { const c = x && /^[\\/][^\s;|&(){}'",$`@]*/.exec(s.slice(x[1])); return x && c ? [x[0] + c[0], x[1] + c[0].length] : x }
  const unir = (a: string, b: string) => `${a.replace(/[\\/]+$/, '')}/${b.replace(/^[\\/]+/, '')}`
  const joinPath = (i: number): Visto => {
    const m = /^Join-Path(?=\s)/i.exec(s.slice(i, i + 10)); if (!m) return null
    const dada: Record<string, string> = {}, resto: string[] = []
    let k = salta(i + m[0].length), nombre = ''
    while (k < s.length && !/[;\n\r)|&}]/.test(s[k])) {
      const p = /^-(path|childpath)(?=\s)/i.exec(s.slice(k, k + 12))
      if (p) { if (nombre) return null; nombre = p[1].toLowerCase(); k = salta(k + p[0].length); continue }
      const suelta = /^[\w.~*][^\s;|&(){}'",$`@+]*/.exec(s.slice(k))
      const x: Visto = suelta ? [suelta[0], k + suelta[0].length] : s[k] === '$' ? conCola(nombrada(k)) : termino(k)
      if (!x || !/[\s;)|&}]|^$/.test(s[x[1]] ?? '')) return null
      if (nombre) dada[nombre] = x[0]; else resto.push(x[0])
      nombre = ''; k = salta(x[1])
    }
    const base = dada.path ?? resto.shift(), hija = dada.childpath ?? resto.shift()
    return nombre || base === undefined || hija === undefined ? null : [[hija, ...resto].reduce(unir, base), k]
  }
  const combine = (i: number): Visto => {
    const m = /^\[(?:System\.)?IO\.Path\]\s*::\s*Combine\s*\(/i.exec(s.slice(i, i + 60)); if (!m) return null
    let v = '', k = i + m[0].length
    for (;;) {
      const x = suma(k); if (!x) return null
      v = !v || /^(?:[\\/\u0001\u0002]|[A-Za-z]:)/.test(x[0]) ? x[0] : `${v.replace(/[\\/]+$/, '')}/${x[0]}`
      k = salta(x[1])
      if (s[k] === ')') return [v, k + 1]
      if (s[k++] !== ',') return null
    }
  }
  const termino = (i: number): Visto => {
    if (s[i] === "'" || s[i] === '"') return texto(i)
    if (s[i] === '$') return nombrada(i)
    if (s[i] === '[') return combine(i)
    if (s[i] !== '(') return null
    const x = suma(i + 1); return x && s[salta(x[1])] === ')' ? [x[0], salta(x[1]) + 1] : null
  }
  /** Un valor completo: `Join-Path …`, o uno o más textos sumados. No vale si después se le pide algo (`.Name`, `[0]`). */
  const suma = (i: number): Visto => {
    i = salta(i)
    const j = joinPath(i); if (j) return j
    let x = termino(i)
    while (x) {
      if (/[.[:\\/\w]/.test(s[x[1]] ?? '')) return null
      const k = salta(x[1]); if (s[k] !== '+') return x
      const y = termino(salta(k + 1)); x = y && [x[0] + y[0], y[1]]
    }
    return null
  }
  const escrita = (v: string): string | null => {
    const r = v.replace(/^\u0001(?=[\\/]|$)/, '~').replace(/^\u0002(?=[\\/]|$)/, '.')
    return /[\u0001\u0002\n\r"]/.test(r) ? null : `'${r.replace(/'/g, "''")}'`
  }

  // 1. Las variables: solo las que se escriben una vez, arriba de todo, con algo que se conoce.
  let i = 0
  for (;;) {
    while (/\s|;/.test(s[i] ?? '')) i++
    const carga = /^Add-Type\s[\w\s.,'"-]*?(?=[;\n]|$)/i.exec(s.slice(i)); if (carga) { i += carga[0].length; continue }
    const m = /^\$(\w+)\s*=(?!=)/.exec(s.slice(i)); if (!m) break
    const v = m[1], x = suma(i + m[0].length); if (!x || !/^[ \t]*(?:[;\n\r]|$)/.test(s.slice(x[1]))) break
    i = x[1]
    if (/^(?:_|psitem|input|args|matches|switch|this|home|pwd)$/i.test(v) || new RegExp(`:${v}\\b`, 'i').test(s)) continue
    // Suelta en otra asignación (`$f, $g = …`, `$f += …`) ya no se sabe qué vale.
    if (veces(s, new RegExp(`\\$\\{?${v}(?!\\w)\\}?\\s*(?:[-+*/%?]{0,2}=(?!=)|\\+\\+|--|(?:,\\s*(?!\\s)[^;\\n,=]*)+=(?!=))`, 'gi')) === 1) vars.set(v.toLowerCase(), x[0])
  }

  // 2. Lo demás, con esas rutas ya escritas.
  const tras = i
  let out = s.slice(0, i)
  while (i < s.length) {
    const c = s[i], antes = out[out.length - 1] ?? ' '
    if (c === '`') { out += s.slice(i, i + 2); i += 2; continue }
    if (c === '#' && /[\s;]/.test(antes)) { const f = s.indexOf('\n', i), g = f < 0 ? s.length : f; out += s.slice(i, g); i = g; continue }
    if (c === "'") { const x = texto(i), g = x ? x[1] : s.length; out += s.slice(i, g); i = g; continue }
    if (c === '"') {
      let g = i + 1; while (g < s.length && s[g] !== '"') g += s[g] === '`' ? 2 : 1
      const x = s.slice(i, g).includes('$') ? texto(i) : null, r = x && escrita(x[0])
      if (x && r && !/['"]/.test(antes) && FIN.test(s[x[1]] ?? '')) { out += r; i = x[1] } else { out += s.slice(i, g + 1); i = g + 1 }
      continue
    }
    // `(Join-Path …)` y `($a + 'x')` enteros; en `Delete($a + 'x', …)` el paréntesis es de la llamada y se queda.
    const x = c === '(' ? suma(i + 1) : c === '[' ? combine(i) : c === '$' ? conCola(nombrada(i)) : null, r = x && escrita(x[0])
    if (x && r) {
      const k = salta(x[1]), sig = s[k] ?? ''
      if (c !== '(') { if (!/['"]/.test(antes) && FIN.test(s[x[1]] ?? '') && !(sig === '+' || /^\s*=(?!=)/.test(s.slice(x[1])))) { out += r; i = x[1]; continue } }
      else if (/\w/.test(antes) ? sig === ')' || sig === ',' : sig === ')' && !/[.[:]/.test(s[k + 1] ?? '')) { const llama = /\w/.test(antes); out += llama ? `(${r}` : r; i = llama ? k : k + 1; continue }
    }
    out += c; i++
  }
  return { texto: out, tras }
}

/** `$f` o `${f}` completos, con valor conocido, pasan a ser su texto. */
const leer = (vars: Map<string, string>) => (x: Palabra): Palabra => {
  const m = x.duda && vars.size ? /^\$(?:(\w+)|\{(\w+)\})$/.exec(x.t) : null
  const v = m ? vars.get(m[1] ?? m[2]) : undefined
  return v === undefined ? x : { t: v, duda: false }
}

const LIT = `[rRuUb]?(?:'[^'\\\\\\n]*'|"[^"\\\\\\n]*")`
/** Python y Node: las rutas de `f` si es un texto fijo, o el `for` de una lista de textos o de un `glob` fijo; si no, null. */
function rutasDeNombre(codigo: string, f: string): string[] | null {
  if (/\$|\b(?:def|lambda|function|class|catch|exec|eval|globals|locals|vars|setattr)\b|=>|import\s*\*|[)\]}]\s*=(?!=)/.test(codigo)) return null
  const pone = [...codigo.matchAll(new RegExp(`(?:^|[\\n;{])[ \\t]*(?:(?:const|let|var)\\s+)?${f}\\s*=\\s*(${LIT})[ \\t]*(?=[\\n;]|$)|(?:^|[\\n;])[ \\t]*for\\s+${f}\\s+in\\s+(?:\\[\\s*(${LIT}(?:\\s*,\\s*${LIT})*)\\s*,?\\s*\\]|glob\\.glob\\(\\s*(${LIT})\\s*\\))\\s*:`, 'g'))]
  // Las demás veces solo puede ser lo que recibe una función (`exists(f)`, `open(f, 'w')`): ahí no cambia.
  const usos = veces(codigo, new RegExp(`\\w\\(\\s*${f}\\s*[),]`, 'g')), todas = veces(codigo, new RegExp(`(?<![\\w$])${f}(?![\\w$])`, 'g'))
  if (pone.length !== 1 || usos + 1 !== todas) return null
  return [...(pone[0][1] ?? pone[0][2] ?? pone[0][3]).matchAll(/'([^']*)'|"([^"]*)"/g)].map(m => m[1] ?? m[2])
}

// ---------- Qué borra cada comando ----------

const nombreDe = (p: string) => p.replace(/^.*[\\/]/, '').replace(/\.(exe|cmd|bat|com)$/i, '').toLowerCase()
const PREFIJOS = new Set(['command', 'builtin', 'exec', 'nohup', 'time', 'nice', 'caffeinate', 'stdbuf', 'setsid', 'env', 'timeout', 'gtimeout', 'busybox', 'do', 'then', 'else', 'elif', 'if', 'while', 'until', '!', '{', 'npx', 'bunx', 'start', 'call', '@'])
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'fish'])
const POWERSHELL = new Set(['powershell', 'pwsh'])
const INTERPRETES = /^(python[\d.]*|py|node|nodejs|deno|bun|perl|ruby|php|tsx|ts-node|osascript)$/
const BORRA_BASH = new Set(['rm', 'unlink', 'trash', 'trash-put', 'shred', 'srm', 'rmdir', 'rimraf'])
const BORRA_PS = new Set(['remove-item', 'ri', 'rm', 'del', 'erase', 'rd', 'rmdir'])
const BORRA_CMD = new Set(['del', 'erase', 'rd', 'rmdir'])
/** Solo miran o escriben texto: que lo nombren no es borrar (`grep -rn "Remove-Item" .`). */
const SOLO_TEXTO = new Set(['echo', 'printf', 'grep', 'egrep', 'fgrep', 'rg', 'ag', 'ack', 'cat', 'head', 'tail', 'less', 'sed', 'awk', 'jq', 'git', 'gh', 'tee', 'wc', 'sort', 'man', 'which', 'type', 'test', '[', 'diff', 'write-output', 'write-host', 'select-string', 'get-help', 'get-command', 'get-content', 'findstr', 'curl', 'rem'])
/** Una palabra que ya trae un borrado entero, para programas que no conocemos (`schtasks /tr "rd /s x"`). */
const TEXTO_BORRA = /\bRemove-Item\b|\bDelete(?:Directory|File|Folder)\b|(?:^|[\s"'&|;/])(?:rd|rmdir|del|erase)\s+(?:\/[a-z]+\s+)*\/[sqf]\b|\brm\s+-[a-z]*r|\bshutil\.rmtree\b|\bClear-RecycleBin\b/i
const PAPELERA = /(^|[\\/])(\.Trash(es|-\d+)?|\$Recycle\.Bin)([\\/]|$)/i

/** Llamadas que borran dentro de código (Python, Node, Perl, Ruby, PHP, .NET). */
const LLAMADA_BORRA = /(?:\bshutil\s*\.\s*rmtree|\bos\s*\.\s*(?:remove|unlink|rmdir|removedirs)|\bsend2trash|\b(?:rmSync|rmdirSync|unlinkSync|rimraf|removeSync)|\bfs(?:\.promises|Promises)?\s*\.\s*(?:rm|rmdir|unlink|remove)|\bDeno\s*\.\s*remove(?:Sync)?|\bFileUtils\s*\.\s*(?:rm\w*|remove\w*)|\b(?:File|Dir)\s*\.\s*(?:delete|unlink|rmdir)|\b(?:rmtree|remove_tree|unlink|rmdir)|\bDelete(?:Directory|File|Folder)|::\s*Delete|\.\s*Delete)\s*(?:\(|(?<=\s)(?=["'$@<\w]))/g
const METODO_BORRA = /\.\s*(?:unlink|rmdir)\s*\(\s*(?:missing_ok\s*=\s*\w+\s*)?\)/g
/** Un comando de shell dentro del código (`os.system("rm …")`, `execSync('rm …')`, `do shell script "rm …"`). */
const SHELL_EN_CODIGO = /\b(?:os\s*\.\s*system|os\s*\.\s*popen|subprocess\s*\.\s*\w+|execSync|exec|spawnSync|spawn|execFileSync|execFile|system|shell_exec|do\s+shell\s+script|doShellScript|Bun\s*\.\s*\$|child_process)\b/

function deCodigo(codigo: string, con: string, desde: string[], hondo: number): Borrado[] {
  const out: Borrado[] = []
  const papelera = /SendToRecycleBin|send2trash/i.test(codigo)
  const mueve = /\b(?:chdir|Set-Location|setwd|(?:Set)?CurrentDirectory)\b/i.test(codigo)
  const rutas: string[] = []
  let sinSaber = 0, recursivo = false
  // PowerShell no distingue mayúsculas (`[io.directory]::delete(…)`); Python y Node sí: ahí `mapa.delete(x)` no es un archivo.
  const de = (r: RegExp) => con === 'PowerShell' ? new RegExp(r.source, 'gi') : r
  for (const m of codigo.matchAll(de(LLAMADA_BORRA))) {
    const nombre = m[0]
    // `algo.unlink()` de pathlib se mira abajo; aquí, las que reciben la ruta.
    const resto = codigo.slice(m.index + nombre.length)
    if (/^\s*(?:missing_ok\s*=\s*\w+\s*)?\)/.test(resto) && /unlink|rmdir/i.test(nombre)) continue
    if (/rmtree|remove_tree|rimraf|rmSync|\.\s*rm\s*\(|FileUtils|DeleteDirectory|DeleteFolder|::\s*Delete|removeSync|Deno|send2trash/i.test(nombre)) recursivo = true
    const lit = /^\s*[rRuUb]?(?:'([^'\n]*)'|"([^"\n]*)")(?!\s*[-+.%'"])\s*(?=[,)\s;]|$)/.exec(resto)
    const nombrada = lit ? null : /^\s*([A-Za-z_]\w*)\s*[,)]/.exec(resto)?.[1]
    const vistas = lit ? [lit[1] ?? lit[2]] : nombrada ? rutasDeNombre(codigo, nombrada) ?? [''] : ['']
    for (const ruta of vistas) {
      if (ruta && !/\$|%|\{/.test(ruta) && !(mueve && !/^([\\/~]|[A-Za-z]:)/.test(ruta))) rutas.push(/python|node|php|ruby|perl/.test(con) ? ruta.replace(/\\\\/g, '\\') : ruta)
      else sinSaber++
    }
  }
  for (const m of codigo.matchAll(de(METODO_BORRA))) {
    const lit = /\bPath\s*\(\s*r?(?:'([^'\n]+)'|"([^"\n]+)")\s*\)\s*$/.exec(codigo.slice(0, m.index))
    if (lit && !mueve) rutas.push(lit[1] ?? lit[2]); else sinSaber++
  }
  // Mirar qué hay en la Papelera (`Namespace(10).Items()`) no borra; mover ahí o usar sus menús, sí.
  if (/InvokeVerb\s*\(\s*['"]&?(?:delete|eliminar)/i.test(codigo) || (/Namespace\s*\(\s*(?:10|0xa)\s*\)/i.test(codigo) && /MoveHere|InvokeVerb|DoIt/i.test(codigo))) sinSaber++
  if (sinSaber) out.push({ rutas: null, recursivo: true, con, desde })
  else if (rutas.length) out.push({ rutas, recursivo, ...(papelera ? { papelera } : {}), con, desde })
  // Lo que el código le pasa a una shell: sus textos entre comillas, como comandos.
  if (SHELL_EN_CODIGO.test(codigo) && hondo > 0) {
    const textos = [...codigo.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)].map(m => (m[1] ?? m[2]).replace(/\\(["'\\])/g, '$1'))
    for (const x of textos) if (/\s/.test(x)) out.push(...analizar(x, 'bash', desde, hondo - 1))
    // `subprocess.run(["rm", "-r", x])`: la orden va en piezas.
    if (textos.some(x => BORRA_BASH.has(nombreDe(x)))) out.push({ rutas: null, recursivo: true, con, desde })
  }
  return out
}

function deAppleScript(codigo: string, desde: string[], hondo: number): Borrado[] {
  const out = deCodigo(codigo, 'osascript', desde, hondo)
  if (/\bempty\s+(?:the\s+)?trash\b|\bemptyTrash\b/i.test(codigo)) out.push({ rutas: null, recursivo: true, con: 'Finder', desde })
  // `delete` de Finder o de System Events. Otras apps (una nota, un evento) no son archivos: siguen su propia regla.
  const borra = [...codigo.matchAll(/\bdelete\b|\bmove\b(?=[^\n]*\bto\s+(?:the\s+)?trash\b)/gi)]
  if (borra.length && /\bFinder\b|System Events|POSIX file|\b(?:file|folder|alias|item)s?\s+(?:"|of\b)/i.test(codigo)) {
    const rutas = borra.map(m => /^\w+\s+(?:\(\s*)?(?:(?:the\s+)?(?:item|file|folder|alias)\s+)?(?:\(\s*)?POSIX file\s+"([^"\n]+)"/i.exec(codigo.slice(m.index))?.[1])
    const todas = rutas.every((r): r is string => !!r)
    out.push({ rutas: todas ? rutas as string[] : null, recursivo: true, papelera: true, con: 'Finder', desde })
  }
  return out
}

const opcion = (t: string) => /^-/.test(t)
const recursivoRm = (t: string) => t === '--recursive' || /^-[a-zA-Z]*[rR][a-zA-Z]*$/.test(t)

function dePowerShell(crudo: string, desde: string[], hondo: number): Borrado[] {
  const guion = escribirRutas(crudo).texto
  // Fuera de esta lectura: `rmdir x` (es Remove-Item, abajo) y el código de `node -e '…'`, que se lee con sus propias reglas.
  const propio = guion.replace(/\b((?:node|deno|bun|tsx|python[\d.]*|py)(?:\.exe)?\s+(?:-\w+\s+)*-[a-z]*[cep]\s+)(?:'[^']*'|"(?:(?!\$\()[^"`])*")/gi, '$1_').replace(/(^|[^:\w])(?:rmdir|unlink)\s+(?=\S)/gi, '$1_ ')
  const out: Borrado[] = deCodigo(propio, 'PowerShell', desde, 0)
  let aqui = desde, antes: Palabra[] = []
  const pisada = /\$(?:HOME|PWD|env:USERPROFILE)\s*=/i.test(guion)
  const casa = /^\$(?:HOME|env:USERPROFILE)(?=[\\/])/i, aca = /^\$PWD(?=[\\/])/i
  const conocida = (r: Palabra) => !r.duda || (!pisada && (casa.test(r.t) || aca.test(r.t)) && !/[$@]/.test(r.t.slice(1)))
  for (const c of partirPowerShell(guion)) {
    const previo = antes
    antes = c.w
    const [p, ...a] = c.w[0].t === '.' ? c.w.slice(1) : c.w
    if (!p) continue
    const n = nombreDe(p.t)
    if (/^(set-location|sl|cd|chdir|push-location|pushd)$/.test(n)) { const d = a.filter(x => !opcion(x.t)); aqui = [...aqui, d[0] && !d[0].duda ? d[0].t : '$']; continue }
    if (n === 'clear-recyclebin') { out.push({ rutas: null, recursivo: true, con: 'Clear-RecycleBin', desde: aqui }); continue }
    if (BORRA_PS.has(n)) {
      const rutas: Palabra[] = []
      let recursivo = false, forzado = false
      for (let k = 0; k < a.length; k++) {
        const t = a[k].t
        if (/^-(fo|for|forc|force|rf|fr)(:\$?true)?$/i.test(t)) forzado = true
        if (/^-(r|rec\w*|rf|fr)(:\$?true)?$/i.test(t)) { recursivo = true; continue }
        if (/^-(filter|include|exclude|erroraction|ea|warningaction|credential|stream)$/i.test(t)) { k++; continue }
        if (opcion(t)) continue
        rutas.push(a[k])
      }
      // `Get-ChildItem *.tmp | Remove-Item`: borra, como mucho, lo que se listó. Con llaves o paréntesis no se sabe qué llega.
      if (!rutas.length && c.tubo && !/[{(]/.test(guion) && /^(get-childitem|gci|ls|dir|get-item|gi)$/.test(nombreDe(previo[0]?.t ?? '')) && previo.slice(1).every(x => !opcion(x.t) || /^-(recurse|r|file|directory|force)$/i.test(x.t))) { rutas.push(...previo.slice(1).filter(x => !opcion(x.t))); recursivo = true }
      out.push({ rutas: !rutas.length || !rutas.every(conocida) ? null : rutas.map(r => r.duda ? r.t.replace(casa, '~').replace(aca, '.') : r.t), recursivo, ...(recursivo && forzado ? { forzado } : {}), con: 'Remove-Item', desde: aqui })
      continue
    }
    if ((n === 'invoke-expression' || n === 'iex') && hondo > 0) { for (const x of a) out.push(...dePowerShell(x.t, aqui, hondo - 1)); continue }
    out.push(...deAnidado(n, a, c, aqui, hondo))
  }
  return out
}

function deCmd(guion: string, desde: string[], hondo: number): Borrado[] {
  const out: Borrado[] = []
  let aqui = desde
  for (const c of partirCmd(guion)) {
    // `for /r %f in (*) do del %f`: el `do` no separa; se busca el borrado en cualquier lugar.
    const k = /^(for|do|if)$/i.test(c.w[0].t) ? Math.max(0, c.w.findIndex(x => BORRA_CMD.has(nombreDe(x.t)))) : 0
    const [p, ...a] = c.w.slice(k)
    const n = nombreDe(p.t.replace(/^@/, ''))
    if (n === 'cd' || n === 'chdir' || n === 'pushd') { const d = a.filter(x => !x.t.startsWith('/')); aqui = [...aqui, d[0] && !d[0].duda ? d.map(x => x.t).join(' ') : '$']; continue }
    if (BORRA_CMD.has(n)) {
      const op = a.filter(x => /^\/\/?[a-z:-]+(\/[a-z]+)*$/i.test(x.t)), rutas = a.filter(x => !op.includes(x))
      const s = op.some(x => /\/s\b/i.test(x.t)), q = op.some(x => /\/q\b/i.test(x.t))
      out.push({ rutas: !rutas.length || rutas.some(r => r.duda && !/^%USERPROFILE%[^%!]*$/i.test(r.t)) || (s && n !== 'rd' && n !== 'rmdir') ? null : rutas.map(r => r.t), recursivo: s, ...(s && q ? { forzado: true } : {}), con: n, desde: aqui })
      continue
    }
    if (n === 'for') { const x = a.map(y => y.t).join(' '); if (/\b(del|erase|rd|rmdir)\b/i.test(x)) out.push({ rutas: null, recursivo: true, con: 'for', desde: aqui }); continue }
    out.push(...deAnidado(n, a, c, aqui, hondo))
  }
  return out
}

const desdeBase64 = (t: string): string => { try { return Buffer.from(t, 'base64').toString('utf16le') } catch { return '' } }

/** Un programa que corre otro texto: otra shell, un intérprete, `xargs`, `find -exec`, `Start-Process`… */
function deAnidado(n: string, a: Palabra[], c: Comando, desde: string[], hondo: number): Borrado[] {
  if (hondo <= 0) return []
  const t = a.map(x => x.t)
  const ajeno = a.some(x => x.duda) ? AJENO : ''
  if (SHELLS.has(n)) {
    const k = t.findIndex(x => /^-[a-z]*c$/i.test(x))
    if (k >= 0) return a[k + 1] ? analizar(ajeno + t[k + 1], 'bash', desde, hondo - 1) : []
    return c.entrada !== undefined ? analizar(c.entrada, 'bash', desde, hondo - 1) : []
  }
  if (POWERSHELL.has(n)) {
    for (let k = 0; k < t.length; k++) {
      if (/^[-/](e|ec|en\w*)$/i.test(t[k])) return dePowerShell(desdeBase64(t[k + 1] ?? ''), desde, hondo - 1)
      if (/^[-/](c|co\w*)$/i.test(t[k])) return t[k + 1] === '-' ? dePowerShell(c.entrada ?? '', desde, hondo - 1) : dePowerShell(ajeno + t.slice(k + 1).join(' '), desde, hondo - 1)
      if (/^[-/]f/i.test(t[k])) return []
      if (/^[-/](ex\w*|ep|w\w*|v\w*|if|of|input\w*|output\w*|config\w*|p\w*)$/i.test(t[k])) { k++; continue }
      if (!/^[-/]/.test(t[k])) return dePowerShell(ajeno + t.slice(k).join(' '), desde, hondo - 1)
    }
    return c.entrada !== undefined ? dePowerShell(c.entrada, desde, hondo - 1) : []
  }
  if (n === 'cmd') { const k = t.findIndex(x => /^\/\/?[ckr]/i.test(x)); return k < 0 ? [] : deCmd([t[k].replace(/^\/\/?[ckr]/i, ''), ...a.slice(k + 1).map(x => /\s/.test(x.t) && a.length > k + 2 ? `"${x.t}"` : x.t)].join(' ').trim(), desde, hondo - 1) }
  if (INTERPRETES.test(n)) {
    const partes = t.flatMap((x, k) => /^-[a-zA-Z]*[cepE]$|^--(eval|print)$/.test(x) ? [t[k + 1] ?? ''] : /^eval$/.test(x) && n === 'deno' ? [t[k + 1] ?? ''] : [])
    const codigo = [...partes, c.entrada ?? ''].join('\n')
    return n === 'osascript' ? deAppleScript(codigo, desde, hondo - 1) : deCodigo(codigo, n, desde, hondo - 1)
  }
  if (n === 'eval') return analizar(ajeno + t.join(' '), 'bash', desde, hondo - 1)
  if (n === 'xargs' || n === 'parallel') return t.some(x => BORRA_BASH.has(nombreDe(x))) || analizar(t.filter(x => /\s/.test(x)).join('\n'), 'bash', desde, hondo - 1).length ? [{ rutas: null, recursivo: true, con: n, desde }] : []
  if (n === 'find' || n === 'gfind' || n === 'fd') {
    const k = t.findIndex(x => /^(-exec|-execdir|-ok|-okdir|-x|-X|--exec|--exec-batch)$/.test(x))
    return t.includes('-delete') || (k >= 0 && (BORRA_BASH.has(nombreDe(t[k + 1] ?? '')) || (SHELLS.has(nombreDe(t[k + 1] ?? '')) && t.slice(k).some(x => /\b(rm|unlink|rmdir|trash)\b/.test(x))))) ? [{ rutas: null, recursivo: true, con: 'find', desde }] : []
  }
  if (n === 'rsync') {
    // `rsync -a --delete origen/ destino/` con opciones que no llevan valor aparte: solo borra en el destino.
    const d = a.filter(x => !opcion(x.t)), local = !t.some(x => /^[\w.@-]+:/.test(x))
    if (local && d.length === 2 && !d.some(x => x.duda) && t.some(x => /^--del/.test(x)) && t.filter(opcion).every(x => /^-[avzhrltpgoDuncPqixHAXSW]+$|^--(?:del|delete(?:-(?:before|during|delay|after|excluded))?|archive|recursive|verbose|progress|stats|human-readable|dry-run|checksum|update|times|perms|(?:exclude|include)=.+)$/.test(x)))
      return [{ rutas: [d[1].t], recursivo: true, ...(/[\\/]$/.test(d[0].t) && !t.includes('--delete-excluded') && !/[*?[]/.test(d[0].t) ? { espejo: d[0].t } : {}), con: 'rsync', desde }]
  }
  if (n === 'rsync') return t.some(x => /^--(del|remove-source)/.test(x)) && !t.some(x => /^[\w.@-]+:/.test(x) && !/^[A-Za-z]:[\\/]/.test(x)) ? [{ rutas: null, recursivo: true, con: 'rsync', desde }] : []
  if (n === 'robocopy') return t.some(x => /^\/(mir|purge|mov|move)$/i.test(x)) ? [{ rutas: null, recursivo: true, con: 'robocopy', desde }] : []
  if (n === 'mv' || n === 'gmv') {
    const d = a.filter(x => !opcion(x.t)), destino = d.pop()
    return destino && PAPELERA.test(destino.t) && d.length ? [{ rutas: d.some(x => x.duda) ? null : d.map(x => x.t), recursivo: true, papelera: true, con: 'mv', desde }] : []
  }
  if (SOLO_TEXTO.has(n)) return []
  return TEXTO_BORRA.test(t.join(' ')) ? [{ rutas: null, recursivo: true, con: n, desde }] : []
}

function deBash(guion: string, desde: string[], hondo: number): Borrado[] {
  const out: Borrado[] = [], sub: string[] = []
  // `f=$(mktemp)`: el propio comando lo acaba de crear; borrarlo no toca nada de la persona.
  const propios = new Set([...guion.matchAll(/(?:^|[\s;&])(\w+)=["']?\$\(\s*mktemp\b[^()]*\)/g)].map(m => m[1]).filter(v => (guion.match(new RegExp(`(?:^|[\\s;&])${v}=`, 'g')) ?? []).length === 1))
  const esPropio = (t: string) => { const m = /^\$\{?(\w+)\}?$/.exec(t); return !!m && propios.has(m[1]) }
  const pisada = /(?:^|[^\w$])(?:HOME|TMPDIR)=/.test(guion)
  const conocida = (x: Palabra) => !x.duda || (!pisada && /^\$\{?(?:HOME|TMPDIR)\}?(?=[\\/])[^$`{}]*$/.test(x.t))
  const valor = leer(variablesBash(guion))
  let aqui = desde, antes: Palabra[] = []
  for (const c of partirBash(guion, sub)) {
    let w = c.w = c.w.map(valor)
    // `echo "rm x" | sh`: lo que se escribe es lo que corre la siguiente.
    if (c.tubo && c.entrada === undefined && /^(echo|printf)$/.test(nombreDe(antes[0]?.t ?? ''))) c.entrada = (antes.some(x => x.duda) ? AJENO : '') + antes.slice(1).map(x => x.t).join(' ')
    antes = c.w
    while (w.length && (/^[A-Za-z_]\w*\+?=/.test(w[0].t) || (PREFIJOS.has(nombreDe(w[0].t)) && w.length > 1))) {
      const quita = nombreDe(w[0].t); w = w.slice(1)
      if (/^(env|nice|timeout|gtimeout|stdbuf|npx|bunx|caffeinate|exec|command|start)$/.test(quita)) while (w.length > 1 && (/^[-/]/.test(w[0].t) && !/^\/\w+\//.test(w[0].t) || /^\d+[smhd]?$/.test(w[0].t))) w = w.slice(1)
    }
    if (!w.length) continue
    const n = nombreDe(w[0].t), a = w.slice(1)
    if (n === 'cd' || n === 'pushd') { const d = a.filter(x => !opcion(x.t)); aqui = [...aqui, !d[0] ? '~' : conocida(d[0]) ? d[0].t : '$']; continue }
    if (BORRA_BASH.has(n)) {
      const fin = a.findIndex(x => x.t === '--')
      const todas = a.filter((x, k) => fin >= 0 && k > fin ? true : !opcion(x.t)).filter(x => !esPropio(x.t))
      if (!todas.length) { if (c.tubo && !a.some(x => !opcion(x.t))) out.push({ rutas: null, recursivo: true, con: n, desde: aqui }); continue }
      const papelera = n.startsWith('trash')
      out.push({ rutas: todas.every(conocida) ? todas.map(x => x.t) : null, recursivo: papelera || n === 'rimraf' || a.some(x => recursivoRm(x.t)), ...(papelera ? { papelera } : {}), con: n, desde: aqui })
      continue
    }
    // Windows: `del` y `rd` sueltos solo existen en cmd, pero el modelo los escribe también en Bash.
    if (BORRA_CMD.has(n)) { out.push(...deCmd(w.map(x => x.duda ? `%${x.t}%` : /\s/.test(x.t) ? `"${x.t}"` : x.t).join(' '), aqui, 0)); continue }
    out.push(...deAnidado(n, a, c, aqui, hondo))
  }
  if (hondo > 0) for (const x of sub) out.push(...deBash(x, aqui, hondo - 1))
  return out
}

const analizar = (cmd: string, lengua: Lengua, desde: string[], hondo: number): Borrado[] =>
  lengua === 'powershell' ? dePowerShell(cmd, desde, hondo) : lengua === 'cmd' ? deCmd(cmd, desde, hondo) : deBash(cmd, desde, hondo)

/** Todo lo que `cmd` borra, también lo lanzado desde otra shell o desde un intérprete. Vacío = no borra nada que se vea. */
export function borradosDe(cmd: string, lengua: Lengua = 'bash'): Borrado[] {
  return analizar(cmd, lengua, [], HONDO)
}

/** La shell de una herramienta por su nombre («PowerShell» o lo demás, que es Bash). */
export const lenguaDe = (herramienta: string): Lengua => /(^|__)powershell$/i.test(herramienta) ? 'powershell' : 'bash'

const SIN_EFECTO = /^(cd|pushd|popd|true|:|echo|add-type|set-location|sl|\$erroractionpreference|exit)$/
/**
 * ¿El comando solo borra? Para la frase de la tarjeta: si trae algo más, hay que decirlo. Ante la duda, `false`
 * (Python, Node y Finder pueden hacer otra cosa en el mismo código).
 */
export function soloBorra(cmd: string, lengua: Lengua = 'bash', hondo = HONDO): boolean {
  if (hondo <= 0) return false
  let texto = cmd
  if (lengua === 'powershell') { const e = escribirRutas(cmd); texto = e.texto.slice(e.tras).replace(/\[[\w.]+\]\s*::\s*Delete\w*\s*\([^()]*\)/gi, '') }
  const sub: string[] = []
  const cs = (lengua === 'powershell' ? partirPowerShell(texto) : lengua === 'cmd' ? partirCmd(texto) : partirBash(texto, sub)).filter(c => c.w.length)
  return !sub.length && cs.every(({ w, entrada }) => {
    const n = nombreDe(w[0].t), t = w.slice(1).map(x => x.t)
    if (SIN_EFECTO.test(n)) return true
    if ((lengua === 'powershell' ? BORRA_PS : lengua === 'cmd' ? BORRA_CMD : BORRA_BASH).has(n) || n === 'clear-recyclebin') return true
    if (POWERSHELL.has(n)) { const k = t.findIndex(x => /^[-/]c/i.test(x)); return k >= 0 && soloBorra(t[k + 1] === '-' ? entrada ?? '' : t.slice(k + 1).join(' '), 'powershell', hondo - 1) }
    if (n === 'cmd') { const k = t.findIndex(x => /^\/\/?[ck]$/i.test(x)); return k >= 0 && soloBorra(t.slice(k + 1).join(' '), 'cmd', hondo - 1) }
    if (SHELLS.has(n)) { const k = t.findIndex(x => /^-[a-z]*c$/i.test(x)); return k >= 0 && soloBorra(t[k + 1] ?? '', 'bash', hondo - 1) }
    return n === 'osascript' && /^\s*tell application "Finder" to (?:delete|move) (?:\(?\s*)?POSIX file "[^"]+"(?:\s*\)?)(?: to (?:the )?trash)?\s*$/i.test(t[t.indexOf('-e') + 1] ?? '')
  })
}
