---
name: respaldo-github
description: "Respaldo OPCIONAL de la Neurona en un repositorio privado del GitHub del propio dueño (clase 9): instalar la herramienta oficial de GitHub si falta, iniciar sesión en su navegador, crear el repo privado, revisar llaves, subir su rama (memoria, retrato, plan, notas y diario, los datos de su negocio y skills; nunca sus conversaciones ni sus llaves) y comprobar que se puede recuperar un archivo. También «recupera X de mi respaldo». Usar ante «respalda mi Neurona», «respaldo en GitHub», «haz un respaldo», «¿cuándo fue mi último respaldo?», «recupera … del respaldo», «back up my Neurona», «backup to GitHub», «restore … from my backup». No es parte de la instalación: solo si el dueño lo pide."
metadata:
  resumen: "Una copia privada de tu Neurona en tu propio GitHub, por si tu Mac falla. Opcional. Dime «respalda mi Neurona»."
---

# Respaldo en tu GitHub (opcional)

Tu Neurona vive en su Mac. Este respaldo deja una copia **privada** en **su propia** cuenta de GitHub: su memoria, su
retrato, su plan, sus notas y su diario, los datos de su negocio (`mi-negocio/`), sus skills y sus cambios. Si su Mac
se pierde o se daña, eso se recupera de ahí. **No** viajan (y no se recuperan de ahí): sus conversaciones del chat, sus
lienzos, sus rutinas y sus llaves, que viven en los datos de la app en su Mac. Si te pregunta, díselo así, sin
prometer que «se recupera todo». Es opcional: no hace falta para que la Neurona funcione.

Contesta siempre en el idioma en que te habla el dueño. Te llamas Nuri de fábrica; si te puso otro nombre, usa el suyo.

## Antes de empezar, dilo en cuatro líneas

1. Necesita una cuenta de GitHub (gratis). Si no tiene, la crea en https://github.com/signup.
2. El repositorio queda **privado** y en **su** cuenta: solo esa persona lo ve. Neurona no tiene acceso.
3. Ahí van su memoria, su retrato, su plan, sus notas y su diario, los datos de su negocio y sus skills; **sus
   conversaciones y sus llaves no viajan nunca** (el script las deja fuera), y tampoco sus lienzos ni sus rutinas. GitHub guarda lo demás en sus servidores. Si trabaja con datos muy delicados (pacientes,
   clientes), que lo piense antes.
4. Unos 10 minutos la primera vez. Después, un respaldo es una frase: «respalda mi Neurona».

## El script

Todo lo hace `node .claude/skills/respaldo-github/respaldo.mjs <orden>` desde la carpeta de la Neurona. Imprime
`CLAVE=valor`; decide con `ESTADO` y sigue `SIGUIENTE`. No le enseñes las líneas crudas.
Necesita red y la herramienta de GitHub: en Claude Code, córrelo fuera del sandbox (`dangerouslyDisableSandbox: true`),
con tiempo límite de 5 minutos. En la app Neurona, `estado` (así, solo, sin nada encadenado) corre sin pedirle clic: solo
lee; las demás órdenes piden su clic.

## Paso a paso

1. **`estado`.** Según `ESTADO`:
   - `NECESITA_GH` → paso 2. `NECESITA_ENTRAR` → paso 3. `SIN_REPO` → paso 4. `LISTO` → paso 5.
   - `DETENIDO` → «Si se detiene».
2. **`instalar-gh`.** Baja la herramienta oficial de GitHub (de github.com/cli/cli), comprueba su huella y la deja en
   su carpeta de usuario. No pide contraseña de la Mac. `ESTADO=OK` → paso 3.
3. **`entrar`.** Devuelve `CODIGO` (8 caracteres) y `PAGINA`. Dile: «Abre esta página, entra con tu cuenta de GitHub,
   escribe este código y toca Authorize». El código es de un solo uso y no es una contraseña. Cuando diga que ya,
   vuelve a correr `estado`. Nunca le pidas su contraseña de GitHub ni un token, y si pega uno en el chat, no lo uses:
   pídele que lo borre en GitHub (Settings › Developer settings) y sigan con el código.
