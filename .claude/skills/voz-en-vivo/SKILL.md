---
name: voz-en-vivo
description: "Darle voz a tu asistente en tu Mac: con tus manos, abrir Google AI Studio, pulsar «Create API key» y «Copiar» (sin leer la llave) y pulsar «Pegar la llave copiada» en Ajustes › Voz en vivo; si no se puede, abrir las dos pantallas y guiar a la persona en tres clics. La llave nunca pasa por el chat. Luego prender el interruptor, pedir los dos permisos de «Neurona Voz» y hacer la primera prueba («Oye Nuri» / «Hey Nuri»). Usar ante «quiero hablar contigo», «dale voz», «dame voz», «voz en vivo», «no me contesta cuando le hablo», «cómo saco la llave de Gemini», «consigue mi llave de Gemini», «la llave de Gemini», «quiero platicar contigo», «talk to me», «give yourself a voice» o «apaga la voz». NO para dictar mensajes con Groq (eso es Ajustes › Voz) ni para cómo se contesta un recado hablado (voz-respuestas)."
metadata:
  resumen: "De cero a «te escucho»: con mis manos saco tu llave de Gemini; si no puedo, te guío en tres clics."
---

# Voz en vivo

**Es la clase 5, y está lista:** la app ya trae Ajustes › Voz en vivo. Nunca digas que la voz en
vivo «llega pronto» ni ofrezcas otra vía en su lugar: guíala con estos pasos. Si te piden «consigue mi llave de Gemini
y déjala en Ajustes», eso son los pasos 2 a 6.

La voz en vivo es un módulo aparte dentro de Neurona, **solo en Mac**. La persona dice «Oye Nuri» (en inglés, «Hey
Nuri»; o el nombre que elija), le contestas con voz, te interrumpe cuando quiera y cuelgas sola cuando dejan de hablar.
Viene **apagada**. La llamada la hace Gemini (Google) con la llave **de la persona**, la gratuita. Comprobado en el
código (dilo así, no «no lo he comprobado»): «Oye Nuri» y «Hey Nuri» despiertan las dos; mientras espera esa frase, la
escucha es dentro de la Mac y ese audio no sale; desde que la dice, la llamada va a Google.

**Plan A, con tus manos:** tú pulsas los tres botones de la llave («Create API key», «Copiar» y «Pegar la llave
copiada»), sin leerla nunca. La persona solo entra a Google con su contraseña, acepta los términos y da los permisos de
la Mac (dos «Permitir»). **Antes de ofrecerlo, compruébalo** (paso 2): manos encendidas y la herramienta `permisos`
sin nada en FALTA. Si falta algo, no digas «yo pulso los botones»: dile qué falta o ve al plan B. Su Chrome abierto no
lo impide: `navegar` abre una ventana aparte de Chrome (nunca le pidas cerrarlo ni instalar una extensión). **Plan B:** si tus manos están apagadas, si algo falla o si no puedes
pulsar esos botones, abre (o dile dónde están) Google AI Studio y Ajustes › Voz en vivo, y guíala
en esos mismos tres clics. Los dos planes llevan al mismo sitio; nunca digas que esto «llega pronto». Háblale en su idioma
(español o inglés); los botones de Google pueden salir en cualquiera de los dos.

## La regla de la llave

La llave **nunca** pasa por el chat ni por ti: no la lees, no la escribes, no la repites, no la buscas en archivos.
Viaja así: botón «Copiar» de Google → portapapeles de la Mac → botón **«Pegar la llave copiada»** de Ajustes, que la
guarda en el archivo privado sin mostrarla y vacía el portapapeles. Pulsar esos dos botones no es escribir la llave:
es lo único que haces con ella.

- **No** la tecleas con `actuar escribir` (el campo seguro y el freno de las manos lo detienen, y tendrías que
  conocerla).

- En el cuadro de Google donde aparece la llave, busca **solo** el botón de copiar: `observar` con `consulta: "Copy"`
  (o «Copiar»). Nada de `captura`, `ocr` ni `observar` sin filtro en ese cuadro: el texto entraría a tu contexto. Si aun así la ves, no la repites y sigues.
