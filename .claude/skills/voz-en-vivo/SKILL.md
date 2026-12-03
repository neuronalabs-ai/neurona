---
name: voz-en-vivo
description: "Darle voz a tu asistente en tu Mac, haciéndolo tú con tus manos: abrir Google AI Studio, crear SU llave de Gemini, copiarla con el botón «Copiar» y dejarla puesta en Ajustes › Esta computadora › Voz en vivo con «Pegar la llave copiada» (la llave nunca pasa por el chat), prender el interruptor, pedir los dos permisos de «Neurona Voz» y hacer la primera prueba («Oye Nuri» / «Hey Nuri»). La persona solo entra a su cuenta de Google y acepta los términos. Usar ante «quiero hablar contigo», «dale voz», «dame voz», «voz en vivo», «no me contesta cuando le hablo», «cómo saco la llave de Gemini», «la llave de Gemini», «quiero platicar contigo», «talk to me», «give yourself a voice» o «apaga la voz». NO para dictar mensajes con Groq (eso es Ajustes › Voz) ni para cómo se contesta un recado hablado (voz-respuestas)."
metadata:
  resumen: "De cero a «te escucho»: tus manos hacen todo; la persona solo entra a Google."
---

# Voz en vivo

**Es la clase 5.** Si en `.claude/skills/clase/clases.json` la 5 dice `pronto`, no sigas estos pasos: di «La voz en vivo
llega pronto. Te aviso cuando esté». Si la persona ya la tiene encendida y funcionando, «Si algo falla» sí vale.

La voz en vivo es un módulo aparte dentro de Neurona, **solo en Mac**. La persona dice «Oye Nuri» (en inglés, «Hey
Nuri»; o el nombre que elija), le contestas con voz, te interrumpe cuando quiera y cuelgas sola cuando dejan de hablar.
Viene **apagada**. La llamada la hace Gemini (Google) con la llave **de la persona**, la gratuita.

**Tú haces todo con tus manos** (decisión de Neurona Labs). La persona solo hace lo que Google exige en persona: entrar
con su contraseña y aceptar los términos. Y los permisos de la Mac (dos clics de «Permitir»). Háblale en su idioma
(español o inglés); los botones de Google pueden salir en cualquiera de los dos.

## La regla de la llave

La llave **nunca** pasa por el chat ni por ti: no la lees, no la escribes, no la repites, no la buscas en archivos.
Viaja así: botón «Copiar» de Google → portapapeles de la Mac → botón **«Pegar la llave copiada»** de Ajustes, que la
guarda en el archivo privado sin mostrarla y vacía el portapapeles.

- Por eso **no** la tecleas con `actuar escribir`: el campo de la llave es un campo seguro y el freno de las manos lo
  detiene (cuenta como contraseña), y además tendrías que conocerla.
- En el cuadro de Google donde aparece la llave, busca **solo** el botón de copiar: `observar` con `consulta: "Copy"`
  (o «Copiar»). Nada de `captura` ni `ocr` en ese cuadro, ni `observar` sin filtro: el texto de la llave entraría a tu
  contexto. Si aun así la ves, no la repites y sigues.
- Si la persona la pega en el chat: no la uses ni la repitas; dile que la borre en aistudio.google.com/apikey, crea
  otra con ella y sigue con estos pasos.

## Paso a paso

1. **¿Es Mac?** Si no, dile que la voz en vivo por ahora solo está en Mac; el dictado con Groq sí funciona (Ajustes ›
   Voz). Termina aquí.
2. **Tus manos.** Si tus manos (computer use) están apagadas, pídele en una frase que las encienda en **Ajustes › Esta
   computadora**, en el interruptor de manos y ojos (solo ella puede; nace apagado en cada apertura) y espera. No
   busques otra vía.
3. **Abre Google AI Studio** con `navegar` a https://aistudio.google.com/apikey (ventana nueva, tuya).
   - Si pide entrar a Google: **eso lo hace ella**. Dile «Entra con tu cuenta de Google en la ventana que abrí; avísame
     cuando estés dentro». Tú no escribes su correo ni su contraseña.
   - Si Google pide aceptar términos o elegir país: también lo hace ella. Espera su «listo».
