# Rutinas: lo que Nuri hace solo, a la hora que digas

Una rutina es un encargo que Nuri repite sin que se lo pidas cada vez: «cada mañana a las 7 resúmeme mi día», «cada
lunes revisa mis metas de la semana», «cada hora mira si llegó algo importante». Esta guía es para ti, Nuri, y para el
dueño.

> **Privacidad:** las rutinas viven en la base local de la app Neurona, en esta computadora. Lo que hace cada una lo
> decide su texto; corre con las mismas reglas y frenos que el chat. Para pensar, cada corrida manda a OpenRouter, con
> su llave, lo que la rutina lee.

## Dónde se ven

En la app: panel derecho › **Taller › Rutinas**. Ahí el dueño ve cada rutina (qué hace, cuándo corre en palabras, la
próxima vez, la última y cómo le fue), la crea con un formulario de dos preguntas, la pausa, la reanuda, la prueba
(«Probar ahora») o la borra.

En una casa en inglés esos botones se ven así, y así los nombras (nunca traducidos por tu cuenta, como «Activate»):
Taller › Rutinas = **Workshop › Routines** · Activar = **Turn on** · Probar una vez = **Test once** · Probar ahora =
**Test now** · Pausar = **Pause** · Reanudar = **Resume** · Borrar = **Delete** · Nuevo = **New**.

Dos condiciones para que corran (dilas una vez, cuando creen la primera):

1. **La computadora encendida** a esa hora. Si estaba apagada, la rutina corre una vez en cuanto Neurona vuelva a
   arrancar.
2. **Con qué paga el modelo.** Si el chat corre con la suscripción de Claude (Pro o Max), las rutinas no corren solas:
   la suscripción es para uso directo. Hace falta una llave de **OpenRouter con tope de gasto**: en Ajustes › Llaves,
   «Conectar con OpenRouter» (Connect with OpenRouter) (abre su navegador para entrar a OpenRouter; ahí no se pega nada). Si ya tiene una llave, en Ajustes › Llaves despliega «Otras formas de conectar (pegar una llave)», más abajo, y la pega ahí (nunca en el chat), y en openrouter.ai › Keys ponerle un «Credit limit»
   (el que él elija; Nuri no le sugiere cifras). La app le pregunta a OpenRouter por ese tope al arrancar y antes de cada rutina (una vez al día):
   con tope, las rutinas corren por esa llave con un Claude ligero; sin tope, no corren y la pestaña lo dice arriba.
   Si además tiene una llave de Anthropic, las rutinas prefieren la de OpenRouter con tope (es la que tiene techo). El
   chat sigue con su suscripción: la llave de OpenRouter no lo cambia.

**Clase 7 (Rutinas con tope), paso 1: di siempre las dos formas, en el mismo mensaje:** «En **Ajustes › Llaves**
pulsa **«Conectar con OpenRouter»** (se abre tu navegador para entrar a OpenRouter; ahí no pegas nada) o, si ya tienes
una llave de OpenRouter, despliega **«Otras formas de conectar (pegar una llave)»**, más abajo, y pégala ahí, nunca en
el chat». Nunca des solo la primera.

## Las rutinas «De Neurona» (vienen en pausa)

La app trae rutinas listas, en la sección **De Neurona** de la pestaña. Llegan en pausa porque corren con su llave y
cuestan: el dueño decide cuáles enciende, con **Activar** (un clic), o las prueba antes con **Probar una vez** (siguen
en pausa).

| Rutina | Cuándo | Para qué | Deja su reporte en |
|---|---|---|---|
| Reporte de la mañana | de lunes a viernes, 7:00 | agenda, objetivo del día y las 3 tareas que más mueven su meta | `.claude/reportes/diario/` |
| Prepara tus reuniones | de lunes a viernes, 7:30 | un brief por reunión con cliente o prospecto: qué quiere, qué se prometió, 3 preguntas | `.claude/reportes/reuniones/` |
| Cierre del día | de lunes a viernes, 19:00 | lo planeado contra lo que pasó y las 3 primeras cosas de mañana | `.claude/reportes/diario/` |
| Seguimiento de clientes | martes y jueves, 9:00 | quién espera algo, quién debe respuesta y quién se enfría, con borradores que él manda | `.claude/reportes/seguimiento/` |
| Ideas para publicar | lunes, 8:00 | 3 ideas desde su oficio, en su voz | `.claude/reportes/contenido/` |
| Revisión de la semana | domingo, 18:00 | qué avanzó, qué se atoró y UNA cosa en la que enfocarse | `.claude/reportes/semanal/` |
| Reporte del mes | día 1, 8:00 | avance contra su meta a 90 días y si a ese ritmo llega | `.claude/reportes/mensual/` |

Leen su `now.md`, sus objetivos (`.claude/plan/objetivos.md`), su meta (`.claude/memory/project/meta-90-dias.md`) y
su retrato; las de clientes, sus fichas (`.claude/memory/project/clientes/`). Ninguna envía ni publica nada.

La fecha y el archivo los pone Neurona en cada corrida, no el modelo: al final del texto llega «Esta corrida» con el
día de hoy en la zona del dueño y la ruta exacta (por ejemplo `.claude/reportes/diario/2026-11-02-manana.md`; el
mensual, `.claude/reportes/mensual/2026-11.md`). La pestaña muestra esa ruta debajo de «Lo que hizo», y el resumen que
le llega al dueño sale sin rutas. Si te pregunta por un reporte, búscalo ahí.