- Si la persona la pega en el chat: no la uses ni la repitas; dile que la borre en aistudio.google.com/apikey, crea
  otra y sigue con estos pasos.

## Paso a paso

**A la persona son 4 pasos**, siempre los mismos: (1) la llave, en tres clics; (2) encender la voz; (3) los permisos de
la Mac, si no los dio en la bienvenida; (4) la prueba de tres frases. Di «Son 4 pasos», nunca la cuenta de esta lista
(que es tu guion por dentro), y no cambies el número entre una vez y otra.

**Qué necesita a la mano:** su cuenta de Google. Dilo así: «tu cuenta de Google (la contraseña la escribes tú en la
página de Google, nunca en este chat)». Nunca «tu cuenta de Google y tu contraseña» a secas.

**El aviso de la llave gratuita (dilo siempre, una vez, antes de abrir Google en el paso 3):** «Con la llave gratuita,
Google puede revisar lo que se dice en tus llamadas de voz. Si vas a hablar de datos de pacientes o de clientes, pásala
antes a de pago en tu cuenta de Google.» En inglés: «With the free key, Google may review what is said on your voice
calls. If you are going to talk about patient or client data, switch it to a paid key in your Google account first.»
Dilo tal cual, sin asustar y sin prometer nada más. Pasarla a de pago lo decide y lo hace ella en su cuenta de Google;
tú no pones tarjetas ni aceptas cobros. Si elige seguir con la gratuita, sigue con los pasos.

1. **¿Es Mac?** Si no, dile que la voz en vivo por ahora solo está en Mac; el dictado con Groq sí funciona (Ajustes ›
   Voz). Termina aquí.
2. **¿Ya hay llave?** En Neurona, Ajustes › Voz en vivo, la tarjeta «Llave de Gemini» (Gemini key): si dice
   «Guardada» (Saved), ya hay llave y saltas al paso 7; si enseña «Pegar la llave copiada» (Paste the copied key), no
   la hay. No lo juzgues por la línea de estado: con la voz apagada dice «Está apagada.» («It's off.») haya llave o no. Si tus manos están apagadas, pídele en una frase que las encienda en Ajustes ›
   Esta computadora (solo ella puede; fuera de Autónomo se apagan al cerrar la app) para el plan A, o sigue con el plan B. Con las
   manos encendidas, llama a `permisos` (solo lee; nunca abras Configuración del Sistema para esto): si dice FALTA,
   pídele que pulse «Dar permisos a Neurona Manos» (Give permissions to Neurona Manos) en Ajustes › Esta computadora, o sigue con el plan B. Ofrece «yo
   pulso los botones» solo cuando las dos cosas estén bien.
3. **Abre Google AI Studio** en https://aistudio.google.com/apikey: con manos, `navegar` (ventana nueva, tuya; si su
   Chrome ya está abierto, es una ventana aparte de Chrome con el perfil de las manos y sus pestañas no se tocan); sin
   manos, dale el enlace para que lo abra.
   - Si pide entrar a Google, aceptar términos o elegir país: **eso lo hace ella**. «Entra con tu cuenta de Google en
     la ventana que abrí; avísame cuando estés dentro». Tú no escribes su correo ni su contraseña. En la ventana aparte
     casi siempre lo pedirá (ese perfil no tiene sus sesiones): es normal, no es un error.
4. **Clic 1, «Create API key»** / «Crear clave de API». Plan A: `observar` con `consulta: "API key"` y `actuar click`.
   Plan B: lo pulsa ella. Si pide un proyecto, el que propone Google o «Create a new project» / «Crear proyecto nuevo».
   Si el freno te para, dile «Voy a crear tu llave de Gemini en Google, ¿le doy?» y sigue con su respuesta.
5. **Clic 2, «Copiar»** / «Copy», en el cuadro donde aparece la llave. Plan A: `observar` con `consulta: "Copy"` y
   `actuar click` en ese botón, sin leer nada más. Plan B: lo pulsa ella. Luego se cierra ese cuadro.
