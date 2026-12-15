/**
 * Textos legales del primer arranque: aviso de privacidad, términos de uso y licencia.
 *
 * Capa Neurona (A5, 2 dic 2026): versión LOCAL. La Neurona corre en la computadora del cliente; Neurona Labs no
 * recibe su contenido ni tiene una puerta a su máquina (el puente con el sitio del autor está apagado, capa 0005).
 * VERSIÓN DE PRUEBA: todavía no la revisa un abogado. Cada documento lo dice en su primera sección y AVISO_VERSION
 * lo dice arriba. Lo que aquí se promete tiene que ser verdad en la Neurona local antes de entregarla.
 * Al cambiar una palabra, sube VERSION_TEXTOS: la app volverá a pedir la aceptación (la prueba de la huella lo exige).
 *
 * Formato: párrafos separados por línea en blanco; una línea que empieza con «## » es un subtítulo y «- » una viñeta.
 */
import { trMarca } from '@/shared/i18n'

// 26.12.21 (14-dic, decisión del dueño: la bienvenida del autor): como la versión del autor del 7-dic, aceptar estos textos
// también acepta el modo Autónomo y enciende manos y ojos; los dos se apagan cuando quieras.
export const VERSION_TEXTOS = 'neurona-local-prueba-2026-12-14'
// 26.12.4: el inglés (aviso, resúmenes y los tres textos completos) vive en en.json; cada texto en inglés dice que manda
// el español. Cambiar una palabra aquí deja ese texto sin inglés: tradúcelo también (tests/edicion/ingles-26-12-4.test.ts).
export const AVISO_VERSION = trMarca('Versión de prueba del 14 de diciembre de 2026, todavía sin revisión de abogado. Si cambian, te los volvemos a pedir.')

/**
 * El responsable (LFPDPPP art. 15-I). Faltan dos datos que solo da el dueño de Neurona Labs: domicilio y correo de
 * privacidad. Vacíos, el aviso no los menciona y el contacto es el canal de atención. Llenarlos cambia el texto:
 * sube VERSION_TEXTOS.
 */
export const RESPONSABLE = {
  nombre: 'Neurona Labs LLC',
  domicilio: '',
  correo: '',
}

const CANAL = RESPONSABLE.correo || 'el correo o el chat con el que te atiende Neurona Labs'
const CONTACTO = RESPONSABLE.correo ? `escribiendo a ${CANAL}` : `escribiéndonos por ${CANAL}`
const ESCRIBENOS = RESPONSABLE.correo ? `escribe a ${CANAL}` : `escríbenos por ${CANAL}`
const PRUEBA = `## Versión de prueba
Este texto es una versión de prueba: todavía no lo revisa un abogado y va a cambiar. Cuando cambie, te mostramos la versión nueva y te pedimos aceptarla antes de seguir.`

export interface DocumentoLegal { id: 'privacidad' | 'terminos' | 'licencia'; titulo: string; resumen: string; cuerpo: string }