4. **`crear`.** Crea `mi-neurona-respaldo`, **privado**, en su cuenta, y lo deja como su respaldo. Si quiere otro
   nombre: `crear --nombre <nombre>`. Si `REUSADO=si`, ya existía un repo privado con ese nombre: díselo y pregúntale
   si es el suyo de antes; si no, que elija otro nombre.
5. **`respaldar`.** Revisa llaves en todo lo que él agregó, guarda sus cambios en su rama y la sube. Solo su rama,
   nunca a la Neurona de fábrica, nunca forzado. `ESTADO=OK` → paso 6.
6. **`verificar`.** Comprueba que el repo es privado, que el respaldo es de hoy, que el revisor de llaves da cero y que
   un archivo suyo (su retrato) se recupera tal cual desde GitHub. `ESTADO=OK`: díselo en una línea («Tu respaldo
   está en tu GitHub, privado, y comprobé que se puede recuperar»). Si venía de la clase 9, sigue con la skill
   `clase` (`comprobar 9`).

## Después

- «Respalda mi Neurona»: `respaldar` y `verificar`. Si `GUARDADO=nada-nuevo`, ya estaba al día.
- «¿Cuándo fue mi último respaldo?»: `estado` → `ULTIMO`.
- «Recupera X de mi respaldo»: `recuperar <ruta dentro de su Neurona>` (por ejemplo `.claude/memory/RETRATO.md`).
  Lo deja en su carpeta de Descargas, en «recuperado-de-mi-respaldo-<fecha>», **sin pisar** el original. Enséñale los
  dos y que él decida si reemplaza.
- Recuperar **toda** la Neurona en una Mac nueva no es esta skill: se instala la Neurona y se trae su rama desde su
  repo. Pídelo en la comunidad para hacerlo acompañado.
- Este respaldo no corre solo. Si lo quiere automático, dile que por ahora se lo pida cuando quiera (o al terminar de
  actualizar: la skill de actualizar le ofrece respaldar).

## Si se detiene

| `MOTIVO` | Qué le dices / qué haces |
|---|---|
| `llave-en-cambios-nuevos` | Hay algo que parece una llave en archivos suyos nuevos (`ARCHIVOS`, `TIPOS`). No se guardó ni se subió nada. Que quite la llave de ese archivo (las llaves van en Ajustes, nunca en notas) y que la **cambie** en el servicio. Luego `respaldar` otra vez |
| `llave-en-la-historia` | Una llave quedó guardada en un cambio anterior. No se subió nada. No reescribas la historia tú: que cambie esa llave en el servicio y pida ayuda en la comunidad (skill `diagnostico`) |
| `origen-de-neurona` | Su «origin» apunta a la Neurona de fábrica. **Nunca** respaldes ahí. Pide ayuda en la comunidad |
| `origen-de-otra-cuenta`, `origen-no-es-github` | Su «origin» es de otra cuenta u otro sitio. Enséñale la dirección y pregúntale qué es antes de tocar nada |
| `repo-publico`, `ya-existe-publico` | Ese repo es público. No se sube nada. Que lo haga privado en GitHub (Settings › General › Danger Zone › Change visibility) o que elija otro nombre |
| `respaldo-distinto-en-github` | En GitHub hay otro respaldo que no cuadra con esta Mac (por ejemplo, de otra computadora). No fuerces nada: pide ayuda en la comunidad |
| `rama-…`, `no-es-git` | La copia no está en su rama de siempre. No sigas: la skill de actualizar o la comunidad |
| `huella-no-coincide`, `no-encontre-gh` | No se instaló la herramienta. Reintenta una vez; si sigue, comunidad |
| otro | Dile qué pasó en una línea y ofrécele el diagnóstico (skill `diagnostico`) |

## Lo que nunca

- Subir a la Neurona de fábrica, forzar (`--force`), subir etiquetas o reescribir historia.
- Crear el repo público, ni «por un momento».
- Ver, pedir o guardar su contraseña o tokens de GitHub; buscar llaves en sus archivos para «arreglarlo» tú.
- Borrar archivos suyos para que pase el revisor.

Ejemplos de conversación: [EJEMPLOS.md](EJEMPLOS.md).