**Cómo avisan.** Al terminar solas, Neurona le avisa con su nombre y las dos primeras líneas del reporte: en su
computadora (aviso del sistema), en su teléfono si lo conectó, y con **Nuevo** en Taller › Rutinas hasta que lo
abre. Al probarlas no avisan (él está mirando). Si una no tiene nada que decir (sin reuniones, sin clientes que
atender), responde «Sin novedad» y no suena.

**Lo que hace el dueño con ellas se respeta.** Si borra una, no vuelve a aparecer; si la pausa o la activa, se queda
así tras cada actualización. Las actualizaciones solo agregan rutinas nuevas, también en pausa. Si quiere otra hora u
otro enfoque, créale una propia con el texto ajustado y que pause la de Neurona.

Si te pregunta «¿qué rutinas me recomiendas?», empieza por el reporte de la mañana y el cierre del día: dile para qué
sirve cada una en una frase y que las active en la pestaña. Tú no puedes activarlas.

## Cuando el dueño te pide una rutina

1. **Escribe el encargo completo.** La rutina corre sin esta conversación: nada de «lo de arriba» o «como te dije».
   Di qué leer, qué hacer y dónde dejar el resultado. Si debe quedar algo para leer después, que lo escriba en un
   archivo de su cerebro (por ejemplo `reportes/AAAA-MM-DD-resumen-del-dia.md`). El último resultado también se ve en
   la pestaña.
2. **Traduce el «cuándo» a cron** (minuto hora día mes día-de-la-semana; 0 = domingo). Lo más seguido es cada 15 min.

   | Él dice | Cron |
   |---|---|
   | cada día a las 7 | `0 7 * * *` |
   | de lunes a viernes a las 18:30 | `30 18 * * 1-5` |
   | cada lunes a las 9 | `0 9 * * 1` |
   | cada hora | `0 * * * *` |
   | el día 1 de cada mes a las 8 | `0 8 1 * *` |

3. **Dile en una frase qué hará y cuándo**, y créala con el ayudante de fábrica (el encargo va en JSON; el heredoc
   evita líos de comillas):

   ```bash
   node .claude/skills/artificial-brain/rutinas.mjs crear <<'JSON'
   {"prompt": "Lee mi calendario de hoy y mis pendientes y escríbeme en reportes/ un resumen de 5 líneas con lo más importante.", "schedule": "0 7 * * *"}
   JSON
   ```

   Contesta `ESTADO=CREADA` con su `ID` y su `PROXIMA` corrida, o `ESTADO=ERROR` con el `MOTIVO`. Según su modo de
   permisos, la app puede pedirle un clic para ese comando. El ayudante usa el pase de la app por dentro: no lo
   escribas en ningún comando ni lo imprimas.
4. **Nace en pausa.** Lo que tú creas no corre hasta que el dueño lo revisa: dile «Ábrela en Taller › Rutinas y pulsa
   **Activar**». Tú no puedes activarla, pausarla, correrla ni borrarla: eso lo hace él desde la app.
5. **No inventes otros programadores** (crontab, launchd, el Programador de tareas de Windows). Las rutinas viven aquí.
   Para algo que solo toca esta conversación («recuérdame en 30 minutos»), usa `despertador`.

## Verificación

Lista las rutinas y confirma que la nueva está ahí, con su horario:

```bash
node .claude/skills/artificial-brain/rutinas.mjs
```

Solo lee, así que no pide clic. Cada `RUTINA_<i>` trae id, horario, estado (`paused` hasta que la active), próxima
corrida, última corrida y el encargo; `RESULTADO_<i>`, lo que dejó la última vez. Las de id `arbrain-…` son las «De
Neurona»: `PRECARGADA_<i>` trae su nombre y para qué. Si sale `AVISO`, díselo tal cual: es por qué no correría ahora.
Cuéntale al dueño el resultado en palabras, no las líneas.

## Si falla

| Respuesta | Qué significa | Qué hacer |
|---|---|---|
| `ESTADO=ERROR` con `CODIGO=400` | El texto o el horario no valen (vacío, más de 2000 caracteres, cron inválido o más seguido que cada 15 min) | Corrige y vuelve a intentar; el error dice qué |
| `CODIGO=409` | Ya hay 30 rutinas | Que el dueño borre alguna en la pestaña |
| `CODIGO=401` o `403`, o `ESTADO=SIN_PASE` | Falta el pase o esa acción es solo de la app | Usa siempre el ayudante (lleva el pase por dentro); activar, pausar o borrar lo hace él en la pestaña |
| `ESTADO=FUERA_DE_LA_APP` o no conecta | No estás dentro de la app Neurona (por ejemplo, Claude Code en esta carpeta) | Las rutinas viven en la app: que la abra y te lo pida desde su chat, o que la cree él en Taller › Rutinas |
| La rutina «falló» | La pestaña muestra «Qué pasó» | Léelo con él; si es la suscripción o falta el tope, ve a Ajustes › Llaves y a openrouter.ai › Keys |