export const PRIVACIDAD: DocumentoLegal = {
  id: 'privacidad',
  titulo: trMarca('Aviso de privacidad'),
  resumen: trMarca('Tu Neurona vive en tu computadora. Nosotros no recibimos lo que guardas en ella.'),
  cuerpo: `${PRUEBA}

## Quién es responsable
${RESPONSABLE.nombre}${RESPONSABLE.domicilio ? `, con domicilio en ${RESPONSABLE.domicilio}` : ''} («Neurona Labs», «nosotros»), es responsable de los datos personales que tú nos das al escribirnos, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (publicada en el Diario Oficial de la Federación el 20 de marzo de 2025).

## Lo que se queda contigo
Tu Neurona corre en tu computadora. Tus conversaciones, tu memoria, tus archivos, tus lienzos, tu configuración, el registro de lo que hizo tu asistente y tu aceptación del modo autónomo se guardan ahí. Nosotros no los recibimos ni tenemos acceso a ellos: no hay una puerta de Neurona Labs a tu computadora.

Tus llaves de acceso a servicios de IA (por ejemplo OpenRouter) se guardan en tu computadora, en un lugar privado de la app, y solo se usan para hablar con esos proveedores en tu nombre. Tu sesión de Claude es tuya y se queda en tu computadora.

## Lo que tú mandas a otros proveedores
Cuando hablas con tu asistente, el texto de cada turno y lo que tu asistente lee para responderte viajan al proveedor del modelo de IA que conectaste (por ejemplo Anthropic, con tu propia cuenta de Claude), bajo los términos de ese proveedor. Tus rutinas usan el proveedor que les configures, con tu llave. Mientras computer use está encendido (macOS y Windows; viene encendido desde el inicio), también las capturas de tu pantalla que tu asistente necesita: lo que esté a la vista puede ir en ellas. Tu memoria de la noche, una rutina que viene activa, manda cada madrugada lo que escribiste en el chat ese día (con las llaves tapadas) al proveedor de tus rutinas, con tu llave; la pausas en Taller › Rutinas.

Lo mismo con los servicios tuyos que conectes (tu correo, tu calendario, tu repositorio de respaldo): la información viaja a esas cuentas, bajo sus términos. Ese envío lo haces tú con tus cuentas; nosotros no lo vemos ni lo recibimos.

## Lo que sí nos llega
Nada automático. Tu Neurona no nos manda tus datos ni señales de uso.

Para actualizarse, tu computadora baja la versión nueva de nuestro repositorio público en GitHub; como en toda conexión por internet, GitHub recibe la dirección IP y la hora de cada descarga.

Si nos escribes para pedir ayuda, recibimos lo que tú nos mandes: tu nombre, tu forma de contacto, tu mensaje y, si decides enviarlo, un diagnóstico que tú revisas antes (versión, registros de errores, sin llaves).

## Datos de otras personas
Si guardas en tu Neurona datos de tus clientes o de otras personas, el responsable de esos datos ante la ley eres tú. Tu Neurona no nos los envía.

## Datos sensibles
No te pedimos datos sensibles (salud, religión, opiniones políticas, vida sexual, origen étnico). Si los guardas en tu Neurona, lo decides tú y eres su responsable. No los incluyas en lo que nos mandes para pedir ayuda.

## Para qué los usamos
Finalidades necesarias: atenderte cuando nos escribes, resolver la falla que nos reportes y avisarte de versiones nuevas o de arreglos de seguridad.

Finalidades secundarias: ninguna. No usamos tus datos para publicidad, no los vendemos y no entrenamos modelos con ellos. Si un día quisiéramos usarlos para algo distinto, te pediríamos tu consentimiento antes.

## Con quién se comparten
No transferimos tus datos a terceros. Los tratan por cuenta nuestra los proveedores que usamos para atenderte (correo y mensajería), cuyos servidores pueden estar fuera de México. Solo los entregaríamos a una autoridad que lo ordene conforme a la ley.

## Cómo limitar su uso
No escribirnos es la primera opción: tu Neurona funciona completa sin mandarnos nada. Puedes desconectar en cualquier momento tu cuenta de Claude, tus llaves, tu correo y tu calendario, y apagar las manos.

## Tus derechos y cómo revocar tu consentimiento
Puedes pedir el acceso, la rectificación o la cancelación de tus datos, oponerte a su tratamiento o revocar tu consentimiento ${CONTACTO}. Dinos tu nombre, la forma de contacto con la que nos escribiste, el derecho que quieres ejercer y sobre qué datos. Te respondemos en un máximo de 20 días hábiles y, si procede, lo hacemos efectivo en los 15 días hábiles siguientes. Es gratis. Si no estás conforme con la respuesta, puedes acudir a la Secretaría Anticorrupción y Buen Gobierno.

## Conservación y seguridad
Guardamos lo que nos mandas para pedir ayuda mientras la atendemos y hasta 12 meses después; después se borra. Conservamos solo lo que la ley obligue a conservar. Lo guardamos con acceso restringido. Si ocurre una vulneración de seguridad que afecte de forma significativa tus derechos, te avisamos de inmediato.

## Cambios a este aviso
Si cambia, te mostramos la versión nueva y te pedimos aceptarla antes de seguir. La versión que aceptaste está siempre en Ajustes › Privacidad.`,
}

