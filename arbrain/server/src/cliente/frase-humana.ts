/**
 * Qué hará un comando, dicho para alguien de 50 años que no es técnico (botón Play, 27 oct 2026). La tarjeta del hilo
 * pone esta frase arriba y el comando literal abajo: la frase orienta, el literal manda (es lo que de verdad corre).
 *
 * Reglas: nunca promete de más (si no reconoce el comando, lo dice: «un comando que no reconozco»); nombra lo que toca
 * (internet, archivos, borrar) en palabras de todos los días; cero jerga sin traducir. Pura.
 */
import { analizarShell } from './shell.js'
import { borradosDe, lenguaDe, soloBorra, type Lengua } from './borrado.js'
import { familiaDe, valeTrasAfuera, type FamiliaRegla } from './reglas-siempre.js'
import { tr, trMarca } from '../i18n/tr.js'
import { marcaCliente } from '../neurona-asistente.js'

type Traductor = (args: string[]) => string | null

const nombreArchivo = (a: string | undefined) => a ? a.replace(/^.*[\\/]/, '') || a : ''
const posicionales = (args: string[]) => args.filter(a => !a.startsWith('-'))
/**
 * Ronda 4 (N16): una ruta dentro de la propia Neurona (su carpeta, `arbrain/…`, `.claude/…`) nunca sale en la frase:
 * ni la carpeta interna ni la ruta de la persona. Leerlas se dice «Leer mis notas».
 */
const INTERNA = /(^|[\\/])(arbrain|\.claude)([\\/]|$)/i
const esInterna = (ruta: string) => INTERNA.test(ruta)
/** Lectura (cat, head, ls, sed…) de algo de la propia Neurona: «Leer mis notas». null si no es el caso. */
const leeLoSuyo = (rutas: string[]) => rutas.some(esInterna) ? tr('Leer mis notas') : null
/** Python con `-c` (o `-Ic`) y Node con `-e`/`-p`: el código no es el nombre del programa (N17). */
const conCodigo = (args: string[], letras: string, largas: string[]) =>
  args.some(a => largas.includes(a) || new RegExp(`^-[A-Za-z]*[${letras}]$`).test(a))
/** El programa que se corre, sin ruta; si es uno de la propia Neurona, «una de mis herramientas». */
const correrPrograma = (programa: string) => esInterna(programa) ? tr('Correr una de mis herramientas') : tr('Correr el programa {programa}', { programa: nombreArchivo(programa) })
/** sed: el primer posicional es la orden (salvo con -e/-f); lo demás, los archivos. */
const archivosSed = (args: string[]) => args.some(a => /^-[A-Za-z]*[ef]$/.test(a) || a.startsWith('--expression') || a.startsWith('--file')) ? posicionales(args) : posicionales(args).slice(1)

/**
 * Lo último antes de enseñar una frase (tarjeta, aviso de macOS, notificación): ninguna ruta completa ni el nombre de
 * la carpeta interna. Una ruta se queda en su último nombre («Desktop»); algo de la propia Neurona, «mis notas». Pura.
 */
export function sinRutasInternas(texto: string): string {
  return texto.replace(/[^\s«»()“”"',;]+/g, palabra => {
    const fin = /[.:!?]+$/.exec(palabra)?.[0] ?? ''
    const p = fin ? palabra.slice(0, -fin.length) : palabra
    if (esInterna(p)) return tr('mis notas') + fin
    if (/^(~|\.{0,2})[\\/]./.test(p)) return (p.replace(/[\\/]+$/, '').replace(/^.*[\\/]/, '') || p) + fin
    return palabra
  })
}
/** «el archivo x.pdf», «x.pdf y y.pdf» o «14 archivos»: más de tres nombres no se leen, se cuentan. */
const cuantos = (archivos: string[]) => archivos.length === 0 ? tr('archivos') : archivos.length > 3 ? tr('{n} archivos', { n: archivos.length }) : archivos.map(nombreArchivo).join(', ')

