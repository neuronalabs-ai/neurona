#!/usr/bin/env bash
# Ensayo de instalar y actualizar Neurona, de punta a punta, en una casa aislada (HOME temporal): nada toca la
# computadora real ni GitHub. «GitHub» es un repo local (git url.insteadOf) y las llaves son de prueba, creadas aquí.
#
#   bash neurona/ensayo-actualizar.sh [commit]        (por omisión, HEAD de este repo)
#   bash neurona/ensayo-actualizar.sh --desde 26.12.21 26.12.22 [commit]
# El segundo modo usa los árboles de ambas versiones, con sellos ficticios y un remoto local.
#
# Qué comprueba (cada punto imprime OK o FALLA; sale con 1 si algo falla):
#   1. Instalar desde la etiqueta firmada A (el bloque literal del PASO 2 de neurona/GUION-INSTALAR.md): FIRMA_OK y rama mi-arbrain.
#   2. Pasar de A a B con «actualizar.mjs revisar / aplicar»: la memoria y el negocio del dueño quedan intactos y lo
#      que él no había guardado se guarda solo.
#   3. Volver atrás con la rama de respaldo: está la versión A con su memoria.
#   4. Rechazar una versión alterada: firmada por una llave que no es la nuestra, y una etiqueta movida.
# El instalador completo (requisitos, servidor, sesión de Claude, app) NO corre aquí: se sustituye por sus dos pasos
# de git (rama y semilla). Eso se prueba en la cuenta limpia (A8).
# NEURONA_CANDADO=<ruta a candado-virgen.mjs> además pasa el candado privado sobre las etiquetas de prueba.
set -uo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)" || exit 2
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_CONFIG_GLOBAL GIT_CONFIG_COUNT GIT_CONFIG_PARAMETERS
A=26.12.1 B=26.12.2 C=26.12.3
real=0
if [ "${1:-}" = --desde ]; then
  [ "$#" -ge 3 ] || { echo "Uso: --desde AA.M.N AA.M.N [commit]" >&2; exit 2; }
  real=1
  A=$2 B=$3
  shift 3
  C=$(node --input-type=module - "$REPO" "$A" "$B" <<'JS'
import { pathToFileURL } from 'node:url'
const [, , dir, a, b] = process.argv
// El sellador también es CLI y comprueba si lo invocaron directamente.
process.argv[1] = ''
const { esVersionNeurona, mayor } = await import(pathToFileURL(dir + '/neurona/sello/etiquetar.mjs'))
if (!esVersionNeurona(a) || !esVersionNeurona(b) || !mayor(b, a)) {
  console.error('Se necesitan dos versiones de Neurona en orden ascendente.')
  process.exit(2)
}
const [y,m,n] = b.split('.')
console.log([y,m,Number(n)+1].join('.'))
JS
  ) || exit 2
fi
[ "$#" -le 1 ] || exit 2
FUENTE="$(git -C "$REPO" rev-parse --verify --end-of-options "${1:-HEAD}^{commit}")" || exit 2
BASE="$FUENTE"
if [ "$real" = 1 ]; then
  BASE="$(git -C "$REPO" rev-parse --verify "refs/tags/v$A^{commit}")" || exit 2
  git -C "$REPO" -c gpg.format=ssh -c gpg.ssh.allowedSignersFile="$REPO/.github/firmas-permitidas" verify-tag "v$A" >/dev/null 2>&1 ||
    { echo "La firma de Neurona v$A no verifica" >&2; exit 2; }
  # Antes de sellar, VERSION dice la última publicada. A puede ser anterior
  # si el cliente dejó pasar una o más versiones.
  version=$(git -C "$REPO" show "$FUENTE:VERSION") || exit 2
  anuncio=$(git -C "$REPO" show "$FUENTE:CHANGELOG.md" | awk '/^## v[0-9]/ && !v {v=$2} END {print v}') || exit 2
  git -C "$REPO" merge-base --is-ancestor "$BASE" "$FUENTE" &&
    [ "$BASE" != "$FUENTE" ] && [ "$anuncio" = "v$B" ] &&
    [ "$(git -C "$REPO" show "$BASE:VERSION")" = "$A" ] &&
    python3 - "$A" "$version" "$B" <<'PY' ||
