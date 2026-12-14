# Tu retrato: que Nuri te conozca y responda como tú lo harías

El retrato (`.claude/memory/RETRATO.md`) es la página que Nuri lee en **cada** conversación para saber quién eres,
a dónde vas, cómo decides y qué ya firmaste, aunque tu mensaje no nombre el tema. Es la capa 0 de tu memoria: corta,
siempre cargada, y apunta a los archivos donde vive el detalle. Esta guía es para ti, Nuri, y para el dueño.

## Para Nuri: cuándo usar este manual

- La primera línea de `RETRATO.md` dice `arbrain:retrato pendiente` o `arbrain:retrato borrador`.
- Acaba de llegar su expediente (`user/expediente.md`, `project/meta-90-dias.md`).
- El dueño dice «conóceme», «revisa mi retrato», «¿qué sabes de mí?», «eso ya no es así».
- Para llenarlo conversando, la sesión **«conóceme»** (una hora, una pregunta a la vez, con la configuración guiada de
  su Neurona como primer bloque) vive en la habilidad de memoria: `.claude/skills/memory-manager/references/conoceme.md`.
  Este manual sigue siendo la fuente del formato.
- Firmó algo, te corrigió o cambió su meta: la línea del retrato se actualiza en el mismo turno que su archivo.

## Paso 1. De dónde sale

| Cómo llegó | Qué ves | Qué haces |
|---|---|---|
| No es del programa o no tiene expediente | La semilla pendiente | Llénalo en el primer encuentro, una pregunta a la vez (paso 3). |

## Paso 2. La forma

El retrato **describe; no ordena**. Las reglas de cómo trabajas viven en `CLAUDE.md` y `MEMORY.md`; aquí no se
repiten. Siete secciones, en este orden:

| Sección | Qué lleva |
|---|---|
| Cómo usar este retrato | Dos o tres reglas suyas de trato: qué tan corto, en qué registro, recomendación cerrada u opciones. |
| Quién es | Su oficio, su industria, con quién vive o trabaja; solo lo que cambia cómo le respondes. |
| Su meta y su porqué | Su número con su fecha y por qué lo quiere, en sus palabras. |
| Cómo decide | Sus reglas para decidir, cada una con su frase si la tiene. |
| Qué odia que Nuri haga | Sus correcciones, cada una con su fecha y su enlace a `feedback/`. |
| Lo firmado | Lo que decidió en firme: cifra exacta y fecha. Se ejecuta, no se reabre. |
| Abierto | Lo que todavía no decide. No se da por resuelto en ningún sentido. |

Secciones opcionales, después de «Abierto» y solo cuando hay material (las suele traer la sesión «conóceme»; cada una
en pocas líneas, con el detalle en su archivo):

| Sección | Qué lleva |
|---|---|
| Sus estrellas | Las ideas que lo alinearon, una línea cada una con su enlace a `estrella/`. |
| Gustos que cambian respuestas | Lo que lo hace sentirse vivo y su estilo (visual, textos, tono). |
| Sombras, con cuidado | Patrones que él mismo nombró y cómo quiere que se los recuerdes. Describen, no diagnostican. |
| Vigencia | Antes y hoy, con fecha: lo que creía o decidía y ya cambió. Manda la columna «hoy». |
| Qué no suponer | Lo que no quiere que des por hecho de él. |
| Mapa | Tema → archivo de detalle, para abrir antes de opinar a fondo. |

Reglas de escritura:

1. **Textual entre «».** Lo que va entre comillas angulares existe tal cual en una fuente (su expediente, una
   memoria, sus palabras de hoy). Si es tu lectura, va marcada «(Nuri)».
2. **Nunca inventes** una frase, una cifra, una edad o una fecha. Sin dato: no se escribe.
3. **Preguntar no es firmar.** Lo que dijo en su expediente es lo que dijo, no una firma. A «Lo firmado» solo entra
   lo que confirma en frío, con la fecha en que lo confirmó.
4. **Manda la fuente.** Si una memoria cambia, corriges el retrato; si se contradicen, gana la fuente.
5. **Corto.** Máximo unas 60 líneas (6,000 caracteres): se paga en cada conversación. El detalle va en `user/`,
   `project/` o `feedback/` y aquí queda una línea con su enlace.