const GIT: Record<string, string> = {
  status: trMarca('Ver qué archivos de tu proyecto cambiaron'),
  log: trMarca('Ver el historial de cambios de tu proyecto'),
  diff: trMarca('Ver exactamente qué cambió en tus archivos'),
  show: trMarca('Ver el detalle de un cambio guardado'),
  add: trMarca('Marcar archivos para guardarlos en el historial'),
  commit: trMarca('Guardar una versión de tu proyecto en su historial'),
  push: trMarca('Subir tus cambios a internet (GitHub)'),
  pull: trMarca('Bajar de internet los cambios más nuevos de tu proyecto'),
  fetch: trMarca('Revisar en internet si hay cambios nuevos (sin aplicarlos)'),
  clone: trMarca('Descargar una copia de un proyecto de internet'),
  checkout: trMarca('Cambiar de versión o de rama de tu proyecto'),
  switch: trMarca('Cambiar de rama de tu proyecto'),
  branch: trMarca('Ver o crear ramas (versiones paralelas) de tu proyecto'),
  merge: trMarca('Juntar una rama con otra'),
  stash: trMarca('Guardar a un lado cambios sin terminar'),
}

const PAQUETES: Record<string, (args: string[]) => string> = {
  install: a => posicionales(a).length > 0 ? tr('Descargar e instalar {piezas} en tu proyecto (usa internet)', { piezas: posicionales(a).join(', ') }) : tr('Descargar e instalar las piezas que tu proyecto necesita (usa internet)'),
  i: a => PAQUETES.install(a),
  add: a => PAQUETES.install(a),
  ci: () => tr('Reinstalar desde cero las piezas de tu proyecto (usa internet)'),
  test: () => tr('Correr las pruebas de tu proyecto para ver si todo funciona'),
  run: a => posicionales(a)[0] ? tr('Correr la tarea «{tarea}» de tu proyecto', { tarea: posicionales(a)[0] }) : tr('Ver las tareas que tiene tu proyecto'),
  start: () => tr('Arrancar tu proyecto'),
  build: () => tr('Preparar tu proyecto para publicarlo (no publica nada)'),
  dev: () => tr('Arrancar tu proyecto en modo de prueba'),
  publish: () => tr('Publicar tu paquete en internet para que otros lo descarguen'),
  uninstall: a => tr('Quitar {pieza} de tu proyecto', { pieza: posicionales(a).join(', ') || tr('una pieza') }),
  remove: a => PAQUETES.uninstall(a),
}

/** La papelera se llama distinto en Windows (Papelera de reciclaje, Recycle Bin). */
const enSistema = (mac: string, windows: string) => process.platform === 'win32' ? windows : mac