import re, sys
if not all(re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', v) for v in sys.argv[1:]):
    sys.exit(1)
a, actual, b = [tuple(map(int,v.split('.'))) for v in sys.argv[1:]]
sys.exit(0 if a <= actual <= b else 1)
PY
    { echo "Se necesita un candidato $B que continúe v$A" >&2; exit 2; }
  echo "ENSAYO_BASE=$BASE ENSAYO_CANDIDATA=$FUENTE"
fi
T="$(mktemp -d "${TMPDIR:-/tmp}/ensayo-neurona.XXXXXX")" || exit 2
T="$(cd "$T" && pwd -P)" || exit 2
echo "ENSAYO_DIR=$T"
export HOME="$T/casa" XDG_CONFIG_HOME="$T/casa/.config" GIT_CONFIG_NOSYSTEM=1 LC_ALL=C
export GIT_ALLOW_PROTOCOL=file TMPDIR="$T" ARBRAIN_SERVIDOR_DATOS="$T/datos"
unset ARBRAIN_ANCLA_FIRMAS ARBRAIN_FIRMAS_PERMITIDAS GIT_DIR GIT_WORK_TREE
mkdir -p "$HOME" "$T/llaves" "$T/github"
FALLAS=0
ok() { echo "OK    $*"; }
mal() { echo "FALLA $*"; FALLAS=$((FALLAS + 1)); }
clave() { sed -n "s/^$1=//p" | tail -1; }

git config --global user.name "Neurona Labs"
git config --global user.email "neuronalabs-ai@users.noreply.github.com"
git config --global init.defaultBranch main
git config --global url."file://$T/github/neurona.git".insteadOf https://github.com/neuronalabs-ai/neurona.git

# ── Llaves de prueba (publicación, reserva y una intrusa) ──────────────────────────────────────────────────────────────
for k in publicacion reserva intrusa; do ssh-keygen -q -t ed25519 -N "" -C "neurona-$k" -f "$T/llaves/$k"; done
{ echo "neurona-publicacion namespaces=\"git\" $(cut -d' ' -f1,2 "$T/llaves/publicacion.pub")"
  echo "neurona-reserva namespaces=\"git\" $(cut -d' ' -f1,2 "$T/llaves/reserva.pub")"; } > "$T/llaves/firmas-permitidas"

# ── El lado de Neurona Labs: su copia, sus llaves y la versión A ──────────────────────────────────────────────────────
git init -q --bare "$T/github/neurona.git"
git clone -q --no-tags --no-local "$REPO" "$T/obra" && cd "$T/obra" || exit 2
git fetch -q --no-tags origin "$FUENTE" || exit 2
git checkout -q -B main "$BASE" || exit 2
git branch -q daniel "$(git merge-base "$BASE" origin/daniel 2>/dev/null || git merge-base "$BASE" origin/main 2>/dev/null || echo "$BASE")" || exit 2
git remote remove origin
# El sellador requiere subir VERSION y la repone al firmar.
echo 26.12.0 > VERSION
node neurona/sello/poner-llaves.mjs "$T/llaves/firmas-permitidas" >/dev/null || exit 2
git commit -qam "Llaves de prueba del ensayo" || exit 2
publicar() { # <versión> [llave]
  local v="$1" llave="${2:-$T/llaves/publicacion}"
  node neurona/sello/etiquetar.mjs "$v" --llave "$llave" >"$T/etiquetar-$v.log" 2>&1 || { cat "$T/etiquetar-$v.log"; return 1; }
  if [ -n "${NEURONA_CANDADO:-}" ]; then
    node "$NEURONA_CANDADO" --repo "$T/obra" --ref "v$v" --destino "refs/tags/v$v" >"$T/candado-$v.log" 2>&1 \
      && ok "candado privado en verde para v$v" || { mal "candado privado frena v$v"; sed -n '1,12p' "$T/candado-$v.log"; }
  fi
  # Solo main y NUESTRA etiqueta (nunca las del autor).
  git push -q "$T/github/neurona.git" main "refs/tags/v$v"
}
publicar "$A" && ok "versión A (v$A) firmada en el remoto local" || exit 2
git ls-remote --tags "$T/github/neurona.git" | grep -q 'v0\.' && mal "se subió una etiqueta del autor" || ok "el «GitHub» de prueba no tiene etiquetas del autor"

# ── 1 · Instalar: el bloque literal del PASO 2 de neurona/GUION-INSTALAR.md, versión A ───────────────────────────────
cat > "$T/instalar-ensayo.sh" <<'EOS'
# Sustituto del instalador para el ensayo: solo sus pasos de git (1 · rama mi-arbrain, 6 · semilla).
set -e; cd "$1"
git switch -q mi-arbrain 2>/dev/null || git switch -q -c mi-arbrain
git config --local user.name "Mi cerebro"; git config --local user.email "yo@mi-cerebro.local"
python3 arbrain/cerebro/sembrar.py >/dev/null
git add -A; git diff --cached --quiet || git commit -qm "Mi capa: semilla de la versión $(cat VERSION)"
echo "INSTALAR_OK ensayo"
EOS
awk '/^## PASO 2 /{p=1} p&&/^```bash$/{b=1;next} b&&/^```$/{exit} b' "$T/obra/neurona/GUION-INSTALAR.md" \
  | sed "s#bash \"\$S\" \"\$D\" \$OPC#bash \"$T/instalar-ensayo.sh\" \"\$D\"#" > "$T/paso2.sh"
grep -q instalar-ensayo "$T/paso2.sh" || { mal "no encontré el bloque del PASO 2 en neurona/GUION-INSTALAR.md"; exit 2; }
cd "$HOME" && bash "$T/paso2.sh" >"$T/paso2.log" 2>&1
grep -Fxq "FIRMA_OK v$A" "$T/paso2.log" && ok "instalar: FIRMA_OK v$A con el ancla del guion de instalar" || { mal "instalar sin FIRMA_OK"; cat "$T/paso2.log"; }
D="$HOME/Arbrain"; cd "$D" || exit 2
[ "$(git branch --show-current)" = mi-arbrain ] && [ "$(cat VERSION)" = "$A" ] && ok "instalado en mi-arbrain, VERSION $A" || mal "rama o versión inesperada tras instalar"
[ "$(git config --get remote.dani.url)" = https://github.com/neuronalabs-ai/neurona.git ] && ok "remoto dani = https://github.com/neuronalabs-ai/neurona.git" || mal "remoto dani inesperado"
grep -c '^neurona-' "$HOME/.config/neurona/firmas-permitidas" | grep -q '^2$' && ok "ancla en ~/.config/neurona con 2 llaves" || mal "ancla inesperada"

# Lo del dueño: memoria y negocio guardados, y un cambio que NO guardó.
mkdir -p .claude/memory/user .claude/plan .claude/skills/prueba-dueno mi-negocio mi-marca
echo "Mi meta: 30 clientes en 2027 (dato de prueba $RANDOM)" > .claude/memory/user/prueba-dueno.md
echo "Clientes de prueba: A, B, C ($RANDOM)" > mi-negocio/clientes.md
echo "Objetivo de prueba $RANDOM" >> .claude/plan/objetivos.md
echo "Habilidad de prueba $RANDOM" > .claude/skills/prueba-dueno/SKILL.md
echo '{"asistente":"Prueba"}' > mi-marca/marca.json
echo "Preferencia de prueba $RANDOM" >> CLAUDE.local.md
git add -A && git commit -qm "Lo mío"
echo "Nota sin guardar ($RANDOM)" > .claude/memory/user/sin-guardar.md
huellas() {
  shasum -a 256 .claude/memory/user/prueba-dueno.md mi-negocio/clientes.md .claude/memory/user/sin-guardar.md \
    .claude/plan/objetivos.md .claude/skills/prueba-dueno/SKILL.md mi-marca/marca.json CLAUDE.local.md
}
ANTES="$(huellas)" || exit 2
codigo_intacto() {
  [ "$(cat VERSION)" = "$1" ] && git merge-base --is-ancestor "v$1" HEAD &&
    git diff --quiet --no-renames --diff-filter=MDT "v$1" --
}

# ── 2 · Versión B y actualizar ────────────────────────────────────────────────────────────────────────────────────────
cd "$T/obra" || exit 2
if [ "$BASE" != "$FUENTE" ]; then
  # El árbol completo de B reemplaza al de A solo en la obra desechable.
  git read-tree -m -u "$FUENTE" || exit 2
  echo "$A" > VERSION
  node neurona/sello/poner-llaves.mjs "$T/llaves/firmas-permitidas" >/dev/null || exit 2
else
  printf '\n<!-- ensayo: cambio de la versión B -->\n' >> CHANGELOG.md
fi
git commit -qam "Cambio de la versión B" || exit 2
publicar "$B" && ok "versión B (v$B) firmada en el remoto local" || exit 2
cd "$D" || exit 2
export ARBRAIN_ACTUALIZAR_SIN_REINICIO=1 ARBRAIN_ACTUALIZAR_SIN_APP=1
node arbrain/scripts/actualizar.mjs revisar >"$T/revisar-B.log" 2>&1
[ "$(clave ESTADO <"$T/revisar-B.log")" = DISPONIBLE ] && [ "$(clave ETIQUETA <"$T/revisar-B.log")" = "v$B" ] \
  && ok "revisar: DISPONIBLE v$B" || { mal "revisar B"; tail -5 "$T/revisar-B.log"; }
node arbrain/scripts/actualizar.mjs aplicar "v$B" >"$T/aplicar-B.log" 2>&1
[ "$(clave ESTADO <"$T/aplicar-B.log")" = ACTUALIZADO ] && ok "aplicar: ACTUALIZADO" || { mal "aplicar B"; tail -8 "$T/aplicar-B.log"; }
codigo_intacto "$B" && [ "$(git rev-parse main)" = "$(git rev-parse "v$B^{commit}")" ] && ok "código de v$B intacto" || mal "no trae lo de B"
[ "$(huellas)" = "$ANTES" ] && ok "memoria, negocio, plan, habilidad, marca, reglas y nota sin guardar intactos" || mal "cambió algo del dueño"
git ls-files --error-unmatch .claude/memory/user/sin-guardar.md >/dev/null 2>&1 && ok "lo que no había guardado quedó guardado en un commit" || mal "lo no guardado no quedó en git"
RESPALDO="$(clave RESPALDO <"$T/aplicar-B.log")"

# ── 3 · Volver atrás ──────────────────────────────────────────────────────────────────────────────────────────────────
if [ -n "$RESPALDO" ] && git switch -q "$RESPALDO"; then
  codigo_intacto "$A" && ok "volver atrás ($RESPALDO): código v$A intacto" || mal "el respaldo no es la versión A"
  [ "$(huellas)" = "$ANTES" ] && ok "los siete archivos coinciden tras volver atrás" || mal "el respaldo perdió datos"
  git switch -q mi-arbrain || exit 2
  codigo_intacto "$B" && [ "$(huellas)" = "$ANTES" ] && ok "regreso a v$B con datos intactos" || mal "falló el regreso a v$B"
else mal "no hay rama de respaldo ($RESPALDO)"; fi
estado_cliente() { echo "$(git rev-parse HEAD) $(git rev-parse main) $(cat VERSION)"; }
ANTES_C="$(estado_cliente)"
node arbrain/scripts/actualizar.mjs revisar >"$T/al-dia.log" 2>&1
[ "$(clave ESTADO <"$T/al-dia.log")" = AL_DIA ] && [ "$(estado_cliente)" = "$ANTES_C" ] && [ "$(huellas)" = "$ANTES" ] \
  && ok "la segunda revisión no repite la actualización ni cambia datos" || mal "revisión después de actualizar"

# ── 4 · Alteradas ─────────────────────────────────────────────────────────────────────────────────────────────────────
# 4a · firmada por una llave que no es la nuestra
cd "$T/obra" && echo "$C" > VERSION && git commit -qam "Neurona $C (intrusa)" \
  && printf 'Neurona v%s\n' "$C" | git -c gpg.format=ssh -c user.signingkey="$T/llaves/intrusa" tag -s "v$C" -F - \
  && git push -q "$T/github/neurona.git" main "refs/tags/v$C" || exit 2
cd "$D" || exit 2
node arbrain/scripts/actualizar.mjs revisar >"$T/revisar-intrusa.log" 2>&1
[ "$(clave ESTADO <"$T/revisar-intrusa.log")" = FALLA ] && ok "firma intrusa: revisar FALLA ($(grep -m1 'NO VERIFICADO' "$T/revisar-intrusa.log" | cut -c1-110))" || { mal "firma intrusa no se rechazó"; tail -4 "$T/revisar-intrusa.log"; }
node arbrain/scripts/actualizar.mjs aplicar "v$C" >"$T/aplicar-intrusa.log" 2>&1
[ "$(clave ESTADO <"$T/aplicar-intrusa.log")" = FALLA ] && [ "$(estado_cliente)" = "$ANTES_C" ] && ok "firma intrusa: aplicar FALLA y la copia no cambió" || mal "aplicar con firma intrusa cambió algo"
# 4b · etiqueta movida (misma versión que ya tiene, otro commit, aunque la firme nuestra llave)
# Un segundo remoto local presenta la etiqueta movida sin reescribir el anterior.
cd "$T/obra" && git switch -q -c movida "v$B" && echo "movida" > MOVIDA.txt && git add MOVIDA.txt && git commit -qm "otra cosa" \
  && git init -q --bare "$T/github/movida.git" && git push -q "$T/github/movida.git" HEAD:refs/heads/main \
  && git -C "$T/github/movida.git" -c gpg.format=ssh -c user.signingkey="$T/llaves/publicacion" tag -s "v$B" -m "Neurona v$B" main \
  && git config --global --unset url."file://$T/github/neurona.git".insteadOf \
  && git config --global url."file://$T/github/movida.git".insteadOf https://github.com/neuronalabs-ai/neurona.git || exit 2
cd "$D" || exit 2
node arbrain/scripts/actualizar.mjs revisar >"$T/revisar-movida.log" 2>&1
[ "$(clave ESTADO <"$T/revisar-movida.log")" = FALLA ] && [ "$(estado_cliente)" = "$ANTES_C" ] && ok "etiqueta movida: FALLA ($(grep -m1 'NO VERIFICADO' "$T/revisar-movida.log" | cut -c1-90))" || { mal "etiqueta movida no se rechazó"; tail -4 "$T/revisar-movida.log"; }

[ "$(huellas)" = "$ANTES" ] && codigo_intacto "$B" && ok "código y datos intactos tras ambos rechazos" || mal "cambios tras un rechazo"
echo "ENSAYO_FALLAS=$FALLAS"
[ "$FALLAS" = 0 ] && echo "ENSAYO_OK" || echo "ENSAYO_FALLA (registros en $T)"
[ "$FALLAS" = 0 ]
