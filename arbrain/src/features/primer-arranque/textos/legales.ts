/**
 * Textos legales del primer arranque: aviso de privacidad, términos de uso y licencia.
 *
 * Capa de entrega de Neurona Labs (17 nov 2026). VERSIÓN DE PRUEBA: todavía no la revisa un abogado. Sirve para el
 * primer cerebro alojado, sin cobro. Cada documento lo dice en su primera sección y AVISO_VERSION lo dice arriba.
 * Lo que aquí se promete tiene que ser verdad en el servidor antes del primer cliente (lista en entrega/README.md).
 * Al cambiar una palabra, sube VERSION_TEXTOS: la app volverá a pedir la aceptación (la prueba de la huella lo exige).
 *
 * Formato: párrafos separados por línea en blanco; una línea que empieza con «## » es un subtítulo y «- » una viñeta.
 */
import { trMarca } from '@/shared/i18n'

export const VERSION_TEXTOS = 'neurona-prueba-2026-11-17'
// Sin trMarca: estos textos nuevos aún no tienen inglés. En inglés sale el español, que es el que manda.
export const AVISO_VERSION = 'Versión de prueba del 17 de noviembre de 2026, todavía sin revisión de abogado. Si cambian, te los volvemos a pedir.'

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
  resumen: 'Tu cerebro vive en un espacio solo tuyo dentro de nuestro servidor. No leemos su contenido sin tu permiso.',
  cuerpo: `${PRUEBA}

## Quién es responsable
${RESPONSABLE.nombre}${RESPONSABLE.domicilio ? `, con domicilio en ${RESPONSABLE.domicilio}` : ''} («Neurona Labs», «nosotros»), es responsable de los datos personales que nos das para darte el servicio, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (publicada en el Diario Oficial de la Federación el 20 de marzo de 2025).

## Dos papeles distintos
Somos responsables de los datos de tu cuenta: los que usamos para darte de alta, atenderte y mantener tu cerebro funcionando.

Somos encargados de lo que tú guardas en tu cerebro: tus conversaciones, tu memoria, tus archivos y los datos de tus clientes o de otras personas. De esos datos el responsable eres tú. Los guardamos solo para darte el servicio y no los usamos para nada nuestro.

## Los datos de tu cuenta
- tu nombre, tu correo, tu plan y tu zona horaria;
- quién te recomendó, si alguien lo hizo, y tu código para recomendar;
- si tu plan tiene costo, tus pagos (los datos de tu tarjeta los recibe la pasarela de pago, no nosotros);
- el estado técnico de tu cerebro: si está encendido, su versión, cuánta memoria y disco usa y las fechas de tus entradas y de tus respaldos.
Vemos el estado de tu cerebro, no su contenido.

## Dónde vive tu cerebro
Tu cerebro corre en un servidor que operamos, en un espacio separado solo para ti. Ese servidor lo renta Neurona Labs a un proveedor de alojamiento y está fuera de México. Ahí se guardan tus conversaciones, tu memoria, tus archivos, tu configuración y el registro de lo que hizo tu asistente.

Nadie de Neurona Labs entra al contenido de tu cerebro sin tu permiso expreso para una ayuda concreta, y cada entrada queda anotada. Hacemos copias de respaldo de tu cerebro para poder recuperarlo si algo falla.

Si conectas tu cuenta de Claude, tu sesión se guarda solo dentro de tu espacio: no la copiamos, no entra a los respaldos y no guardamos tu contraseña.

## Lo que tú mandas a otros proveedores
Cuando hablas con tu asistente, el texto de cada turno y lo que tu asistente lee para responderte viajan al proveedor del modelo de IA que esté conectado (por ejemplo Anthropic, con tu propia cuenta), bajo los términos de ese proveedor. Si tu cuenta no está disponible y tu cerebro entra en modo de respaldo, viajan al proveedor del modelo de respaldo; tu asistente te lo dice.

Si instalas las manos en tu computadora y las enciendes, también viajan las capturas de tu pantalla que tu asistente necesita: lo que esté a la vista puede ir en ellas.

Lo mismo con los servicios tuyos que conectes (tu correo, tu calendario): la información viaja a esas cuentas, bajo sus términos.

## Datos de otras personas
Si guardas en tu cerebro datos de tus clientes o de otras personas, el responsable de esos datos ante la ley eres tú y nosotros somos tu encargado. El contrato de encargado se entrega con la versión definitiva de estos textos; mientras tanto vale lo que dice este aviso.

## Datos sensibles
No te pedimos datos sensibles (salud, religión, opiniones políticas, vida sexual, origen étnico). Si los guardas en tu cerebro, lo decides tú y eres su responsable.

## Para qué los usamos
Finalidades necesarias: crear y mantener tu cerebro, darte entrada, atenderte, cobrar si tu plan tiene costo, reconocer a quien te recomendó, proteger el servicio y cumplir la ley.

Finalidades secundarias: ninguna. No usamos tus datos para publicidad, no los vendemos y no entrenamos modelos con el contenido de tu cerebro. Si un día quisiéramos usarlos para algo distinto, te pediríamos tu consentimiento antes.

## Con quién se comparten
No transferimos tus datos a terceros. Los tratan por cuenta nuestra los proveedores que usamos para operar el servicio (alojamiento, entrada y correo, y pagos si tu plan tiene costo), cuyos servidores pueden estar fuera de México. Solo los entregaríamos a una autoridad que lo ordene conforme a la ley.

## Cómo limitar su uso
Puedes desconectar en cualquier momento tu cuenta de Claude, tu correo y tu calendario, y apagar las manos. También puedes pedirnos pausar tu cerebro o darte de baja.

## Tus derechos y cómo revocar tu consentimiento
Puedes pedir el acceso, la rectificación o la cancelación de tus datos, oponerte a su tratamiento o revocar tu consentimiento ${CONTACTO}. Dinos tu nombre, el correo con el que entras, el derecho que quieres ejercer y sobre qué datos. Te respondemos en un máximo de 20 días hábiles y, si procede, lo hacemos efectivo en los 15 días hábiles siguientes. Es gratis. Si no estás conforme con la respuesta, puedes acudir a la Secretaría Anticorrupción y Buen Gobierno.

## Conservación y baja
Guardamos los datos de tu cuenta y tu cerebro mientras tengas el servicio. Si te das de baja, puedes descargar tu información durante 30 días; después borramos tu espacio, y tus respaldos se borran al vencer su plazo. Conservamos solo lo que la ley obligue a conservar.

## Seguridad
La conexión viaja cifrada (HTTPS), la entrada es solo con tu correo y un código, y cada cliente tiene su espacio separado. Si ocurre una vulneración de seguridad que afecte de forma significativa tus derechos, te avisamos de inmediato.

## Cambios a este aviso
Si cambia, te mostramos la versión nueva y te pedimos aceptarla antes de seguir. La versión que aceptaste está siempre en Ajustes › Privacidad.`,
}