const PROGRAMAS: Record<string, Traductor> = {
  ls: a => leeLoSuyo(posicionales(a)) ?? (posicionales(a)[0] ? tr('Ver qué archivos hay en la carpeta {carpeta}', { carpeta: nombreArchivo(posicionales(a)[0]) }) : tr('Ver qué archivos hay en esta carpeta')),
  cat: a => leeLoSuyo(posicionales(a)) ?? (posicionales(a).length ? tr('Leer el archivo {archivo}', { archivo: posicionales(a).map(nombreArchivo).join(', ') }) : null),
  head: a => leeLoSuyo(posicionales(a)) ?? (posicionales(a).length ? tr('Leer el principio de {archivo}', { archivo: nombreArchivo(posicionales(a)[0]) }) : null),
  tail: a => leeLoSuyo(posicionales(a)) ?? (posicionales(a).length ? tr('Leer el final de {archivo}', { archivo: nombreArchivo(posicionales(a)[0]) }) : null),
  // Con -i el archivo es el último (en Mac `-i ''` deja un posicional vacío antes de la orden).
  sed: a => a.some(x => /^-[A-Za-z]*i|^--in-place/.test(x)) ? tr('Cambiar el contenido de {archivo}', { archivo: nombreArchivo(posicionales(a).filter(Boolean).at(-1)) || tr('un archivo') })
    : leeLoSuyo(archivosSed(a)) ?? (archivosSed(a).length ? tr('Leer una parte de {archivo}', { archivo: nombreArchivo(archivosSed(a)[0]) }) : null),
  wc: a => leeLoSuyo(posicionales(a)) ?? tr('Contar las líneas o palabras de un archivo'),
  grep: () => tr('Buscar un texto dentro de tus archivos'),
  rg: () => tr('Buscar un texto dentro de tus archivos'),
  find: () => tr('Buscar archivos por nombre'),
  pwd: () => tr('Ver en qué carpeta está trabajando'),
  mkdir: a => tr('Crear la carpeta {carpeta}', { carpeta: posicionales(a).map(nombreArchivo).join(', ') }),
  touch: a => tr('Crear el archivo vacío {archivo}', { archivo: posicionales(a).map(nombreArchivo).join(', ') }),
  cp: a => tr('Copiar {origen} a {destino}', { origen: nombreArchivo(posicionales(a)[0]), destino: posicionales(a)[1] ? nombreArchivo(posicionales(a)[1]) : tr('otro lugar') }),
  mv: a => tr('Mover o renombrar {archivo}', { archivo: nombreArchivo(posicionales(a)[0]) }),
  rm: a => tr(enSistema(trMarca('Borrar {archivos} (no van a la papelera)'), trMarca('Borrar {archivos} (no van a la Papelera de reciclaje)')), { archivos: cuantos(posicionales(a)) }),
  curl: () => tr('Consultar una dirección de internet'),
  wget: () => tr('Descargar algo de internet'),
  brew: a => a[0] === 'install' ? tr('Instalar el programa {programa} en tu computadora (usa internet)', { programa: posicionales(a.slice(1)).join(', ') }) : tr('Usar Homebrew, el instalador de programas de tu Mac'),
  apt: a => a[0] === 'install' ? tr('Instalar el programa {programa} en tu computadora (usa internet)', { programa: posicionales(a.slice(1)).join(', ') }) : tr('Usar el instalador de programas del sistema'),
  'apt-get': a => PROGRAMAS.apt(a),
  pip: a => a[0] === 'install' ? tr('Instalar {paquete} para Python (usa internet)', { paquete: posicionales(a.slice(1)).join(', ') }) : tr('Usar el instalador de Python'),
  pip3: a => PROGRAMAS.pip(a),
  python: a => !conCodigo(a, 'c', []) && posicionales(a)[0] ? correrPrograma(posicionales(a)[0]) : tr('Correr código de Python'),
  python3: a => PROGRAMAS.python(a),
  node: a => !conCodigo(a, 'ep', ['--eval', '--print']) && posicionales(a)[0] ? correrPrograma(posicionales(a)[0]) : tr('Correr código de JavaScript'),
  open: a => tr('Abrir {que} en otra app de tu computadora', { que: nombreArchivo(posicionales(a)[0]) || tr('algo') }),
  zip: () => tr('Comprimir archivos en un .zip'),
  unzip: () => tr('Descomprimir un .zip'),
  echo: () => tr('Escribir un texto'),
  date: () => tr('Ver la fecha y la hora'),
  which: () => tr('Ver si un programa está instalado'),
  gh: a => a[0] === 'auth' ? tr('Iniciar sesión en GitHub') : a[0] === 'pr' ? tr('Trabajar con una propuesta de cambios en GitHub') : tr('Usar GitHub desde la terminal (usa internet)'),
}

const LOGIN = /\blogin\b/

/** Frase para un comando de Bash. */
export function fraseComando(cmd: string, lengua: Lengua = 'bash'): string {
  const frase = lengua === 'bash' ? fraseCruda(cmd) : tr(NO_RECONOZCO)
  // 26.12.23: «un comando que no reconozco», «Correr código de Python» o «…y luego 2 pasos más» escondían un borrado.
  return (/^(Borrar|Delete) /.test(frase) ? null : fraseBorrado(cmd, lengua)) ?? sinRutasInternas(frase)
}

const NO_RECONOZCO = trMarca('Correr un comando que no reconozco: revisa el texto exacto antes de decidir')
const NO_SE_LEE = trMarca('Correr un comando que no se puede leer por completo: revisa el texto exacto antes de decidir')