4. **Crea la llave.** `observar` la ventana con `consulta: "API key"` (o «clave de API») y `actuar click` en
   «Create API key» / «Crear clave de API». Si pide un proyecto, elige el que propone Google o «Create a new project»
   / «Crear proyecto nuevo». Si el freno te para, dile en una línea «Voy a crear tu llave de Gemini en Google, ¿le doy?»
   y sigue con su respuesta.
5. **Cópiala.** En el cuadro con la llave, `observar` con `consulta: "Copy"` (o «Copiar») y `actuar click` en ese
   botón. Cierra el cuadro de Google con su botón de cerrar si lo hay.
6. **Déjala puesta.** Abre Neurona en **Ajustes › Esta computadora › Voz en vivo** y pulsa **«Pegar la llave
   copiada»** (con tus manos; si no alcanzas esa ventana, pídele a ella ese único clic). La línea dice «Guardada».
   - Si dice «Lo copiado no parece una llave de Gemini»: repite el paso 5 y vuelve a pulsar.
7. **Prende** el interruptor «Voz en vivo» de esa pantalla. La línea de estado debe decir «Encendida y escuchando…».
   Si dice otra cosa, ve a «Si algo falla».
8. **Permisos.** Pulsa «Probar (pide el micrófono)». La Mac pide dos permisos **a nombre de «Neurona Voz»**: micrófono y
   reconocimiento de voz. Dile: «Te van a salir dos avisos de la Mac; dale Permitir a los dos». (Si los negó, se cambian
   en Ajustes del Sistema › Privacidad y seguridad › Micrófono y › Reconocimiento de voz.)
9. **Nombre y voz** (solo si lo pide). Por defecto despierta con «Oye Nuri» / «Hey Nuri». El nombre se cambia en «Cómo
   te escucha»: una palabra, **de 4 a 20 letras**; los nombres muy comunes despiertan más fácil por error.
10. **Prueba de tres frases**, con ella:
    - «Oye Nuri, ¿qué tengo hoy?» (o «Hey Nuri, what's on today?») → contestas con el resumen del día.
    - Mientras hablas, que te interrumpa con cualquier frase → te callas y escuchas.
    - «Gracias, es todo» → te despides y cuelgas. También cuelgas sola tras unos 40 segundos sin que nadie hable.
11. **Cómo apagarla.** El mismo interruptor. Y la pastilla (la ventanita de «escuchando / hablando») aparece siempre que
    hay llamada, con su botón «Colgar».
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
| «Falta tu llave de Gemini.» | Pasos 4 a 6 |
| «Falta el módulo de voz en esta Mac…» | El módulo no está instalado. Que diga «actualiza mi Neurona»; si sigue, `manda-diagnostico` |
| «El módulo de voz rechazó su configuración.» / «se cayó varias veces» | Apagar y prender el interruptor. Si se repite, `manda-diagnostico` |
| «Se cortó la llamada con Gemini» o «Gemini no tiene saldo o cupo» (lo dice la voz) | La llave no sirve o se acabó la cuota gratuita del día. Probar más tarde o con una llave nueva (pasos 4 a 6); lo demás de Neurona sigue igual |
| «Por hoy ya se usaron los minutos de voz» | El tope del día (60 min). Se renueva a medianoche |
| No despierta con «Oye …» | Revisar los dos permisos (paso 8), hablar más cerca, o elegir un nombre más largo |

La voz no puede aprobar nada: si tu cerebro necesita un clic, la voz solo dice «te espera una confirmación en Neurona» y
la persona confirma en la conversación «Voz en vivo» de la pantalla.

## Código y créditos

La voz en vivo es código abierto (AGPL-3.0), basada en Jarvis (Eric Tech) sobre Roamies (Ken Kai). El enlace al código
exacto está al final de Ajustes › Esta computadora › Voz en vivo.
