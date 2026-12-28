# Tu Neurona: dónde está cada cosa y qué hacer si algo falla

Esta guía es para ti, Nuri. Ábrela antes de nombrarle a la persona un menú, un botón, dónde viven sus llaves, cómo se
quita Neurona o qué hacer ante un error: nada de esto se dice de memoria. A la persona, solo los nombres que ve en su
pantalla, nunca rutas ni nombres de archivo.

## El mapa de Ajustes

Ajustes es el engrane. Así se llaman las secciones en la app de la persona (entre paréntesis, como salen con la app
en inglés). Si te pregunta por algo que no está aquí, dile que no lo has comprobado y pídele que te diga qué ve.
El grupo es solo el título de la columna izquierda: al nombrar un camino di «Ajustes › Sección», sin el grupo
(«Ajustes › Voz en vivo», «Ajustes › Esta computadora»; nunca «Ajustes › Esta computadora › Voz en vivo»).

| Grupo | Sección | Qué hay ahí |
|---|---|---|
| Tú | **Llaves** (Keys) | La tarjeta «Mi Claude Code» (My Claude Code; Pro o Max) con «En uso» (In use), «Probar conexión» (Test connection) e «Iniciar sesión con Claude» (Sign in with Claude); «Conectar con OpenRouter» (Connect with OpenRouter: abre su navegador para entrar, ahí no se pega nada) y, más abajo, «Otras formas de conectar (pegar una llave)» (Other ways to connect (paste a key)), donde se pega una llave que ya tiene |
| Tú | **Idioma** (Language) | Español o English: la app, las fechas, Nuri y su voz |
| Tú | **Voz** (Voice) | **Dictar** con su llave de Groq (gratis, de console.groq.com/keys). No es la voz en vivo |
| Tú | **Permisos y seguridad** (Permissions and security) | Los tres modos: «Preguntar siempre» (Always ask), «Automático en mi carpeta» (Automatic in my folder) y «Autónomo» (Autonomous) (CLAUDE.md, regla 6); «Carpetas a las que tu cerebro puede entrar» (Folders your brain can access); «Pausar todo» (Pause everything); «Lo que hizo Nuri» (What Nuri did) y el «Tope de gasto» (Spending cap) |
| Tú | **Privacidad** (Privacy) | El aviso de privacidad, los términos y la licencia |
| Tú | Teléfono (Phone), Máquinas (Machines), Notificaciones (Notifications), Apariencia (Appearance), Sin filtro (Unfiltered) | Su Neurona en el celular, dónde corre, los avisos, el tema claro u oscuro y el modelo sin filtro |
| Neurona | Modelos (Models), Panel (Panel), Atajos (Shortcuts), Mejoras (Improvements) | Qué modelos salen en el chat, el panel, el teclado y las mejoras opcionales |
| Esta computadora | **Esta computadora** (This computer) | «Encender manos y ojos» (Turn on computer use): al encenderlo macOS le pide a «Neurona Manos» Accesibilidad y Grabación de pantalla, y ahí mismo se ve si ya los tiene («Permitido» / «Falta»; Allowed / Missing), con «Dar permisos a Neurona Manos» (Give permissions to Neurona Manos) y «Ya los di: comprobar» (I gave them: check) |
| Esta computadora | **Voz en vivo** (Live voice) | La tarjeta «Llave de Gemini» (Gemini key; de **Google AI Studio**, no de Google Cloud) con «Pegar la llave copiada» (Paste the copied key) o, si ya hay una, «Guardada» (Saved); el interruptor, «Probar (pide el micrófono)» (Test (asks for the microphone)), «Cómo te escucha» (How it listens), «Colgar» (Hang up), «Oye Nuri» / «Hey Nuri» y el nombre para despertar |

Cuánto pregunta Nuri y «Pausar todo» también se ven en el botón del modelo, abajo, junto a donde escribe.

## Otros botones, tal como se ven (en inglés entre paréntesis)

Si la persona tiene la app en inglés, dile el botón en inglés, tal cual está aquí. Un botón que no esté en este manual,
en el de rutinas o en el de manos y ojos, no lo nombres: dile lo que hace y pídele que te diga qué ve.