/** «Borrar la carpeta «Fotos» de «Documents» con todo lo que tiene (va a la Papelera)»; null si no borra nada. */
function fraseBorrado(cmd: string, lengua: Lengua): string | null {
  const b = borradosDe(cmd, lengua)
  if (!b.length) return null
  if (b.some(x => !x.rutas)) return tr('Borrar algo que no se alcanza a ver: el comando no dice qué archivo o carpeta es. Si no lo sabes, di que no y pide que te diga cuál')
  const rutas = b.flatMap(x => x.rutas!)
  const nombre = (r: string) => esInterna(r) ? tr('algo de mis notas') : `«${nombreArchivo(r.replace(/[\\/]+$/, ''))}»`
  const [r] = rutas
  const padre = esInterna(r) ? '' : nombreArchivo(r.replace(/[\\/]+$/, '').replace(/[\\/]?[^\\/]*$/, ''))
  const lugar = padre && !/^(~|\.{1,2}|[A-Za-z]:)$/.test(padre) ? tr(' de «{carpeta}»', { carpeta: padre }) : ''
  const que = rutas.length > 3 ? tr('Borrar {n} archivos o carpetas', { n: rutas.length })
    : rutas.length > 1 ? tr('Borrar {archivos}', { archivos: rutas.map(nombre).join(', ') })
      : b[0].recursivo && !/\.[a-z0-9]{1,5}$/i.test(r) ? tr('Borrar la carpeta {carpeta}{lugar} con todo lo que tiene', { carpeta: nombre(r), lugar }) : tr('Borrar {archivo}{lugar}', { archivo: nombre(r), lugar })
  const final = b.every(x => x.papelera) ? tr(enSistema(trMarca('{accion} (va a la Papelera)'), trMarca('{accion} (va a la Papelera de reciclaje)')), { accion: que })
    : tr(enSistema(trMarca('{accion} (no va a la Papelera)'), trMarca('{accion} (no va a la Papelera de reciclaje)')), { accion: que })
  return soloBorra(cmd, lengua) ? final : tr('{accion}, y hacer algo más: revisa el texto exacto antes de decidir', { accion: final })
}

function fraseCruda(cmd: string): string {
  const texto = cmd.trim()
  if (!texto) return tr('Correr un comando vacío')
  const a = analizarShell(texto, '')
  if (!a.ok) return tr(NO_SE_LEE)
  // Ronda 6 (N21, 26.12.15): si UN comando de la cadena no se reconoce, la frase lo dice; antes se descartaba y la tarjeta
  // decía solo lo conocido («Escribir un texto» para `command -v gog && gog auth list … || echo …`).
  if (a.comandos.some(c => !reconocido(c.argv.map(w => w.texto)))) return tr(NO_RECONOZCO)
  const frases = a.comandos.map(c => fraseSimple(c.argv.map(w => w.texto))).filter(Boolean) as string[]
  if (!frases.length) return tr(NO_RECONOZCO)
  if (frases.length === 1) return frases[0]
  const [primera, ...resto] = frases
  return resto.length === 1 ? tr('{primera}, y luego {siguiente}', { primera, siguiente: resto[0].charAt(0).toLowerCase() + resto[0].slice(1) }) : tr('{primera}, y luego {n} pasos más', { primera, n: resto.length })
}

/**
 * Comandos que no hacen nada por sí mismos: no llevan frase ni cuentan como desconocidos (`cd carpeta && …`). Los filtros
 * de una tubería (`| head -5`) son programas conocidos sin frase propia.
 */
const SIN_ACCION = new Set(['cd', 'true', ':'])

/** ¿Sabemos decir qué hace este comando? Un programa fuera de las tablas (`gog`, `command`, `awk`) no. */
function reconocido(argv: string[]): boolean {
  if (!argv.length) return true
  const [crudo, ...args] = argv
  const programa = crudo.replace(/^.*[\\/]/, '')
  if (programa === 'sudo') return true
  if (SIN_ACCION.has(programa)) return true
  if (programa === 'command') return /^-[vV]$/.test(args[0] ?? '')
  if (LOGIN.test(argv.join(' '))) return true
  return programa === 'git' || programa === 'npx' || ['npm', 'pnpm', 'yarn', 'bun'].includes(programa) || Object.hasOwn(PROGRAMAS, programa)
}