export const TERMINOS: DocumentoLegal = {
  id: 'terminos',
  titulo: trMarca('Términos de uso'),
  resumen: trMarca('Tú controlas a tus agentes y eres responsable de lo que autorizas.'),
  cuerpo: `${PRUEBA}

## Quién te da el servicio
El servicio te lo da ${RESPONSABLE.nombre} («Neurona Labs», «nosotros»). Estos términos regulan el uso de tu cerebro. Si firmaste una propuesta o un contrato con nosotros, en lo que ese documento regule manda ese documento.

## Quién puede usarlo
Debes ser mayor de edad y poder obligarte legalmente. Si lo usas para una empresa, aceptas estos términos también en su nombre.

## El servicio
Neurona Labs instala y mantiene tu cerebro: un sistema con agentes de IA («tu asistente») que corre en un espacio solo tuyo dentro de nuestro servidor. Tu asistente lee y escribe en la carpeta de tu cerebro, trabaja contigo en el chat y, si tú instalas y enciendes las manos, opera tu computadora.

## Tu cuenta de IA y tus costos
Tu asistente trabaja con el modelo de IA que conectes, normalmente tu propia cuenta de Claude. Eres responsable de su costo, de cuidar tu acceso y de cumplir los términos de ese proveedor. Si tu cuenta no está disponible, tu cerebro puede seguir en modo de respaldo con un modelo más sencillo: tu asistente te lo dice, y en ese modo no conviene tomar decisiones importantes.

## La IA se equivoca
Tu asistente puede dar información incorrecta o incompleta. Revisa lo importante antes de usarlo, sobre todo en temas legales, fiscales, médicos o financieros.

## Agentes y computer use
Los agentes actúan en tu cerebro y, con las manos, en tu computadora. Tú eliges cuánto te preguntan antes de actuar: «Preguntar siempre», «Automático en mi carpeta» (te pide confirmar con un clic antes de enviar, pagar, borrar o publicar y antes de lo que sale de tu cerebro) o «Autónomo», que actúa sin pedirte un clic en cada paso y que aceptas aparte, con su propio texto, sus dos casillas y un registro que puedes retirar. En cualquier nivel, tu asistente no mueve dinero ni entra a tu banco, no toca tus llaves ni contraseñas y no borra en masa. Tú decides qué autorizas y eres responsable de ello.

Computer use (que un agente mire tu pantalla, haga clic y escriba en tus apps) existe en macOS y Windows, no en Linux. Viene apagado y se apaga cada vez que cierras la app (en «Autónomo» queda como lo dejaste); solo tú lo enciendes. Con un cerebro alojado en nuestro servidor, esto aplica solo si instalas las manos en tu computadora. Mientras está encendido, el agente toma capturas de tu pantalla que se envían al proveedor del modelo. No lo uses con tu banco, pagos, impuestos ni cripto: el sistema bloquea esos sitios, pero ningún bloqueo es perfecto.

## Datos de otras personas
Si en tu cerebro tratas datos de tus clientes o de otras personas, tú eres su responsable: cumple la ley de protección de datos que te aplique y avísales cómo los usas.

## Usos prohibidos
No uses tu cerebro para enviar spam, suplantar a otras personas, extraer datos contra los términos de terceros, acceder sin autorización a sistemas o cuentas, vigilar a otras personas ni para nada ilegal.

## Precio
Si tu plan tiene costo, el precio y la forma de pago son los que aceptaste al contratarlo. En esta versión de prueba puede no haber cobro.

## Lo tuyo es tuyo
Lo que guardas en tu cerebro y lo que tu asistente genera para ti es tuyo. Puedes pedir una copia cuando quieras.

## Disponibilidad
Esta versión de prueba no promete un nivel de disponibilidad. Cuidamos que tu cerebro esté encendido y respaldado, pero puede haber pausas por mantenimiento, y los proveedores externos (modelos de IA, alojamiento, tus cuentas conectadas) pueden fallar sin que dependa de nosotros.

## Baja
Puedes darte de baja cuando quieras ${CONTACTO}. Tienes 30 días para descargar tu información; después borramos tu espacio. Podemos pausar o terminar el servicio si se usa para algo prohibido por estos términos, avisándote antes siempre que se pueda.

## Sin garantía de resultados
Prestamos el servicio con cuidado profesional, pero no garantizamos ingresos, ahorros ni resultados de negocio, ni que funcione sin errores.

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
  resumen: 'Usas tu cerebro mientras tengas el servicio. Incluye software de código abierto (Apache-2.0) con su propia licencia.',
  cuerpo: `${PRUEBA}

## Tu derecho de uso
Mientras tengas el servicio, puedes usar tu cerebro para tu propio trabajo y el de tu negocio. Este derecho no es exclusivo y no te permite revender el servicio, salvo que tu contrato lo diga.

## Software de código abierto
Tu cerebro se construye sobre software de código abierto. Incluye una versión modificada de un programa publicado bajo la licencia Apache License 2.0. La copia de esa licencia, los avisos de copyright de sus autores y la lista de los archivos que cambiamos viajan con el sistema (archivo LICENSE.txt, archivo NOTICE y lista de archivos modificados). Los demás componentes de terceros conservan sus propias licencias.

Esas licencias te dan sus derechos aunque estos textos o tu contrato digan otra cosa.

## Marca
Neurona y sus logotipos son signos distintivos de ${RESPONSABLE.nombre}. Las marcas de terceros son de sus dueños.

## Sin garantía del software de terceros
Como dice la Apache-2.0 (secciones 7 y 8), ese software se entrega «tal cual», sin garantías, y quienes lo escriben no responden por daños derivados de su uso, salvo lo que la ley aplicable no permita excluir. Lo que Neurona Labs se obliga a hacer por ti está en los términos de uso y en tu contrato.`,
}

export const DOCUMENTOS_LEGALES: readonly DocumentoLegal[] = [PRIVACIDAD, TERMINOS, LICENCIA]