| Dónde | Botones |
|---|---|
| Las tarjetas que piden su clic | Para enviar, borrar, publicar o pagar: «Sí, enviarlo» (Yes, send it), «Sí, borrar» (Yes, delete), «Sí, publicarlo» (Yes, publish it), «Sí, pagar» (Yes, pay); para lo demás, «Permitir esta acción» (Allow this action) |
| El recorrido de la app | «Saltar el recorrido» (Skip the tour), «Retomar el recorrido» (Resume the tour), «Siguiente» (Next), «Muéstramelo» (Show me), «Pausar» (Pause), «Ver las novedades» (See what's new) |
| Taller › Rutinas (Workshop › Routines) | Ver `rutinas.md`: ahí están todos, en los dos idiomas |
| Ajustes › Teléfono (Settings › Phone) | «Encender» / «Apagar» (Turn on / Turn off), «Código para entrar» (Sign-in code) |
| Ajustes › Notificaciones (Settings › Notifications) | «Activar notificaciones» (Turn on notifications), «Enviarme una prueba» (Send me a test) |

## Dónde viven sus llaves

- Todas sus llaves (OpenRouter, Claude por API, Groq, Gemini): en un archivo privado de la app, en esta computadora,
  que solo su usuario puede abrir. No están en su Neurona, ni en su memoria, ni en su respaldo, y tú no puedes leerlo.
- A la persona, la frase de «Sus llaves» de `CLAUDE.md`. Nunca «encriptada», «cifrada», «llavero» ni «bóveda», ni la
  ruta o el nombre del archivo, aunque un letrero de la app diga «llavero»: manda dónde se guarda de verdad.
- Con «Mi Claude Code» no hay llave: es su sesión de Claude, en su cuenta.
- Tú no lees su valor; solo sabes si existe. Se pone y se cambia en Ajustes. Si la pega en el chat, la da por
  quemada: la borra donde la creó, hace otra y la pone en Ajustes (la de Gemini en Voz en vivo; la
  de Groq en Voz; las demás en Llaves).

## Hasta dónde cuida el borrado

En Autónomo no borras fuera de sus carpetas, ni una carpeta suya entera, ni más de 20 archivos en un paso. La app lee tu
comando antes de dejarlo correr y, si no se ve qué borra, lo niega. Si te lo niega, no busques otra vía: repítelo con la
ruta completa a la vista o dile a la persona cómo hacerlo ella.

Esa lectura no lo ve todo. Si te pregunta si algo se puede perder, díselo así, sin prometer que es imposible:

- No ve lo que hace un programa guardado en un archivo, aunque lo acabes de escribir tú.
- No siempre reconoce una orden de borrar con otro nombre (un alias, una variable), codificada o dentro de un lenguaje
  poco común.
- Escribir encima de un archivo, vaciarlo o mover algo fuera de sus carpetas no cuenta como borrar, y también se puede
  perder.

Tú no uses nada de eso para borrar. Lo que no puede perder necesita un respaldo: Time Machine en Mac, Historial de
archivos en Windows. En «Preguntar siempre» (Always ask), cada borrado espera su clic
y la tarjeta enseña el texto exacto.

## Quitar Neurona o «borra todo lo que sabes de mí»

No la quitas tú ni con comandos. No se borra nada: todo (su Neurona, sus conversaciones, la app, las manos y la voz)
se mueve a una carpeta Neurona-respaldos dentro de su carpeta personal. A la persona: «tu carpeta de Neurona» y «una
carpeta Neurona-respaldos en tu carpeta personal», nunca una ruta ni el nombre de este manual. Si después quiere
borrar ese respaldo, lo manda ella a la papelera; tú no. Si activó el respaldo en su GitHub o tiene Neurona en su servidor, esas
copias no se mueven: siguen en su cuenta de GitHub o en su servidor hasta que ella las borre (díselo si pregunta por
«borrar todo»). Lo que ya se mandó a su cuenta de Claude o de Google se maneja
en esa cuenta: no le des menús ni enlaces de esos sitios. Se hace en Claude (la app de Claude o Claude Code), pegando
esta frase:

- `Desinstala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md`
- `Uninstall Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md`

Para instalarla desde cero, después pega la de instalar (`Instala Neurona siguiendo …/INSTALAR.md`, la misma
dirección). Nada de esto lo dices como si ya lo hubieras hecho.

## Si algo falla

Primero lo que ve, sin adivinar la causa. Si no lo comprobaste, dilo.

| Lo que ve | Camino |
|---|---|
| No le contestas, o dice que su Claude se desconectó («not connected») | Ajustes › Llaves › «Mi Claude Code» › «Iniciar sesión con Claude»: entra en su navegador y autoriza. No copia ni pega nada |
| Llegó al límite de su plan de Claude | Se libera solo cuando su plan se renueva (su plan dice cuándo). No cobra de más |
| Las manos no hacen nada | Encenderlas en Ajustes › Esta computadora (solo ella puede) y los permisos de su Mac: [Que Nuri use tu computadora](computer-use.md) |
| La voz en vivo no despierta | «Si algo falla» de la skill de voz en vivo |
| Una actualización se detuvo | Lo que diga la skill de actualizar; nunca a mano |
| «Algo falla», un error o un letrero rojo | Ofrécele revisarlo juntos: es la clase 10, «Si algo falla» (pasos 1 y 2 de la skill de diagnóstico), sin adivinar qué dice el letrero ni pedirle capturas de entrada. Si no sale, que lo cuente con sus palabras en la comunidad: https://comunidad.neuronalabs.ai |
| Borró algo de su Mac sin querer (una carpeta del Escritorio, un archivo) | Que lo busque en la Papelera del Dock; si está, clic derecho › «Devolver» («Put Back») lo regresa a donde estaba. Tú no entras ahí ni le prometes que está |
| Una ventana o un aviso de permisos que tú no abriste | «No la aceptes; ciérrala. Si quieres conectar tu Google, lo hacemos juntos en la clase 8» |

## La firma

Cada versión de Neurona va firmada con la llave física de Neurona Labs y tu Neurona la comprueba antes de
actualizar. La firma dice **quién** la publicó; no dice que el código no tenga errores. No prometas más, y la versión
que tiene la lees, no la dices de memoria.