export const TERMINOS: DocumentoLegal = {
  id: 'terminos',
  titulo: trMarca('Términos de uso'),
  resumen: trMarca('Tú controlas a tus agentes y eres responsable de lo que autorizas.'),
  cuerpo: `${PRUEBA}

## Quién te da Neurona
Neurona es software que publica ${RESPONSABLE.nombre} («Neurona Labs», «nosotros»). Estos términos regulan el uso de la app. Si firmaste una propuesta o un contrato con nosotros, en lo que ese documento regule manda ese documento.

## Quién puede usarlo
Debes ser mayor de edad y poder obligarte legalmente. Si lo usas para una empresa, aceptas estos términos también en su nombre.

## El servicio
Neurona se instala y corre en tu computadora. Te permite trabajar con agentes de IA («tu asistente») que leen y escriben en la carpeta de tu Neurona, trabajan contigo en el chat y, en macOS y Windows, operan tu computadora (viene encendido; lo apagas cuando quieras). Las versiones nuevas llegan firmadas por Neurona Labs y solo se instalan cuando tú lo pides.

## Tu cuenta de IA y tus costos
Tu asistente trabaja con el modelo de IA que conectes, normalmente tu propia cuenta de Claude, y tus rutinas con la llave que tú pongas. Eres responsable de su costo, de cuidar tu acceso y de cumplir los términos de cada proveedor.

## La IA se equivoca
Tu asistente puede dar información incorrecta o incompleta. Revisa lo importante antes de usarlo, sobre todo en temas legales, fiscales, médicos o financieros.

## Agentes y computer use
Los agentes actúan en tu computadora. Tu asistente empieza en modo «Autónomo»: actúa sin pedirte un clic en cada paso. Lo aceptas al aceptar estos textos, junto con el texto propio del modo Autónomo que ves en esta misma pantalla, y queda un registro que puedes retirar. Si prefieres que te pregunte más, cámbialo cuando quieras a «Preguntar siempre» o «Automático en mi carpeta» (te pide confirmar con un clic antes de enviar, pagar, borrar o publicar y antes de lo que sale de tu computadora). Usar el modo Autónomo es decisión tuya y corre bajo tu riesgo. En cualquier nivel, tu asistente no mueve dinero ni entra a tu banco, no toca tus llaves ni contraseñas y no borra en masa. Tú decides qué autorizas y eres responsable de ello.

Computer use (que un agente mire tu pantalla, haga clic y escriba en tus apps) existe en macOS y Windows, no en Linux. Viene encendido desde el inicio, para que tu asistente pueda operar tus apps sin que tengas que configurar nada más; al aceptar estos textos en una Mac, macOS te pide los permisos de Accesibilidad y Grabación de pantalla (si no los das ahí, los das en Ajustes › Esta computadora con «Dar permisos a Neurona Manos»). Lo apagas cuando quieras en Ajustes › Esta computadora, y en los modos que no son «Autónomo» se apaga cada vez que cierras la app; el agente nunca puede encenderlo por su cuenta. Mientras está encendido, el agente toma capturas de tu pantalla que se envían al proveedor del modelo. No lo uses con tu banco, pagos, impuestos ni cripto: el sistema bloquea esos sitios, pero ningún bloqueo es perfecto.

## Datos de otras personas
Si en tu Neurona tratas datos de tus clientes o de otras personas, tú eres su responsable: cumple la ley de protección de datos que te aplique y avísales cómo los usas.

## Usos prohibidos
No uses Neurona para enviar spam, suplantar a otras personas, extraer datos contra los términos de terceros, acceder sin autorización a sistemas o cuentas, vigilar a otras personas ni para nada ilegal.

## Lo tuyo es tuyo
Lo que guardas en tu Neurona y lo que tu asistente genera para ti es tuyo y se queda en tu computadora. Respalda tu información importante.

## Sin garantía de resultados
Neurona se entrega sin garantía de resultados ni de que funcione sin errores. No garantizamos ingresos, ahorros ni resultados de negocio.

## Limitación de responsabilidad
En la medida que la ley aplicable lo permita, no respondemos por daños indirectos, pérdida de datos, de ingresos o de ganancias, ni por las consecuencias de lo que tus agentes hacen a partir de tus pedidos. Nada de esto limita nuestra responsabilidad por dolo o culpa grave, ni los derechos que la ley te da y que no se pueden renunciar, incluidos los de la Ley Federal de Protección al Consumidor si eres consumidor.

## Cambios a estos términos
Si cambian, te mostramos la versión nueva y te pedimos aceptarla antes de seguir. Nada cambia para ti sin tu aceptación.

## Ley aplicable y contacto
La ley aplicable y los tribunales se fijarán en la versión definitiva de estos términos. Mientras tanto conservas todos los derechos que la ley de tu país te da y que no se pueden renunciar; si eres consumidor en México, los de la Ley Federal de Protección al Consumidor, y puedes acudir a la Procuraduría Federal del Consumidor.

Dudas, aclaraciones y reportes de fallas de seguridad: ${ESCRIBENOS}.`,
}

export const LICENCIA: DocumentoLegal = {
  id: 'licencia',
  titulo: trMarca('Licencia'),
  resumen: trMarca('Incluye software de código abierto (Apache-2.0) con su propia licencia. La marca Neurona no va incluida.'),
  cuerpo: `${PRUEBA}

## Software de código abierto
Neurona se construye sobre software de código abierto. Incluye una versión modificada de un programa publicado bajo la licencia Apache License 2.0. La copia de esa licencia, los avisos de copyright de sus autores y el aviso de los cambios viajan con el sistema (archivo LICENSE, archivo NOTICE y el historial del repositorio, que muestra cada archivo modificado). Los demás componentes de terceros conservan sus propias licencias.

Esas licencias te dan sus derechos (usar, copiar, modificar y distribuir ese software en sus términos) aunque estos textos digan otra cosa.

## Tu derecho de uso
Puedes usar Neurona en tus computadoras para tu propio trabajo y el de tu negocio.

## Marca
Neurona y sus logotipos son signos distintivos de ${RESPONSABLE.nombre}; la licencia del código no los incluye. Las marcas de terceros son de sus dueños.

## Sin garantía del software de terceros
Como dice la Apache-2.0 (secciones 7 y 8), ese software se entrega «tal cual», sin garantías, y quienes lo escriben no responden por daños derivados de su uso, salvo lo que la ley aplicable no permita excluir. Lo que Neurona Labs se obliga a hacer por ti está en los términos de uso y en tu contrato, si lo tienes.`,
}

export const DOCUMENTOS_LEGALES: readonly DocumentoLegal[] = [PRIVACIDAD, TERMINOS, LICENCIA]
