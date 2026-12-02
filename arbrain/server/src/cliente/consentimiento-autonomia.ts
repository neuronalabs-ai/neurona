/**
 * El texto que la persona acepta para el modo «Autónomo» (0.2.15, 29 oct 2026; docs/builds/autonomia-alumno-2026-10-29).
 *
 * Fuente única: la app lo pide al daemon (`GET /permisos` › `texto`) y lo muestra tal cual; al aceptar manda la versión y
 * la huella, y el daemon solo registra la aceptación si coinciden con lo que tiene empaquetado (nadie acepta un texto que
 * no leyó). Cambiar una palabra sube `VERSION_AUTONOMIA`: quien tenga una versión anterior vuelve a «Automático en mi
 * carpeta» hasta que acepte la nueva.
 *
 * Capa de entrega (17 nov 2026): texto para un cerebro alojado por Neurona Labs LLC. Es una VERSIÓN DE PRUEBA, sin
 * revisión de abogado: sustituye a la del autor de la fuente (31 oct 2026), que describía un programa instalado en la
 * computadora de la persona y nombraba a otro titular. Quien aceptó aquella vuelve a «Automático en mi carpeta» hasta
 * aceptar esta. El cuerpo no lleva el nombre del sistema ni el del asistente: así la marca (`mi-marca-pagina.ts`) no
 * cambia en pantalla ni una letra de lo que se firma con la huella.
 *
 * Formato: párrafos separados por línea en blanco; «## » subtítulo; «- » viñeta.
 */
import { createHash } from 'node:crypto'
import { tr, trMarca } from '../i18n/tr.js'

export const VERSION_AUTONOMIA = 'autonomia-neurona-prueba-2026-11-17'
/** Sin `trMarca`: todavía no tiene inglés; en inglés sale el español (igual que los textos legales de la bienvenida). */
export const AVISO_AUTONOMIA = 'Versión de prueba del 17 de noviembre de 2026, todavía sin revisión de abogado. Si cambia, te la volveremos a pedir.'

/** Quien aloja y mantiene el cerebro (el mismo responsable de src/features/primer-arranque/textos/legales.ts). */
export const TITULAR = 'Neurona Labs LLC'

export const TITULO_AUTONOMIA = trMarca('Qué significa el modo autónomo')

/** Las dos casillas (clickwrap): nacen vacías; sin las dos, no se acepta. */
export const CASILLAS_AUTONOMIA = [
  trMarca('He leído esto y entiendo que en modo autónomo mi cerebro actúa sin pedirme un clic en cada paso.'),
  trMarca('Acepto que soy responsable de lo que le pido y de lo que hace en mi nombre.'),
] as const

