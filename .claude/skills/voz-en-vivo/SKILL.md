---
name: voz-en-vivo
description: "Darle voz a tu asistente en tu Mac: guiar a la persona, paso a paso, a sacar SU llave de Gemini en Google AI Studio, pegarla en Ajustes › Esta computadora › Voz en vivo, prender el interruptor, dar los dos permisos de «Neurona Voz» y hacer la primera prueba («Oye Neurona»). Usar ante «quiero hablar contigo», «dale voz», «dame voz», «voz en vivo», «no me contesta cuando le hablo», «cómo saco la llave de Gemini», «la llave de Gemini», «quiero platicar contigo» o «apaga la voz». NO para dictar mensajes con Groq (eso es Ajustes › Voz) ni para cómo se contesta un recado hablado (voz-respuestas)."
metadata:
  resumen: "De cero a «te escucho» en menos de 15 minutos, con tu propia llave de Gemini."
---

# Voz en vivo

La voz en vivo es un módulo aparte dentro de Neurona, **solo en Mac**. Dices «Oye Neurona» (o el nombre que elijas), te
contesta con voz, la interrumpes cuando quieras y cuelga sola cuando dejan de hablar. Viene **apagada**: mientras esté
apagada no corre nada y no se usa el micrófono. La llamada la hace Gemini (Google) con la llave **de la persona**.

## Antes de empezar, dilo en tres líneas

1. Usa **su** cuenta de Google y **su** llave. Neurona no le cobra nada por la voz.
2. Mientras la llamada está abierta, su voz, el resumen de su día y tus respuestas viajan a Google. «Oye Neurona» (el oído
   que espera su nombre) corre dentro de la Mac y no manda nada a internet.
3. Lo delicado (pagar, borrar, mandar algo a otra persona) **siempre** se confirma en la pantalla, nunca por voz.

Si la persona trabaja con datos de pacientes o de terceros muy sensibles, dile que no use la voz en vivo para eso.

## Paso a paso

1. **¿Es Mac?** Si no, dile que la voz en vivo por ahora solo está en Mac; el dictado con Groq sí funciona (Ajustes › Voz).
2. **Abre la página de llaves de Google** en su navegador: https://aistudio.google.com/apikey. Que entre con su cuenta de
   Google (la que quiera usar para esto).
3. **Crear la llave.** Si las manos están encendidas, puedes llevarlo hasta el botón «Create API key» / «Crear clave de
   API». **El clic lo da la persona**, nunca tú. Si le pide elegir un proyecto, que acepte el que propone Google o cree
   uno llamado «Neurona».
4. **Gratis o de pago.** Por ahora vale la llave **gratuita** (decisión de Neurona Labs). Avísale en una frase: con la
   llave gratuita, Google puede usar lo que se dice en la llamada para mejorar sus productos; si eso le importa, que
   active la facturación en Google y le ponga **tope de gasto**. La tarjeta, si la pone, la pone ella.
5. **Copiar y pegar en el lugar correcto.** Que copie la llave y la pegue en **Ajustes › Esta computadora › Voz en vivo ›
   Llave de Gemini**, y pulse «Guardar». Es un campo que no la muestra.
   - **Nunca en el chat.** Si la pega en el chat: no la uses ni la repitas, pídele que la borre en Google
     (aistudio.google.com/apikey › borrar esa llave), que cree otra y que la pegue en Ajustes.
   - Tú nunca ves la llave ni la pides. Tampoco la buscas en archivos.
6. **Prender.** En esa misma pantalla, el interruptor «Voz en vivo». La línea de estado debe decir «Encendida y
   escuchando…». Si dice otra cosa, ve a «Si algo falla».
7. **Permisos.** Que pulse «Probar (pide el micrófono)». La Mac pide dos permisos **a nombre de «Neurona Voz»**:
   micrófono y reconocimiento de voz. Que permita los dos. (Si los negó, se cambian en Ajustes del Sistema › Privacidad y
   seguridad › Micrófono y › Reconocimiento de voz.)
8. **Nombre y voz.** Por defecto despierta con «Oye Neurona». Puede cambiar el nombre (una palabra, de 3 a 20 letras) y la
   voz en «Cómo te escucha». Los nombres cortos o muy comunes despiertan más fácil por error.
9. **Prueba de tres frases**, con la persona:
   - «Oye Neurona, ¿qué tengo hoy?» → contesta con el resumen del día.
   - Mientras habla, interrúmpela con cualquier frase → se calla y escucha.
   - «Gracias, es todo» → se despide y cuelga. También cuelga sola tras unos 40 segundos sin que nadie hable.
10. **Cómo apagarla.** El mismo interruptor. Y la pastilla (la ventanita de «escuchando / hablando») aparece siempre que
    el micrófono está abierto hacia Google, con su botón «Colgar».

## Si algo falla

| Lo que dice la línea de estado | Qué hacer |
|---|---|
| «Falta tu llave de Gemini.» | Volver al paso 5 |
| «Falta el módulo de voz en esta Mac…» | El módulo no está instalado. Que diga «actualiza mi Neurona»; si sigue, que pida ayuda en la comunidad con el diagnóstico (sin llaves) |
| «El módulo de voz rechazó su configuración.» / «se cayó varias veces» | Apagar y prender el interruptor. Si se repite, pedir ayuda en la comunidad |
| «Se cortó la llamada con Gemini» (lo dice la voz) | La llave no sirve, se acabó la cuota gratuita o Google cambió el modelo. Probar con una llave nueva; lo demás de Neurona sigue igual |
| No despierta con «Oye …» | Revisar los dos permisos (paso 7), hablar más cerca, o elegir un nombre más largo |

La voz no puede aprobar nada: si tu cerebro necesita un clic, la voz solo dice «te espera una confirmación en Neurona»
y la persona confirma en la conversación «Voz en vivo» de la pantalla.

## Código y créditos

La voz en vivo es código abierto (AGPL-3.0), basada en Jarvis (Eric Tech) sobre Roamies (Ken Kai). El enlace al código
exacto está al final de Ajustes › Esta computadora › Voz en vivo.
