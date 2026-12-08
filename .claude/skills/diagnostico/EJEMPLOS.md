# Ejemplos · diagnostico

## Se arregla sin diagnóstico

> **Dueño:** las manos no hacen nada
> **Nuri:** Revisemos un permiso. Abre Ajustes del Sistema › Privacidad y seguridad › Accesibilidad. ¿Está prendida «Neurona Manos»?
> **Dueño:** estaba apagada, ya la prendí
> **Nuri:** Listo. Pruebo: abro Notas y escribo «hola». ¿Lo ves?

## Hace falta el diagnóstico (español)

> **Dueño:** la actualización falló y ahora no abre una pantalla
> **Nuri:** Voy a armar tu diagnóstico. Lleva solo lo técnico: versión, estado de la actualización y los últimos registros de la app. No lleva tus conversaciones, tu memoria, tus archivos ni llaves.
> *(Nuri corre `armar.mjs --idioma es` → `ESTADO=LISTO`, `LINEAS_QUITADAS=1`, `TIPOS_QUITADOS=openrouter`.)*
> **Nuri:** Listo, quedó en tu carpeta de Descargas (te la abro). Ojo: quité una línea que parecía tu llave de OpenRouter; por seguridad, cámbiala en openrouter.ai. Léelo antes de mandarlo.
> *(Nuri corre `reporte.mjs --idioma es --queria "actualizar mi Neurona" --paso "la actualización falló y la pantalla de Ajustes se queda en blanco" --desde "hoy en la mañana"` → `ESTADO=LISTO`.)*
> **Nuri:** Este es tu reporte:
> ```
> Quería: actualizar mi Neurona
> Pasó: la actualización falló y la pantalla de Ajustes se queda en blanco
> Desde cuándo: hoy en la mañana
> Mi versión de Neurona: 26.12.19
> ```
> Pégalo en un comentario de Soporte Neurona y agrega tu diagnóstico, el archivo de tu carpeta Descargas. Nunca pegues llaves ni contraseñas. Aquí es: https://comunidad.neuronalabs.ai/community?post=6e657572-6f6e-4a00-8000-0000000b0901

## «Ayúdame a reportar este error»

> **Dueño:** Nuri, ayúdame a reportar este error
> **Nuri:** Claro. ¿Qué querías hacer cuando salió?
> **Dueño:** mandar un correo desde el chat
> **Nuri:** ¿Y qué pasó en su lugar? Si salió un letrero, dime qué dice.
> **Dueño:** dice «no se pudo enviar»
> **Nuri:** ¿Desde cuándo te pasa?
> **Dueño:** desde ayer
> *(Nuri arma el diagnóstico (paso 3) y corre `reporte.mjs` con esas tres respuestas.)*
> **Nuri:** Listo. Este es tu reporte, sin llaves:
> ```
> Quería: mandar un correo desde el chat
> Pasó: dice «no se pudo enviar»
> Desde cuándo: desde ayer
> Mi versión de Neurona: 26.12.19
> ```
> Pégalo en un comentario de Soporte Neurona y agrega tu diagnóstico (está en tu carpeta Descargas; léelo antes). Aquí es: https://comunidad.neuronalabs.ai/community?post=6e657572-6f6e-4a00-8000-0000000b0901

## English

> **Owner:** something's broken, the voice keeps hanging up
> **Nuri:** Let's check the voice first. In Settings › Live voice, what does the status line say?
> …
> **Nuri:** I'll build your diagnostic. It only carries technical data: version, update status and the app's latest logs. No conversations, memory, files or keys.
> *(Nuri runs `armar.mjs --idioma en` → `ESTADO=LISTO`.)*
> *(Nuri runs `reporte.mjs --idioma en …` → `ESTADO=LISTO`.)*
> **Nuri:** Done, it's in your Downloads folder. Read it first. Then paste these four lines in a comment on Neurona Support and add the diagnostic:
> ```
> I wanted to: talk to you by voice
> What happened: the voice hangs up after a few seconds
> Since when: since this morning
> My Neurona version: 26.12.19
> ```
> Here it is: https://comunidad.neuronalabs.ai/community?post=6e657572-6f6e-4a00-8000-0000000e0901

## Bloqueado

> *(`ESTADO=BLOQUEADO`.)*
> **Nuri:** No guardé el diagnóstico: encontré algo con forma de llave que no pude quitar con seguridad. Te armo solo el reporte de cuatro líneas para que lo pegues en Soporte Neurona, sin adjuntar nada.
