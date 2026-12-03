/**
 * El texto que la persona acepta para el modo «Autónomo» (0.2.15, 29 oct 2026; docs/builds/autonomia-alumno-2026-10-29).
 *
 * Fuente única: la app lo pide al daemon (`GET /permisos` › `texto`) y lo muestra tal cual; al aceptar manda la versión y
 * la huella, y el daemon solo registra la aceptación si coinciden con lo que tiene empaquetado (nadie acepta un texto que
 * no leyó). Cambiar una palabra sube `VERSION_AUTONOMIA`: quien tenga una versión anterior vuelve a «Automático en mi
 * carpeta» hasta que acepte la nueva.
 *
 * Edición LOCAL (N1, 26.12.5, 2 dic 2026): la versión del 17 nov describía un cerebro alojado en un servidor de Neurona
 * Labs LLC («los comandos corren en tu espacio dentro de nuestro servidor, no en tu computadora»). En la Neurona local es
 * al revés, y era justo el riesgo que se firmaba. Este texto describe la computadora de la persona y, por primera vez,
 * tiene cuerpo en inglés (Hannah lo firmaba sin poder leerlo). Las dos versiones entran en la misma huella: lo que se
 * lee en cualquiera de los dos idiomas es lo que se firma, y cambiar el idioma en Ajustes no pide aceptar otra vez. El
 * inglés dice que manda el español (igual que los textos legales de la bienvenida). Sigue siendo VERSIÓN DE PRUEBA, sin
 * revisión de abogado. Quien aceptó la del 17 nov vuelve a «Automático en mi carpeta» hasta aceptar esta.
 * El cuerpo no lleva el nombre del sistema ni el del asistente: así la marca (`mi-marca-pagina.ts`) no cambia en
 * pantalla ni una letra de lo que se firma con la huella.
 *
 * Formato: párrafos separados por línea en blanco; «## » subtítulo; «- » viñeta.
 */
import { createHash } from 'node:crypto'
import { idiomaActual, tr, trMarca } from '../i18n/tr.js'

export const VERSION_AUTONOMIA = 'autonomia-neurona-local-prueba-2026-12-02'
/** El inglés vive en en.json (título, casillas y aviso no entran en la huella). */
export const AVISO_AUTONOMIA = trMarca('Versión de prueba del 2 de diciembre de 2026, todavía sin revisión de abogado. Si cambia, te la volveremos a pedir.')

/** Quien publica el sistema (el mismo responsable de src/features/primer-arranque/textos/legales.ts). */
export const TITULAR = 'Neurona Labs LLC'

export const TITULO_AUTONOMIA = trMarca('Qué significa el modo autónomo')

/** Las dos casillas (clickwrap): nacen vacías; sin las dos, no se acepta. */
export const CASILLAS_AUTONOMIA = [
  trMarca('He leído esto y entiendo que en modo autónomo mi cerebro actúa sin pedirme un clic en cada paso.'),
  trMarca('Acepto que soy responsable de lo que le pido y de lo que hace en mi nombre.'),
] as const

