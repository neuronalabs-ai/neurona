#!/usr/bin/env bash
# Ensayo de instalar y actualizar Neurona, de punta a punta, en una casa aislada (HOME temporal): nada toca la
# computadora real ni GitHub. «GitHub» es un repo local (git url.insteadOf) y las llaves son de prueba, creadas aquí.
#
#   bash neurona/ensayo-actualizar.sh [commit]        (por omisión, HEAD de este repo)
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
REPO="$(cd "$(dirname "$0")/.." && pwd)"
FUENTE="$(git -C "$REPO" rev-parse "${1:-HEAD}")"
T="$(mktemp -d "${TMPDIR:-/tmp}/ensayo-neurona.XXXXXX")"; T="$(cd "$T" && pwd -P)"
echo "ENSAYO_DIR=$T"
export HOME="$T/casa" XDG_CONFIG_HOME="$T/casa/.config" GIT_CONFIG_NOSYSTEM=1 LC_ALL=C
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
git clone -q --no-local "$REPO" "$T/obra" && cd "$T/obra" || exit 2
git checkout -q -B main "$FUENTE"
git branch -q daniel "$(git merge-base "$FUENTE" origin/daniel 2>/dev/null || git merge-base "$FUENTE" origin/main)"
git remote remove origin
# Las etiquetas reales (v26.*) y su VERSION vienen en el clon: sin quitarlas, etiquetar.mjs se niega («… no sube»).
git tag -l 'v*' | xargs git tag -d >/dev/null 2>&1; echo 26.12.0 > VERSION
node neurona/sello/poner-llaves.mjs "$T/llaves/firmas-permitidas" >/dev/null
git commit -qam "Llaves de prueba del ensayo"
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
publicar 26.12.1 && ok "versión A (v26.12.1) firmada y publicada" || mal "no se pudo publicar A"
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
grep -q instalar-ensayo "$T/paso2.sh" || mal "no encontré el bloque del PASO 2 en neurona/GUION-INSTALAR.md"
cd "$HOME" && bash "$T/paso2.sh" >"$T/paso2.log" 2>&1
grep -q '^FIRMA_OK v26.12.1' "$T/paso2.log" && ok "instalar: FIRMA_OK v26.12.1 con el ancla del guion de instalar" || { mal "instalar sin FIRMA_OK"; cat "$T/paso2.log"; }
D="$HOME/Arbrain"; cd "$D" || exit 2
[ "$(git branch --show-current)" = mi-arbrain ] && [ "$(cat VERSION)" = 26.12.1 ] && ok "instalado en mi-arbrain, VERSION 26.12.1" || mal "rama o versión inesperada tras instalar"
[ "$(git config --get remote.dani.url)" = https://github.com/neuronalabs-ai/neurona.git ] && ok "remoto dani = https://github.com/neuronalabs-ai/neurona.git" || mal "remoto dani inesperado"
grep -c '^neurona-' "$HOME/.config/neurona/firmas-permitidas" | grep -q '^2$' && ok "ancla en ~/.config/neurona con 2 llaves" || mal "ancla inesperada"

# Lo del dueño: memoria y negocio guardados, y un cambio que NO guardó.
mkdir -p .claude/memory/user mi-negocio
echo "Mi meta: 30 clientes en 2027 (dato de prueba $RANDOM)" > .claude/memory/user/prueba-dueno.md
echo "Clientes de prueba: A, B, C ($RANDOM)" > mi-negocio/clientes.md
git add -A && git commit -qm "Lo mío"
echo "Nota sin guardar ($RANDOM)" > .claude/memory/user/sin-guardar.md
huellas() { shasum -a 256 .claude/memory/user/prueba-dueno.md mi-negocio/clientes.md .claude/memory/user/sin-guardar.md; }
ANTES="$(huellas)"

# ── 2 · Versión B y actualizar ────────────────────────────────────────────────────────────────────────────────────────
cd "$T/obra" && printf '\n<!-- ensayo: cambio de la versión B -->\n' >> CHANGELOG.md && git commit -qam "Cambio de la versión B"
publicar 26.12.2 && ok "versión B (v26.12.2) firmada y publicada" || mal "no se pudo publicar B"
cd "$D"
export ARBRAIN_ACTUALIZAR_SIN_REINICIO=1 ARBRAIN_ACTUALIZAR_SIN_APP=1
node arbrain/scripts/actualizar.mjs revisar >"$T/revisar-B.log" 2>&1
[ "$(clave ESTADO <"$T/revisar-B.log")" = DISPONIBLE ] && [ "$(clave ETIQUETA <"$T/revisar-B.log")" = v26.12.2 ] \
  && ok "revisar: DISPONIBLE v26.12.2" || { mal "revisar B"; tail -5 "$T/revisar-B.log"; }
node arbrain/scripts/actualizar.mjs aplicar v26.12.2 >"$T/aplicar-B.log" 2>&1
[ "$(clave ESTADO <"$T/aplicar-B.log")" = ACTUALIZADO ] && ok "aplicar: ACTUALIZADO" || { mal "aplicar B"; tail -8 "$T/aplicar-B.log"; }
[ "$(cat VERSION)" = 26.12.2 ] && grep -q 'ensayo: cambio de la versión B' CHANGELOG.md && ok "trae lo de B (VERSION 26.12.2 y su cambio)" || mal "no trae lo de B"
[ "$(huellas)" = "$ANTES" ] && ok "memoria y negocio del dueño intactos (sha256 iguales, también lo no guardado)" || mal "cambió algo del dueño"
git ls-files --error-unmatch .claude/memory/user/sin-guardar.md >/dev/null 2>&1 && ok "lo que no había guardado quedó guardado en un commit" || mal "lo no guardado no quedó en git"
RESPALDO="$(clave RESPALDO <"$T/aplicar-B.log")"

# ── 3 · Volver atrás ──────────────────────────────────────────────────────────────────────────────────────────────────
if [ -n "$RESPALDO" ] && git switch -q "$RESPALDO"; then
  [ "$(cat VERSION)" = 26.12.1 ] && ! grep -q 'ensayo: cambio de la versión B' CHANGELOG.md && ok "volver atrás ($RESPALDO): VERSION 26.12.1" || mal "el respaldo no es la versión A"
  [ -f .claude/memory/user/prueba-dueno.md ] && [ -f mi-negocio/clientes.md ] && ok "en el respaldo sigue la memoria del dueño" || mal "el respaldo perdió la memoria"
  git switch -q mi-arbrain
else mal "no hay rama de respaldo ($RESPALDO)"; fi

# ── 4 · Alteradas ─────────────────────────────────────────────────────────────────────────────────────────────────────
estado_cliente() { echo "$(git rev-parse HEAD) $(git rev-parse main) $(cat VERSION)"; }
ANTES_C="$(estado_cliente)"
# 4a · firmada por una llave que no es la nuestra
cd "$T/obra" && echo 26.12.3 > VERSION && git commit -qam "Neurona 26.12.3 (intrusa)" \
  && printf 'Neurona v26.12.3\n' | git -c gpg.format=ssh -c user.signingkey="$T/llaves/intrusa" tag -s v26.12.3 -F - \
  && git push -q "$T/github/neurona.git" main refs/tags/v26.12.3
cd "$D"
node arbrain/scripts/actualizar.mjs revisar >"$T/revisar-intrusa.log" 2>&1
[ "$(clave ESTADO <"$T/revisar-intrusa.log")" = FALLA ] && ok "firma intrusa: revisar FALLA ($(grep -m1 'NO VERIFICADO' "$T/revisar-intrusa.log" | cut -c1-110))" || { mal "firma intrusa no se rechazó"; tail -4 "$T/revisar-intrusa.log"; }
node arbrain/scripts/actualizar.mjs aplicar v26.12.3 >"$T/aplicar-intrusa.log" 2>&1
[ "$(clave ESTADO <"$T/aplicar-intrusa.log")" = FALLA ] && [ "$(estado_cliente)" = "$ANTES_C" ] && ok "firma intrusa: aplicar FALLA y la copia no cambió" || mal "aplicar con firma intrusa cambió algo"
# 4b · etiqueta movida (misma versión que ya tiene, otro commit, aunque la firme nuestra llave)
cd "$T/obra" && git tag -d v26.12.3 >/dev/null && git push -q "$T/github/neurona.git" :refs/tags/v26.12.3 \
  && git reset -q --hard v26.12.2 && echo "movida" > MOVIDA.txt && git add MOVIDA.txt && git commit -qm "otra cosa" \
  && printf 'Neurona v26.12.2\n' | git -c gpg.format=ssh -c user.signingkey="$T/llaves/publicacion" tag -f -s v26.12.2 -F - >/dev/null \
  && git push -q -f "$T/github/neurona.git" main refs/tags/v26.12.2
cd "$D"
node arbrain/scripts/actualizar.mjs revisar >"$T/revisar-movida.log" 2>&1
[ "$(clave ESTADO <"$T/revisar-movida.log")" = FALLA ] && [ "$(estado_cliente)" = "$ANTES_C" ] && ok "etiqueta movida: FALLA ($(grep -m1 'NO VERIFICADO' "$T/revisar-movida.log" | cut -c1-90))" || { mal "etiqueta movida no se rechazó"; tail -4 "$T/revisar-movida.log"; }

echo "ENSAYO_FALLAS=$FALLAS"
[ "$FALLAS" = 0 ] && echo "ENSAYO_OK" || echo "ENSAYO_FALLA (registros en $T)"
[ "$FALLAS" = 0 ]