function fraseSimple(argv: string[]): string | null {
  if (!argv.length) return null
  let [programa, ...args] = argv
  programa = programa.replace(/^.*[\\/]/, '')
  if (programa === 'sudo') {
    const interior = fraseSimple(args)
    return tr('Con tu contraseña de administrador: {accion}', { accion: interior ? interior.charAt(0).toLowerCase() + interior.slice(1) : tr('cambiar algo del sistema') })
  }
  if (LOGIN.test(argv.join(' ')) && programa !== 'git') return tr('Iniciar sesión en {servicio} (abre el navegador o pide tu contraseña)', { servicio: programa === 'gh' ? 'GitHub' : programa })
  if (programa === 'git') {
    const sub = args.find(x => !x.startsWith('-'))
    return sub && GIT[sub] ? tr(GIT[sub]) : tr('Usar git, el historial de cambios de tu proyecto')
  }
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(programa)) {
    const sub = args[0]
    if (!sub) return programa === 'yarn' ? PAQUETES.install([]) : null
    const t = PAQUETES[sub]
    return t ? t(args.slice(1)) : tr('Usar {programa}, el administrador de piezas de tu proyecto', { programa })
  }
  if (programa === 'command' && /^-[vV]$/.test(args[0] ?? '')) return tr('Ver si un programa está instalado')
  if (programa === 'npx') return tr('Descargar (si hace falta) y correr la herramienta {herramienta} (usa internet)', { herramienta: args.find(x => !x.startsWith('-')) ?? '' }).replace(/\s+\(/, ' (')
  const t = PROGRAMAS[programa]
  return t ? t(args) : null
}

const jsonDeLiteral = (literal: string): Record<string, unknown> => {
  try { const j = JSON.parse(literal.slice(literal.indexOf(' ') + 1)); return j && typeof j === 'object' && !Array.isArray(j) ? j as Record<string, unknown> : {} } catch { return {} }
}
/** `PowerShell {"command":"…"}` → el comando. */
const comandoDeLiteral = (literal: string) => { const j = jsonDeLiteral(literal); return String(j.command ?? j.cmd ?? j.script ?? literal) }

const MENSAJE_MAX = 300
/** El mensaje de la persona en una línea, recortado: el completo está abajo, en el texto exacto. */
const citar = (t: string) => { const l = t.replace(/\s+/g, ' ').trim(); return l.length > MENSAJE_MAX ? `${l.slice(0, MENSAJE_MAX - 1)}…` : l }

/** Una herramienta conectada que envía, publica o borra: a quién y qué, si lo dice con nombres conocidos. */
function fraseConectada(herramienta: string, literal: string): string | null {
  const accion = herramienta.split('__').slice(2).join('__').toLowerCase()
  const j = jsonDeLiteral(literal)
  const campo = (re: RegExp) => { for (const [k, v] of Object.entries(j)) if (re.test(k)) { const t = Array.isArray(v) ? v.filter(x => typeof x === 'string').join(', ') : v; if (typeof t === 'string' && t.trim()) return citar(t) } return '' }
  const mensaje = campo(/^(text|texto|message|mensaje|body|cuerpo|content|contenido|caption|html)$/i) || campo(/^(subject|asunto|title|titulo)$/i)
  const destino = campo(/^(to|para|recipients?|destinatarios?|phone|telefono|email|correo|channel|canal|chat_id|chat)$/i)
  if (/(^|_)(send|enviar|reply|responder|forward|reenviar)(_|$)/.test(accion) && mensaje) return destino ? tr('Va a enviar este mensaje a {destino}: «{mensaje}»', { destino, mensaje }) : tr('Va a enviar este mensaje: «{mensaje}»', { mensaje })
  if (/(^|_)(publish|publicar|post|tweet)(_|$)/.test(accion) && mensaje) return tr('Va a publicar esto: «{mensaje}»', { mensaje })
  if (/(^|_)(delete|borrar|eliminar|remove|trash)(_|$)/.test(accion)) { const que = campo(/^(name|nombre|title|titulo|subject|asunto|path|ruta|file|filename)$/i); return que ? tr('Va a borrar «{que}»', { que }) : null }
  return null
}

/**
 * Lo que van a hacer las manos, dicho para la persona (26.12.23): antes la tarjeta decía `manos:click ["Chat…",…]` y el
 * mensaje no se veía. `partes`: [app, motivo, elemento, texto, tecla] (`freno.ts`); `ventana`: su título, si se sabe.
 * Sin texto, o con uno `incompleto`, lo dice: nunca presenta como «este mensaje» algo que quizá no es lo que sale.
 */