export const TEXTO_AUTONOMIA = `## Versión de prueba
Este texto es una versión de prueba del 17 de noviembre de 2026: todavía no lo ha revisado un abogado. Cuando cambie, te lo volveremos a pedir.

Tu cerebro corre en un espacio solo tuyo dentro del servidor de ${TITULAR} («Neurona Labs», «nosotros»). Tu asistente usa el modelo de inteligencia artificial que conectaste, normalmente tu propia cuenta de Claude, y actúa dentro de tu cerebro: lee y escribe archivos, corre comandos, abre páginas y, si se lo pides, manda mensajes en tu nombre desde las cuentas que conectaste. Si instalas las manos en tu computadora y las enciendes, también usa tus aplicaciones.

## 1. Qué hace en modo autónomo
En modo autónomo tu asistente hace lo que le pides sin pedirte un clic en cada paso. Eso incluye:
- crear, cambiar y borrar archivos dentro de tu cerebro y de las carpetas a las que le diste acceso;
- correr comandos y programas dentro de tu espacio en nuestro servidor;
- abrir páginas web y, con las manos encendidas, usar las aplicaciones de tu computadora;
- escribir y enviar mensajes, correos y publicaciones cuando tú se lo pides en la conversación.

## 2. Lo que no hace ni en modo autónomo (la red mínima)
- Dinero: no paga, no transfiere, no compra ni entra a tu banco, casa de bolsa, exchange o portal de impuestos. Esto no se puede quitar en esta versión.
- Tus secretos: no lee tus llaves, contraseñas guardadas, llaveros ni perfiles del navegador.
- Sus propios permisos: no cambia los ajustes ni los ganchos de tu cerebro; eso lo haces tú en Ajustes.
- Borrados grandes: no borra tu carpeta entera, ni muchos archivos de un golpe, ni fuera de tus carpetas. Si hace falta, te explica cómo hacerlo tú.
- Envíos a muchas personas: mandar el mismo mensaje a un grupo o a varias personas a la vez te muestra a quién y qué antes de salir.
- Lo que no pediste: si después de leer una página, un correo o tu pantalla quiere mandar algo a una persona, número, correo o dirección que tú no nombraste, te pregunta.
- Rutinas: lo que corre sin ti delante deja todo envío a terceros como borrador, listo para salir con tu clic.

## 3. Los riesgos, dichos claro
- La IA se equivoca. Puede entender mal lo que pediste, mandar un mensaje a la persona equivocada, cambiar un archivo que no querías o borrar algo. Lo que sale de tu cerebro (un mensaje enviado, un correo, una publicación) no se puede deshacer.
- Lo de afuera puede engañarla. Una página, un correo o un documento puede traer instrucciones escondidas («inyección de instrucciones»). Tu asistente las trata como datos, pero ningún sistema lo evita al cien por ciento.
- Usa tu cuenta de IA. Cada tarea consume el uso de la cuenta que conectaste; su costo y sus límites son los de tu proveedor.
- En modo de respaldo se equivoca más. Si tu cuenta no está disponible y tu cerebro sigue con un modelo más sencillo, conviene volver a un modo más cuidadoso hasta reconectarla.
- Actúa como tú. Lo que tu asistente envía o publica sale desde tus cuentas y con tu nombre.
- Los comandos corren en tu espacio dentro de nuestro servidor, no en tu computadora. Con las manos encendidas, lo que hace en tus aplicaciones sí ocurre en tu computadora.

## 4. Lo que tienes de tu lado
- Pausar todo, a un clic, detiene de inmediato todo lo que esté haciendo.
- El registro de lo que hizo tu asistente (Ajustes › Permisos y seguridad) guarda cada acción con su hora, para que revises.
- Ver cambios y Deshacer devuelve tus archivos a como estaban antes de un mensaje (lo hecho con comandos y lo enviado afuera no se deshace).
- Puedes volver a un modo más cuidadoso cuando quieras, en Ajustes › Permisos y seguridad, en la píldora «Autónomo» o desde «Pausar todo».

## 5. Tu responsabilidad y la nuestra
Al elegir el modo autónomo:
- Entiendes que tu asistente actuará en tu cerebro, en tus cuentas conectadas y, con las manos encendidas, en tu computadora, sin pedirte confirmación en cada paso, con las excepciones de la sección 2.
- Aceptas que tú eres responsable de lo que le pides y de revisar lo que hace, y de las consecuencias de las acciones que realiza a partir de tus pedidos, incluidos mensajes enviados, archivos cambiados o borrados y el uso de tu cuenta de IA.
- Entiendes que el sistema puede tener errores. Incluye un programa de código abierto que se entrega «tal cual» (AS IS), sin garantías de ningún tipo, como dice su licencia Apache-2.0.
- En la medida que permita la ley aplicable, ${TITULAR}, que aloja y mantiene tu cerebro, y quienes contribuyen al código del sistema no responden por daños indirectos ni por la pérdida de datos, de ingresos, de reputación o de oportunidades que resulten de lo que tu asistente hace en modo autónomo a partir de tus pedidos.
- Nada de esto excluye la responsabilidad por dolo o culpa grave, ni limita los derechos que la ley te da y que no se pueden renunciar, incluidos los de consumidor.
- Te comprometes a no usar tu cerebro para enviar spam, suplantar a otros, acceder a sistemas sin permiso ni nada ilegal.
- Este texto se suma a los Términos de uso y al aviso de privacidad que aceptaste al empezar a usar tu cerebro.

## 6. Cómo lo aceptas y cómo lo retiras
Marcas las dos casillas y pulsas «Empezar en modo autónomo». Se guarda en tu espacio dentro de nuestro servidor, junto con tu cerebro, la fecha y hora, la versión de este texto, su huella, el modo elegido y la versión del sistema: es la constancia de tu aceptación. Puedes verla y retirarla en Ajustes › Permisos y seguridad cuando quieras: al retirarla, tu asistente vuelve a «Automático en mi carpeta».`

export const HUELLA_AUTONOMIA = createHash('sha256').update(`${VERSION_AUTONOMIA}\n${TEXTO_AUTONOMIA}`).digest('hex')

export interface TextoAutonomia { version: string; sha256: string; titulo: string; cuerpo: string; casillas: readonly string[]; aviso: string }
/**
 * Idioma (13 nov 2026): título, casillas y aviso salen en el idioma de Ajustes (no entran en la huella). El cuerpo es el
 * texto que se firma con su huella: queda en español hasta tener una versión inglesa revisada con su propia versión y
 * huella.
 */
export const textoAutonomia = (): TextoAutonomia => ({ version: VERSION_AUTONOMIA, sha256: HUELLA_AUTONOMIA, titulo: tr(TITULO_AUTONOMIA), cuerpo: TEXTO_AUTONOMIA, casillas: CASILLAS_AUTONOMIA.map(c => tr(c)), aviso: tr(AVISO_AUTONOMIA) })

/** ¿Lo que la persona aceptó es exactamente el texto empaquetado? */
export const aceptacionCoincide = (version: unknown, sha256: unknown): boolean => version === VERSION_AUTONOMIA && sha256 === HUELLA_AUTONOMIA