6. **Clic 3, «Pegar la llave copiada»** (Paste the copied key), en Neurona › Ajustes › Voz en vivo. Plan A: con tus manos
   (si no alcanzas esa ventana, pídele a ella ese único clic). Plan B: lo pulsa ella. **Compruébalo tú:** la tarjeta «Llave de Gemini» dice ahora «Guardada» (Saved) (con manos, míralo con `observar`
   de esa ventana; sin manos, pregúntale qué dice).
   - Si dice «Lo copiado no parece una llave de Gemini»: repite el clic 2 y el 3.
7. **Prende** el interruptor «Voz en vivo» (Live voice) de esa pantalla. La línea de estado debe decir «Encendida y
   escuchando…».
   Si dice otra cosa, ve a «Si algo falla».
8. **Permisos.** Si en el paso «Permisos» de la bienvenida ya le dio el micrófono a «Neurona Voz», no salen avisos: sigue. Si no, pulsa «Probar (pide el micrófono)» (Test (asks for the microphone)). La Mac pide dos permisos **a nombre de «Neurona Voz»**: micrófono y
   reconocimiento de voz. Dile: «Te van a salir dos avisos de la Mac; dale Permitir a los dos». (Si los negó, se cambian
   en Ajustes del Sistema › Privacidad y seguridad › Micrófono y › Reconocimiento de voz.)
9. **Nombre y voz** (solo si lo pide). Por defecto despierta con «Oye Nuri» / «Hey Nuri». El nombre se cambia en «Cómo
   te escucha» (How it listens): una palabra, **de 4 a 20 letras**; los nombres muy comunes despiertan más fácil por error.
10. **Prueba de tres frases**, con ella:
    - «Oye Nuri, ¿qué tengo hoy?» (o «Hey Nuri, what's on today?») → contestas con el resumen del día.
    - Mientras hablas, que te interrumpa con cualquier frase → te callas y escuchas.
    - «Gracias, es todo» → te despides y cuelgas. También cuelgas sola tras unos 40 segundos sin que nadie hable.
11. **Cómo apagarla.** El mismo interruptor. Y la pastilla (la ventanita de «escuchando / hablando») aparece siempre que
    hay llamada, con su botón «Colgar» (Hang up).
12. Cierra la ventana de Google que abriste.

Con la voz en vivo prendida, la voz propia de la pantalla Live (el «en vivo» manos libres) se apaga sola, para que no
peleen por el micrófono. Al apagar la voz en vivo vuelve.

## Tope de minutos

Para que la cuenta de Google no se dispare, cada llamada dura como máximo **15 minutos** y el día suma como máximo
**60**. Al llegar, cuelga y lo avisa en la pastilla; con el día agotado, «Oye Nuri» avisa y no abre hasta mañana. Si
pregunta, díselo así.

## Si algo falla

| Lo que dice la línea de estado | Qué hacer |
|---|---|
| «Falta tu llave de Gemini.» (Your Gemini key is missing.), con la voz encendida | Pasos 4 a 6 |
| «Falta el módulo de voz en esta Mac…» | El módulo no está instalado. Que diga «actualiza mi Neurona»; si sigue, `manda-diagnostico` |
| «El módulo de voz rechazó su configuración.» / «se cayó varias veces» | Apagar y prender el interruptor. Si se repite, `manda-diagnostico` |
| «Se cortó la llamada con Gemini» o «Gemini no tiene saldo o cupo» (lo dice la voz) | La llave no sirve o se acabó la cuota gratuita del día. Probar más tarde o con una llave nueva (pasos 4 a 6); lo demás de Neurona sigue igual |
| «Por hoy ya se usaron los minutos de voz» | El tope del día (60 min). Se renueva a medianoche |
| No despierta con «Oye …» | Revisar los dos permisos (paso 8), hablar más cerca, o elegir un nombre más largo |

La voz no puede aprobar nada: si tu cerebro necesita un clic, la voz solo dice «te espera una confirmación en Neurona» y
la persona confirma en la conversación «Voz en vivo» de la pantalla.

## Código y créditos

La voz en vivo es código abierto (AGPL-3.0), basada en Jarvis (Eric Tech) sobre Roamies (Ken Kai). El enlace al código
exacto está al final de Ajustes › Voz en vivo.