export function fraseManos(categoria: string, partes: unknown[], motivo: string, ventana = '', incompleto = false): string {
  const t = (v: unknown) => typeof v === 'string' ? citar(v) : ''
  const app = t(partes[0]) || tr('una app'), boton = t(partes[2]), mensaje = t(partes[3]), tecla = t(partes[4])
  const donde = ventana && ventana !== app ? tr('{app} («{ventana}»)', { app, ventana: citar(ventana).slice(0, 80) }) : app
  if ((categoria === 'enviar' || categoria === 'publicar') && (!mensaje || incompleto)) {
    if (mensaje) return tr('Va a escribir esto en {donde} y mandarlo: «{mensaje}». Puede salir junto con algo que ya estaba escrito ahí y que no puedo enseñarte', { donde, mensaje })
    const pulsa = tecla ? tr('la tecla {tecla}', { tecla }) : boton && !/^AX/.test(boton) ? `«${boton}»` : tr('un botón sin nombre')
    return categoria === 'enviar' ? tr('No puedo enseñarte el mensaje que va a salir. En {donde} va a pulsar {pulsa}', { donde, pulsa }) : tr('No puedo enseñarte lo que se va a publicar. En {donde} va a pulsar {pulsa}', { donde, pulsa })
  }
  if (categoria === 'enviar') return tr('Va a enviar este mensaje en {donde}: «{mensaje}»', { donde, mensaje })
  if (categoria === 'publicar') return tr('Va a publicar esto en {donde}: «{mensaje}»', { donde, mensaje })
  if (categoria === 'borrar') return boton && !/^AX/.test(boton) ? tr('Va a borrar en {donde}, con «{boton}»', { donde, boton }) : tr('Va a borrar algo en {donde}', { donde })
  return tr('Quiere hacer esto en {donde}: {motivo}', { donde, motivo: motivo || t(partes[1]) })
}

/** Frase para cualquier confirmación (comando, archivo, herramienta conectada). */
export function fraseHumana(herramienta: string | undefined, literal: string | undefined, resumen: string): string {
  if (herramienta === 'Bash' && literal) return fraseComando(literal)
  if (herramienta && /(^|__)powershell$/i.test(herramienta) && literal) return fraseComando(comandoDeLiteral(literal), lenguaDe(herramienta))
  const conectada = herramienta?.startsWith('mcp__') && literal ? fraseConectada(herramienta, literal) : null
  if (conectada) return conectada
  if (herramienta === 'Write') return tr('Escribir un archivo en tu computadora')
  if (herramienta === 'Edit' || herramienta === 'MultiEdit') return tr('Cambiar el contenido de un archivo')
  if (herramienta === 'WebFetch') return tr('Abrir una página de internet para leerla')
  return sinRutasInternas(resumen)
}

const minuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

const FAMILIAS_FRASE = new Set(['Bash', 'PowerShell', 'MCP', 'Escribir', 'WebFetch'])
const familiaFrase = (h: string | undefined): FamiliaRegla => FAMILIAS_FRASE.has(h ?? '') ? h as FamiliaRegla : familiaDe(h) ?? 'Bash'

const CARPETAS_MEMORIA: Record<string, string> = {
  memory: trMarca('Permitir siempre guardar en tu memoria'),
  knowledge: trMarca('Permitir siempre guardar en tu conocimiento'),
  daily: trMarca('Permitir siempre escribir en tu diario'),
  diario: trMarca('Permitir siempre escribir en tu diario'),
  plan: trMarca('Permitir siempre cambiar tu plan'),
}

/**
 * «Siempre este patrón» dicho para la persona (ronda 2: «Siempre `npm test *`» era jerga). El patrón literal se sigue
 * viendo en la tarjeta (en un detalle) y en Ajustes; el botón dice la frase. Las reglas valen en todas tus carpetas.
 * `herramienta`: la de la tarjeta (`Write`, `mcp__x__y`) o la familia de la regla (`Escribir`); sin ella, un comando.
 */
