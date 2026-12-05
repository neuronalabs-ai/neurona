# Lienzo: páginas y carpetas

Gestión de las páginas del lienzo. Para DIBUJAR en una página, ver [../../../canvas/SKILL.md](../../../canvas/SKILL.md).

## Dónde se guarda

En la base local de la app (carpeta de datos de la instalación), tablas `draw` (una fila por página) y
`draw_folders` (carpetas, un solo nivel de subcarpetas). No hay nube: cada página vive solo en esta máquina.

Campos útiles de `draw`: `page_id` (la llave, no `id`), `name`, `folder_id`, `page_elements` (el documento:
`schemaVersion: 4`, `elements`, `camera`, `regions`), `agent_version` (sube con CADA escritura), `is_deleted`
(borrado blando), `settings` (fijado y archivado).

**Nunca escribas `page_elements` a mano ni edites los JSON de la base.** Toda escritura pasa por la API, que
valida, versiona y reconcilia.

## La API

Todo pasa por el ayudante `node .claude/skills/canvas/lienzo.mjs`: habla con la web local de la app con su pase, que
ya está en tu entorno (nunca lo escribas ni lo imprimas, y nunca uses `curl` para el lienzo). Lo que solo lee no pide
clic; lo que escribe, según el modo. El JSON va como último argumento, entre comillas simples.

```bash
# Listar páginas (no borradas, más recientes primero) · solo lee
node .claude/skills/canvas/lienzo.mjs paginas
# -> { ok, paginas: [{ id, nombre, folderId, actualizado, version, elementos, esV4, fijado, archivado, ... }] }

# Leer una página · solo lee
node .claude/skills/canvas/lienzo.mjs pagina PAGE_ID
# -> { ok, pagina: { id, nombre, folderId, version, esV4, elements, camera } }

# Versión actual (barato, para saber si cambió) · solo lee
node .claude/skills/canvas/lienzo.mjs version PAGE_ID

# Carpetas · solo lee
node .claude/skills/canvas/lienzo.mjs carpetas

# Crear página (opcional en carpeta) o duplicar una
node .claude/skills/canvas/lienzo.mjs crear '{"nombre":"Mapa del negocio","folderId":null}'
node .claude/skills/canvas/lienzo.mjs crear '{"duplicarDe":"PAGE_ID"}'

# Fijar o archivar (no toca el documento ni la versión)
node .claude/skills/canvas/lienzo.mjs cambiar PAGE_ID '{"archivar":true}'

# Borrado blando (va a la papelera; se puede recuperar)
node .claude/skills/canvas/lienzo.mjs borrar PAGE_ID

# Carpetas: crear, renombrar, mover una página
node .claude/skills/canvas/lienzo.mjs carpeta '{"nombre":"Clientes"}'
node .claude/skills/canvas/lienzo.mjs mover '{"accion":"renombrar","id":"FOLDER_ID","nombre":"Clientes 2026"}'
node .claude/skills/canvas/lienzo.mjs mover '{"accion":"mover","paginaId":"PAGE_ID","folderId":"FOLDER_ID"}'
```

Otras acciones de `mover` (el cambio de carpetas): `renombrarPagina`, `anidar`, `archivar`, `borrar`.

Si algo falla, la primera línea dice `ERROR=<código>`. Si responde `ERROR=401` «Abre Neurona desde la app», esta edición no está aceptando el pase de Nuri para
el lienzo: dilo al dueño tal cual y pídele que haga el paso desde la sección Lienzo. No intentes leer ni copiar la
cookie de la app.

## Mostrar una página al dueño

`mostrar {vista: 'lienzo', paginaId, zona?}` del MCP `cabina` la abre dentro de la conversación. También puede
abrirla él en la sección Lienzo.

## Triggers

- «¿qué lienzos tengo?», «¿qué diagramas guardé?» → listar.
- «borra el lienzo X» → confirmar con el dueño y `borrar` (blando). Nunca borrado físico.
- «archívalo», «fíjalo arriba» → `cambiar` de la página.
- «ponlo en la carpeta Clientes» → `mover` con `accion: mover`.

## Reglas

1. **Misma idea, misma página.** Antes de crear una página nueva, revisa si el tema ya tiene una y agrega ahí.
2. **Borrar = borrado blando** y solo con pedido explícito del dueño.
3. **`page_id`, no `id`.** Las respuestas de la API lo traen como `id`, la tabla como `page_id`.
4. **Una página de otro esquema** (sin `schemaVersion: 4`) se abre convertida en memoria y no se escribe. No la
   conviertas sin que el dueño lo pida.
