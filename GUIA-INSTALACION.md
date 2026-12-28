# Instala Neurona con un solo mensaje

Neurona es tu cerebro artificial: un asistente que vive en tu computadora, recuerda lo tuyo, te ayuda con tu negocio y se
abre como cualquier app. Esta guía es para ti. Las instrucciones para tu Claude Code están en
[`neurona/GUION-INSTALAR.md`](neurona/GUION-INSTALAR.md): no tienes que leerlas, él las sigue solo.

> **Antes de pegar un mensaje así, revisa de dónde viene.** Le da órdenes a un asistente que puede usar tu
> computadora. Este te lo da Neurona Labs y apunta solo a `github.com/neuronalabs-ai/neurona`. Si alguien te pasa uno
> parecido con otra dirección, no lo pegues.

**Lo que necesitas:** una Mac con chip Apple (M1 o más nueva) y macOS 15 o más nuevo, internet y tu cuenta de Claude
Pro o Max (los planes de pago de Claude). Para saber qué Mac tienes: menú Apple › Acerca de esta Mac; junto a «Chip»
debe decir «Apple M…», y junto a «macOS», un número de versión 15 o mayor.

## Los cuatro pasos

1. **Abre Claude Code.** Si no lo tienes: descarga la app de Claude de
   [claude.ai/download](https://claude.ai/download), ábrela, entra con tu cuenta y pulsa la pestaña **Code**. Eso es
   Claude Code: no necesitas abrir una terminal. Si te pide una carpeta, elige tu carpeta personal.
2. **Pega este mensaje** y envíalo:

   ```text
   Instala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md
   ```

3. **Acepta lo que te pida.** Claude Code te pide permiso antes de cada comando que corre en tu Mac: bajar Neurona,
   comprobar su firma e instalarla. Si te ofrece «no volver a preguntar», vale solo para ese tipo de comando y te
   ahorra clics; puedes elegirlo porque ya revisaste que el mensaje es de Neurona Labs. Tu Mac puede mostrar su
   propia ventana («Instalar herramientas», son herramientas de Apple): acéptala. Cuando se abra tu navegador, entra
   a tu cuenta de Claude y pulsa **Autorizar**.
4. **Espera de 5 a 15 minutos** (si antes tu Mac tuvo que instalar las herramientas de Apple, súmale hasta 20).
   Claude Code instala lo que falte, comprueba que tu Neurona es la que firmó Neurona Labs, baja el programa ya listo
   para tu Mac y al final abre la app **Neurona**.

Solo te hace una pregunta si encuentra una carpeta donde ya trabajabas con Claude: si la copia o la unifica. Si
dudas, «copiar» no cambia nada de lo tuyo.

## Después de instalar

- **Abrir Neurona:** Launchpad o Spotlight, «Neurona». Cerrar la ventana no la apaga, y arranca sola al prender tu
  Mac. Si tu Mac te avisa que «node» se agregó a los ítems de inicio, es tu Neurona: déjalo así.
- **Habla con tu Neurona:** escríbele «buenos días».
- **La comunidad:** [comunidad.neuronalabs.ai](https://comunidad.neuronalabs.ai). Ahí están las clases paso a paso,
  skills para copiar y la gente a quien preguntar. Si todavía no tienes acceso, pídeselo a quien te entregó tu Neurona.
- **Que use tu Mac** (sus manos y sus ojos): en la app, pídele «enciende tus manos». Tu Mac te pide dos permisos una
  sola vez: Accesibilidad y Grabación de pantalla.
- **Hablarle en voz alta:** en la app, escríbele «dale voz a mi Neurona». Necesita sus manos encendidas: con ellas
  saca tu llave gratuita de Gemini y la deja en Ajustes; tú solo entras a tu cuenta de Google.

## Actualizar

Dile a Nuri en la app: «Nuri, clase 6». Comprueba la firma de la versión nueva, guarda una copia de cómo estaba, te
cuenta en pocas líneas qué trae y reinicia la app. Solo te pregunta algo si un archivo que tú editaste choca con uno
de la versión nueva. Si Nuri no abre, pega en Claude Code el mismo mensaje de instalación: también actualiza.

## Desinstalar o empezar desde cero

Pega en Claude Code `Desinstala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md`.
Se hace en Claude, no con Nuri. No se borra nada: tu Neurona, tus conversaciones, tu contraseña, tus llaves y la app
se mueven a la carpeta `Neurona-respaldos`, dentro de tu carpeta personal. Node, Python, Git y Claude Code se quedan.
Para volver a instalarla, pega el mensaje de instalación.

## Problemas comunes

| Lo que ves | Qué hacer |
|---|---|
| Claude Code dice que no puede abrir la página de `INSTALAR.md` o la resume | Pídele: «lee tu guion literal con `curl -fsSL https://raw.githubusercontent.com/neuronalabs-ai/neurona/main/neurona/GUION-INSTALAR.md`» |
| Te pide escribir comandos en una terminal | No hace falta: dile «corre tú los comandos, sigue INSTALAR.md» |
| Se abrió una ventana de Apple para instalar herramientas | Pulsa **Instalar** y espera (5 a 15 minutos); Claude Code sigue solo |
| Dice que tu Mac no sirve todavía | Neurona pide chip Apple y macOS 15 o más. Si solo te falta macOS, actualiza en Ajustes del Sistema › General › Actualización de software |
| Dice que ya hay otro cerebro artificial en tu Mac | No instales por otro camino: escríbelo en la comunidad y lo vemos contigo |
| Dice que la copia «no está firmada por Neurona Labs» | Detente y pégalo en la comunidad con el texto exacto. No instales por otro camino |
| Tu Neurona dice que no está conectada a un modelo | Ajustes › Llaves › **Iniciar sesión con Claude** (Pro o Max) |
| La app no abre | Pídele a Claude Code «abre Neurona»; si tampoco, «ábrela en el navegador» |
| Algo más | Copia el mensaje exacto del error y pégalo en la comunidad, o mándaselo a quien te entregó tu Neurona |

## Tu privacidad

Tu Neurona vive en tu computadora: tu memoria, tus notas y tus conversaciones son archivos tuyos, en tu computadora. Para pensar, Nuri le manda a tu cuenta de Claude lo que le escribes y lo que lee para ayudarte. Si usas el dictado, el audio va a Groq con tu llave; si usas la voz en vivo, va a Google con tu llave de Gemini. Si conectas tu correo y tu calendario, Nuri los lee y escribe en tu cuenta de Google. Tú decides qué conectas.