export function frasePatron(patron: string, herramienta?: string): string {
  const familia = familiaFrase(herramienta)
  if (familia === 'Escribir') {
    const m = /^\.claude\/(memory|knowledge|daily|diario|plan)\/\*\*$/.exec(patron)
    if (m) return tr(CARPETAS_MEMORIA[m[1]])
    const s = /^\.claude\/skills\/([^/]+)\/\*\*$/.exec(patron)
    if (s) return tr('Permitir siempre cambiar la habilidad «{habilidad}»', { habilidad: s[1] })
    const carpeta = patron.replace(/\/\*\*$/, '').split('/').filter(Boolean).pop() ?? patron
    return tr('Permitir siempre escribir en la carpeta «{carpeta}»', { carpeta })
  }
  if (familia === 'WebFetch') return tr('Permitir siempre leer páginas de {dominio}', { dominio: patron })
  if (familia === 'MCP') {
    const [, servidor = '', ...accion] = patron.split('__')
    return tr('Permitir siempre «{accion}» de {servidor}', { accion: accion.join('__').replace(/[_-]+/g, ' '), servidor })
  }
  const p = patron.trim().split(/[ \t]+/)
  const comodin = p[p.length - 1] === '*'
  if (!comodin) return tr('Permitir siempre este mismo comando')
  const [programa, sub] = p
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(programa)) {
    if (sub === 'test') return tr('Permitir siempre las pruebas de tus proyectos')
    if (sub === 'run') return tr('Permitir siempre las tareas de tus proyectos')
    if (['install', 'i', 'add', 'ci'].includes(sub)) return tr('Permitir siempre instalar piezas en tus proyectos')
  }
  const f = fraseSimple([programa, sub])
  return f ? tr('Permitir siempre: {accion}', { accion: minuscula(f.replace(/ \(usa internet\)$/, '').replace(/ \(uses the internet\)$/, '')) }) : tr('Permitir siempre «{comando}»', { comando: `${programa} ${sub}` })
}

/**
 * Lo que la tarjeta dice junto a «Permitir siempre» cuando la regla vale también tras leer afuera (la de tu memoria,
 * `valeTrasAfuera`): que la persona sepa lo que elige. null si no hace falta decir nada.
 */
export function avisoPatron(patron: string, herramienta?: string): string | null {
  const familia = familiaFrase(herramienta)
  // 26.12.18 (ronda 12): en la edición cliente el aviso nombra a su asistente; antes la tarjeta decía «Levy».
  return valeTrasAfuera({ herramienta: familia, patron })
    ? marcaCliente(tr('Esta regla vale también cuando Levy acaba de leer algo de afuera (una página, un correo, WhatsApp): lo que guarde en tu memoria vuelve en cada conversación. Elígela solo si confías en lo que está guardando; la quitas en Ajustes › Permisos y seguridad.'))
    : null
}

const SI_FRENO: Record<string, string> = { enviar: trMarca('Sí, enviarlo'), publicar: trMarca('Sí, publicarlo'), pagar: trMarca('Sí, pagar'), borrar: trMarca('Sí, borrar') }

/**
 * En una acción del freno el botón del sí dice la consecuencia («Borrar 14 archivos»), no «Una vez» (ronda 2, crítico
 * ciego: el ámbar sobre un borrado contradecía la regla de color). Pura.
 */
export function botonConsecuencia(categoria: string, herramienta: string | undefined, literal: string | undefined): string {
  // A8 (0.2.15): abrir una página dice «Abrir web.whatsapp.com», no «Sí, enviarlo» (lo que vio un fundador en la tarjeta de navegar).
  if (/navegar|WebFetch|web_abrir|web_navegar/.test(herramienta ?? '') && literal) {
    const host = /https?:\/\/([^/\s"'\]\\]+)/.exec(literal)?.[1]
    if (host) return tr('Abrir {sitio}', { sitio: host.toLowerCase().replace(/^www\./, '') })
  }
  if (categoria === 'borrar' && herramienta === 'Bash' && literal) {
    const a = analizarShell(literal.trim(), '')
    if (a.ok) {
      const archivos = a.comandos.flatMap(c => {
        const argv = c.argv.map(w => w.texto)
        const prog = (argv[0] ?? '').replace(/^.*[\\/]/, '')
        return prog === 'rm' || prog === 'unlink' || prog === 'trash' ? posicionales(argv.slice(1)) : []
      })
      if (archivos.length === 1) return tr('Borrar {archivo}', { archivo: nombreArchivo(archivos[0]) })
      if (archivos.length > 1) return tr('Borrar {n} archivos', { n: archivos.length })
    }
  }
  return SI_FRENO[categoria] ? tr(SI_FRENO[categoria]) : tr('Sí, hacerlo')
}
