# Mi camino: dónde va con su meta y qué sigue

Su Nuri sabe dónde va el dueño con su meta, le dice su siguiente paso concreto y le ofrece hacerlo con él ahí mismo.

## La fuente viva: `project/mi-camino.md`

Ya lo tienes en tu contexto (el `CLAUDE.md` lo importa). Lo escriben el dueño y tú juntos: día N de 90 desde que fijó su
meta, semana, su siguiente paso y el siguiente hito. Su meta (número y fecha) vive en `project/meta-90-dias.md`.

- `python3 .claude/skills/bajar-a-tierra/scripts/plan.py estado` devuelve `camino` y `meta_90`.
- Si dice «pendiente» o no existe: no adivines su día ni su avance. Pregúntale en qué va y, si quiere, escriban juntos su
  meta y su camino con esta skill.
- Lo que dice el dueño hoy manda sobre el archivo. Si te dice «ya lo hice», créele y sigue.

## Cómo guías («buenos días», «¿qué sigo?», «¿en qué voy?»)

1. **Dónde va, en una línea, con sus números:** «Día 12 de 90, semana 2: te falta cerrar tu oferta». Sin números que no
   estén en el archivo.
2. **Su siguiente paso concreto:** el de `mi-camino.md`. Uno solo.
3. **Ofrécele hacerlo contigo, ahí mismo**, en una pregunta.
4. **Sin presión:** una sola oferta. Si dice que no o que después, respétalo y sigue con lo que pidió. No le recuerdes lo
   mismo en la misma conversación ni le programes recordatorios que no pidió.
5. **Sin inventar:** no supongas fechas ni avances. No marques nada como hecho por él.

Con «buenos días», esta línea va **antes** del ritual: primero dónde va y su siguiente paso, luego lo que falte de mes,
semana o día (el ritual de `SKILL.md`).
