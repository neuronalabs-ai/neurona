# Instala Neurona con un solo mensaje

Neurona es tu cerebro artificial: un asistente que vive en tu Mac, recuerda lo tuyo, te ayuda con tu negocio y se
abre como cualquier app. Esta guía es para ti. Las instrucciones para tu Claude Code están en
[`INSTALAR.md`](INSTALAR.md): no tienes que leerlas, él las sigue solo.

**Lo que necesitas:** una Mac con chip Apple (M1 o más nueva) y macOS 15 o más nuevo, internet y tu cuenta de Claude
Pro o Max.

## Los cuatro pasos

1. **Abre Claude Code.** Si no lo tienes: descarga la app de Claude de
   [claude.ai/download](https://claude.ai/download), ábrela, entra con tu cuenta y pulsa la pestaña **Code**. Eso es
   Claude Code: no necesitas abrir una terminal. Si te pide una carpeta, elige tu carpeta personal.
2. **Pega este mensaje** y envíalo:

   ```text
   Instala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md
   ```

3. **Acepta lo que te pida.** Claude Code te pide permiso para correr comandos (si te ofrece «no volver a preguntar»,
   elígelo) y tu Mac puede mostrar su propia ventana («Instalar herramientas»): acéptala. Cuando se abra tu
   navegador, entra a tu cuenta de Claude y pulsa **Autorizar**.
4. **Espera de 5 a 15 minutos.** Claude Code instala lo que falte, comprueba que tu Neurona es la que firmó Neurona
   Labs, baja el programa ya listo para tu Mac y al final abre la app **Neurona**.

Solo te hace una pregunta si encuentra una carpeta donde ya trabajabas con Claude: si la copia o la unifica. Si
dudas, «copiar» no cambia nada de lo tuyo.

> **Antes de pegar un mensaje así, revisa de dónde viene.** Le da órdenes a un asistente que puede usar tu
> computadora. Este te lo da Neurona Labs y apunta solo a `github.com/neuronalabs-ai/neurona`. Si alguien te pasa uno
> parecido con otra dirección, no lo pegues.

## Después de instalar

- **Abrir Neurona:** Launchpad o Spotlight, «Neurona». Cerrar la ventana no la apaga, y arranca sola al prender tu
  Mac. Si tu Mac te avisa que «node» se agregó a los ítems de inicio, es tu Neurona: déjalo así.
- **Habla con tu Neurona:** escríbele «buenos días».
- **La comunidad:** [comunidad.neuronalabs.ai](https://comunidad.neuronalabs.ai). Ahí están las guías paso a paso,
  skills para copiar y la gente a quien preguntar. Si todavía no tienes acceso, pídeselo a quien te entregó tu Neurona.
- **Que use tu Mac** (sus manos y sus ojos): en la app, pídele «enciende tus manos». Tu Mac te pide dos permisos una
  sola vez: Accesibilidad y Grabación de pantalla.
- **Hablarle en voz alta:** en la app, escríbele «dale voz a mi Neurona». Te guía para sacar tu llave gratuita de
  Gemini, que pegas tú en Ajustes.
- **Tu respaldo:** al terminar, Claude Code te ofrece guardar tu Neurona en un repositorio privado de tu GitHub.

## Actualizar

Pega el mismo mensaje de instalación. Comprueba la firma de la versión nueva, guarda lo tuyo en una rama de respaldo,
te cuenta en pocas líneas qué trae y reinicia la app. Solo te pregunta algo si un archivo que tú editaste choca con
uno de la versión nueva.

## Desinstalar o empezar desde cero

Pega `Desinstala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md`. No borra nada:
mueve tu Neurona, tus conversaciones, tu contraseña, tus llaves y la app a una carpeta de respaldos dentro de tu
carpeta personal. Node, Python, Git y Claude Code se quedan. Para volver a instalarla, pega el mensaje de instalación.

## Problemas comunes

| Lo que ves | Qué hacer |
|---|---|
| Claude Code dice que no puede abrir la página de `INSTALAR.md` o la resume | Pídele: «léelo literal con `curl -fsSL https://raw.githubusercontent.com/neuronalabs-ai/neurona/main/INSTALAR.md`» |
| Te pide escribir comandos en una terminal | No hace falta: dile «corre tú los comandos, sigue INSTALAR.md» |
| Se abrió una ventana de Apple para instalar herramientas | Pulsa **Instalar** y espera (5 a 15 minutos); Claude Code sigue solo |
| Dice que tu Mac no sirve todavía | Neurona pide chip Apple y macOS 15 o más. Si solo te falta macOS, actualiza en Ajustes del Sistema › General › Actualización de software |
| Dice que ya hay otro cerebro artificial en tu Mac | No instales por otro camino: escríbelo en la comunidad y lo vemos contigo |
| Dice que la copia «no está firmada por Neurona Labs» | Detente y pégalo en la comunidad con el texto exacto. No instales por otro camino |
| Tu Neurona dice que no está conectada a un modelo | Ajustes › Llaves › **Iniciar sesión con Claude** (Pro o Max) |
| La app no abre | Pídele a Claude Code «abre Neurona»; si tampoco, «ábrela en el navegador» |
| Algo más | Copia el mensaje exacto del error y pégalo en la comunidad, o mándaselo a quien te entregó tu Neurona |

## Privacidad en cinco líneas

1. Tu Neurona, tus conversaciones y tus archivos viven en tu Mac; nadie más tiene acceso.
2. Lo que le escribes a tu Neurona viaja solo al modelo que tú elegiste: tu Claude Code con tu cuenta.
3. Neurona nunca pide, ve ni guarda las credenciales de tu cuenta de Claude: el inicio de sesión es el de Anthropic.
4. Neurona solo escucha dentro de tu Mac (`127.0.0.1`): no abre puertas a internet ni túneles.
5. Si enciendes la voz, durante cada llamada viajan a Google, con tu llave, lo que hablas, el resumen de tu día y las
   respuestas de tu Neurona. Fuera de la llamada, nada.
