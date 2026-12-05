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
| Tú | **Llaves** (Keys) | La tarjeta «Mi Claude Code» (Pro o Max) con «En uso», «Probar conexión» e «Iniciar sesión con Claude» (Sign in with Claude); «Conectar con OpenRouter» (abre su navegador para entrar: ahí no se pega nada) y, más abajo, «Otras formas de conectar (pegar una llave)», donde se pega una llave que ya tiene |
| Tú | **Idioma** (Language) | Español o English: la app, las fechas, Nuri y su voz |
| Tú | **Voz** (Voice) | **Dictar** con su llave de Groq (gratis, de console.groq.com/keys). No es la voz en vivo |
| Tú | **Permisos y seguridad** (Permissions and security) | Los tres modos (CLAUDE.md, regla 6), las carpetas a las que entras, «Pausar todo», «Lo que hizo Nuri» y el tope de gasto |
| Tú | **Privacidad** (Privacy) | El aviso de privacidad, los términos y la licencia |
| Tú | Teléfono, Máquinas, Notificaciones, Apariencia, Sin filtro | Su Neurona en el celular, dónde corre, los avisos, el tema claro u oscuro y el modelo sin filtro |
| Neurona | Modelos, Panel, Atajos, Mejoras | Qué modelos salen en el chat, el panel, el teclado y las mejoras opcionales |
| Esta computadora | **Esta computadora** (This computer) | Encender **manos y ojos** (en inglés, «Computer use»): al encenderlo macOS le pide a «Neurona Manos» Accesibilidad y Grabación de pantalla, y ahí mismo se ve si ya los tiene («Permitido» / «Falta»), con «Dar permisos a Neurona Manos» y «Ya los di: comprobar» |
| Esta computadora | **Voz en vivo** (Live voice) | La llave de Gemini (de **Google AI Studio**, no de Google Cloud), el interruptor, «Oye Nuri» / «Hey Nuri» y el nombre para despertar |

Cuánto pregunta Nuri y «Pausar todo» también se ven en el botón del modelo, abajo, junto a donde escribe.

## Dónde viven sus llaves

- Todas sus llaves (OpenRouter, Claude por API, Groq, Gemini): en un archivo privado de la app, en esta computadora,
  que solo su usuario puede abrir. No están en su Neurona, ni en su memoria, ni en su respaldo, y tú no puedes leerlo.
- A la persona, la frase de «Sus llaves» de `CLAUDE.md`. Nunca «encriptada», «cifrada», «llavero» ni «bóveda», ni la
  ruta o el nombre del archivo, aunque un letrero de la app diga «llavero»: manda dónde se guarda de verdad.
- Con «Mi Claude Code» no hay llave: es su sesión de Claude, en su cuenta.
- Tú no lees su valor; solo sabes si existe. Se pone y se cambia en Ajustes. Si la pega en el chat, la da por
  quemada: la borra donde la creó, hace otra y la pone en Ajustes (la de Gemini en Voz en vivo; la
  de Groq en Voz; las demás en Llaves).

## Quitar Neurona o «borra todo lo que sabes de mí»

No la quitas tú ni con comandos. No se borra nada: todo (su Neurona, sus conversaciones, la app, las manos y la voz)
se mueve a una carpeta Neurona-respaldos dentro de su carpeta personal. A la persona: «tu carpeta de Neurona» y «una
carpeta Neurona-respaldos en tu carpeta personal», nunca una ruta ni el nombre de este manual. Si después quiere
borrar ese respaldo, lo manda ella a la papelera; tú no. Lo que ya se mandó a su cuenta de Claude o de Google se maneja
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