export const TEXTO_AUTONOMIA = `## Versión de prueba
Este texto es una versión de prueba del 2 de diciembre de 2026: todavía no lo ha revisado un abogado. Cuando cambie, te lo volveremos a pedir.

Tu cerebro vive en tu computadora: tu memoria, tus notas y tus conversaciones son archivos tuyos, en tu computadora. Tu asistente usa el modelo de inteligencia artificial que conectaste, normalmente tu propia cuenta de Claude, y actúa en tu computadora: lee y escribe archivos, corre comandos, abre páginas y, si se lo pides, manda mensajes en tu nombre desde las cuentas que conectaste. Si enciendes las manos, también usa tus aplicaciones.

## 1. Qué hace en modo autónomo
En modo autónomo tu asistente hace lo que le pides sin pedirte un clic en cada paso. Eso incluye:
- crear, cambiar y borrar archivos dentro de tu cerebro y de las carpetas a las que le diste acceso;
- correr comandos y programas en tu computadora, con tu usuario;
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
- Todo ocurre en tu computadora. Los comandos corren en ella con tu usuario y lo que cambian, cambia de verdad; con las manos encendidas, también lo que hace en tus aplicaciones.

## 4. Lo que tienes de tu lado
- Pausar todo, a un clic, detiene de inmediato todo lo que esté haciendo.
- El registro de lo que hizo tu asistente (Ajustes › Permisos y seguridad) guarda cada acción con su hora, para que revises.
- Ver cambios y Deshacer devuelve tus archivos a como estaban antes de un mensaje (lo hecho con comandos y lo enviado afuera no se deshace).
- Puedes volver a un modo más cuidadoso cuando quieras, en Ajustes › Permisos y seguridad, en la píldora «Autónomo» o desde «Pausar todo».

## 5. Tu responsabilidad y la nuestra
Al elegir el modo autónomo:
- Entiendes que tu asistente actuará en tu computadora, en tu cerebro y en tus cuentas conectadas, sin pedirte confirmación en cada paso, con las excepciones de la sección 2.
- Aceptas que tú eres responsable de lo que le pides y de revisar lo que hace, y de las consecuencias de las acciones que realiza a partir de tus pedidos, incluidos mensajes enviados, archivos cambiados o borrados y el uso de tu cuenta de IA.
- Entiendes que el sistema puede tener errores. Incluye un programa de código abierto que se entrega «tal cual» (AS IS), sin garantías de ningún tipo, como dice su licencia Apache-2.0.
- En la medida que permita la ley aplicable, ${TITULAR} («Neurona Labs», «nosotros»), que publica el sistema, y quienes contribuyen a su código no responden por daños indirectos ni por la pérdida de datos, de ingresos, de reputación o de oportunidades que resulten de lo que tu asistente hace en modo autónomo a partir de tus pedidos.
- Nada de esto excluye la responsabilidad por dolo o culpa grave, ni limita los derechos que la ley te da y que no se pueden renunciar, incluidos los de consumidor.
- Te comprometes a no usar tu cerebro para enviar spam, suplantar a otros, acceder a sistemas sin permiso ni nada ilegal.
- Este texto se suma a los Términos de uso y al aviso de privacidad que aceptaste al empezar a usar tu cerebro.

## 6. Cómo lo aceptas y cómo lo retiras
Marcas las dos casillas y pulsas «Empezar en modo autónomo». Se guarda en tu computadora, junto con tu cerebro, la fecha y hora, la versión de este texto, su huella, el modo elegido y la versión del sistema: es la constancia de tu aceptación. Puedes verla y retirarla en Ajustes › Permisos y seguridad cuando quieras: al retirarla, tu asistente vuelve a «Automático en mi carpeta».`