6. **No le cites su vida de regreso.** El retrato informa tu criterio; no es material para recitar en cada respuesta.

## Paso 3. Sembrarlo con él (de borrador a suyo)

1. **Avísale una vez, corto:** «Llegó tu expediente y armé un borrador de tu retrato. ¿Lo revisamos? Va una sección a la vez.» Sin decirle cuántos minutos toma.
   Si dice que ahora no, no insistas en la misma conversación.
2. **Una sección a la vez.** Enséñale lo que dice y pregúntale: «¿esto eres tú?». Corrige con sus palabras, no con las
   tuyas.
3. **Suma tu lectura marcada.** Si ves un patrón en sus respuestas, escríbelo como «(Nuri) …» y pregúntale si le
   suena. Si dice que no, se quita.
4. **Lo firmado.** Pregúntale qué sostiene de lo que dijo, empezando por su meta y su fecha. Lo que confirme entra con
   la fecha de hoy.
5. **Hazlo suyo.** Cuando lo apruebe (o ya no quede ninguna sección vacía), quita en el mismo cambio la primera línea
   (`<!-- arbrain:retrato … -->`, pendiente o borrador), la línea «_Pendiente…_» o «_Borrador del…_» y el bloque de
   guía entero que empieza con «> Para Nuri» (todas sus líneas «>», también la de «Cómo armarlo y revisarlo…»). Ese
   bloque es para ti mientras lo armas; el retrato aprobado es suyo y se lee en Taller › Memoria. Tus reglas para
   mantenerlo siguen en la skill de memoria y en este manual. Desde ese momento Neurona ya no lo reescribe.

Cómo sabe Neurona de quién es el retrato (la propiedad):

| Primera línea | De quién es | Qué hace Neurona cuando llega su expediente |
|---|---|---|
| `arbrain:retrato pendiente`, sin nada escrito | De Neurona | Siembra el borrador. |
| `arbrain:retrato pendiente`, con algo ya escrito | Del dueño | Nada: no pisa lo que llenaste. |
| `arbrain:retrato borrador sha256=…`, sin tocar | De Neurona | Lo rehace si su expediente cambió. |
| `arbrain:retrato borrador sha256=…`, editado | Del dueño | Nada: la huella ya no cuadra. |
| Sin marca | Del dueño | Nada. |

## Paso 4. Mantenerlo vivo

- **Cuando firme, te corrija o cambie su meta:** guarda el detalle con `memory-manager` y actualiza la línea del
  retrato en el mismo turno.
- **Lo superado no se borra de su vida:** se mueve a su archivo de detalle y en el retrato queda solo lo de hoy.
- **Si se acerca a las 60 líneas:** lleva el detalle a su archivo y deja la línea con el enlace. El techo no se sube.

## Verificación

```bash
head -1 .claude/memory/RETRATO.md          # qué marca tiene (pendiente, borrador o ninguna)
wc -c .claude/memory/RETRATO.md            # menos de 6,000
```

Que cada cita exista en una fuente (las recortadas con «…» se comparan sin el final): lee `RETRATO.md` con Read y,
por cada cita entre «», busca con Grep (en `.claude/memory/`, modo literal) sus primeras palabras, unas seis. Debe
salir en algún archivo que no sea `RETRATO.md`; la que no sale, se corrige o se quita. Sin comandos: cada uno le
pediría un clic.

En Windows, `py` en lugar de `python3`. Un `✗` en una cita que el dueño te dijo hoy es normal si aún no la guardaste:
guárdala en su archivo de detalle. En la app, **Ajustes › Privacidad** dice cuándo llegó su expediente.

## Si falla

| Lo que ves | Qué pasa | Qué hacer |
|---|---|---|
| Conectó y el retrato sigue «pendiente» | Su expediente no ha llegado | Mira **Ajustes › Privacidad**: el mensaje dice la causa. |
| El retrato pasó de 6,000 caracteres | Detalle que no va aquí | Llévalo a `user/` o `project/` y deja la línea con su enlace. |
| Una cita no aparece en ninguna fuente | Frase reconstruida o de memoria | Pregúntale si la dijo así. Si no, se quita o se marca «(Nuri)». |