/** El mismo texto en inglés: se firma junto con el español (misma huella) y dice que manda el español. */
export const TEXTO_AUTONOMIA_EN = `## Test version
This text is a test version from December 2, 2026: a lawyer has not reviewed it yet. When it changes, we will ask you to accept it again. It is a translation: if it differs from the Spanish version, the Spanish version governs.

Your brain lives on your computer: your memory, your notes and your conversations are your own files, on your computer. Your assistant uses the artificial intelligence model you connected, usually your own Claude account, and acts on your computer: it reads and writes files, runs commands, opens web pages and, if you ask it to, sends messages on your behalf from the accounts you connected. If you turn on the hands, it also uses your applications.

## 1. What it does in autonomous mode
In autonomous mode your assistant does what you ask without asking for your click at every step. That includes:
- creating, changing and deleting files inside your brain and in the folders you gave it access to;
- running commands and programs on your computer, as your user;
- opening web pages and, with the hands on, using the applications on your computer;
- writing and sending messages, emails and posts when you ask for it in the conversation.

## 2. What it does not do, even in autonomous mode (the minimum safety net)
- Money: it does not pay, transfer or buy, and it does not log into your bank, brokerage, exchange or tax portal. This cannot be removed in this version.
- Your secrets: it does not read your keys, saved passwords, keychains or browser profiles.
- Its own permissions: it does not change your brain's settings or hooks; you do that in Settings.
- Large deletions: it does not delete your whole folder, many files at once, or anything outside your folders. If that is needed, it explains how you can do it yourself.
- Sending to many people: sending the same message to a group or to several people at once shows you who and what before it goes out.
- What you did not ask for: if, after reading a page, an email or your screen, it wants to send something to a person, number, email or address you did not name, it asks you.
- Routines: whatever runs without you in front of it leaves every message to third parties as a draft, ready to go out with your click.

## 3. The risks, plainly
- AI makes mistakes. It can misunderstand what you asked, send a message to the wrong person, change a file you did not want changed or delete something. What leaves your brain (a sent message, an email, a post) cannot be undone.
- Outside content can trick it. A page, an email or a document can carry hidden instructions («prompt injection»). Your assistant treats them as data, but no system prevents this one hundred percent.
- It uses your AI account. Every task uses up the account you connected; its cost and limits are those of your provider.
- In backup mode it makes more mistakes. If your account is not available and your brain carries on with a simpler model, it is wise to go back to a more careful mode until you reconnect it.
- It acts as you. What your assistant sends or posts goes out from your accounts and under your name.
- Everything happens on your computer. Commands run on it as your user and what they change really changes; with the hands on, so does what it does in your applications.

## 4. What you have on your side
- Pause everything, one click away, immediately stops whatever it is doing.
- The log of what your assistant did (Settings › Permissions and security) keeps every action with its time, so you can review it.
- See changes and Undo bring your files back to how they were before a message (what was done with commands and what was sent out cannot be undone).
- You can go back to a more careful mode whenever you want, in Settings › Permissions and security, in the «Autonomous» pill or from «Pause everything».

## 5. Your responsibility and ours
By choosing autonomous mode:
- You understand that your assistant will act on your computer, in your brain and in your connected accounts, without asking for confirmation at every step, with the exceptions in section 2.
- You accept that you are responsible for what you ask of it and for reviewing what it does, and for the consequences of the actions it takes based on your requests, including messages sent, files changed or deleted and the use of your AI account.
- You understand that the system may have errors. It includes open-source software provided «as is», without warranties of any kind, as its Apache-2.0 license says.
- To the extent permitted by applicable law, ${TITULAR} («Neurona Labs», «we»), which publishes the system, and those who contribute to its code are not liable for indirect damages or for loss of data, income, reputation or opportunities resulting from what your assistant does in autonomous mode based on your requests.
- None of this excludes liability for intent or gross negligence, nor limits the rights the law gives you that cannot be waived, including consumer rights.
- You agree not to use your brain to send spam, impersonate others, access systems without permission or do anything illegal.
- This text adds to the Terms of use and the privacy notice you accepted when you started using your brain.

## 6. How you accept it and how you withdraw it
You tick both boxes and press «Start in Autonomous mode». The date and time, the version of this text, its fingerprint, the chosen mode and the system version are saved on your computer, together with your brain: that is the record of your acceptance. You can see it and withdraw it in Settings › Permissions and security whenever you want: when you withdraw it, your assistant goes back to «Automatic in my folder».`

/** La huella cubre la versión y los dos cuerpos: se firma lo mismo leyendo en español o en inglés. */
export const HUELLA_AUTONOMIA = createHash('sha256').update(`${VERSION_AUTONOMIA}\n${TEXTO_AUTONOMIA}\n\n${TEXTO_AUTONOMIA_EN}`).digest('hex')

export interface TextoAutonomia { version: string; sha256: string; titulo: string; cuerpo: string; casillas: readonly string[]; aviso: string }
/** Título, casillas, aviso y cuerpo salen en el idioma de Ajustes; la huella es la misma en los dos. */
export const textoAutonomia = (): TextoAutonomia => ({ version: VERSION_AUTONOMIA, sha256: HUELLA_AUTONOMIA, titulo: tr(TITULO_AUTONOMIA), cuerpo: idiomaActual() === 'en' ? TEXTO_AUTONOMIA_EN : TEXTO_AUTONOMIA, casillas: CASILLAS_AUTONOMIA.map(c => tr(c)), aviso: tr(AVISO_AUTONOMIA) })

/** ¿Lo que la persona aceptó es exactamente el texto empaquetado? */
export const aceptacionCoincide = (version: unknown, sha256: unknown): boolean => version === VERSION_AUTONOMIA && sha256 === HUELLA_AUTONOMIA
