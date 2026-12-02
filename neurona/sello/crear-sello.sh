#!/usr/bin/env bash
# Crea el sello que firma las versiones de Neurona. Se corre UNA vez, con el dueño del sello presente (pide su huella).
#
#   bash neurona/sello/crear-sello.sh
#
# Dos llaves:
#   neurona-publicacion  vive DENTRO del chip de seguridad de esta Mac (no se puede copiar ni leer) y cada firma pide la
#                        huella del dueño. Un agente puede preparar la versión, pero no firmarla sin ese dedo.
#   neurona-reserva      llave normal con contraseña, solo para cambiar de llave si se pierde la Mac. Se guarda FUERA
#                        de la Mac (memoria USB o bóveda) y no se usa para firmar versiones.
# Al final escribe las dos llaves PÚBLICAS en el repo (poner-llaves.mjs) y prueba una firma.
# Requiere macOS 26 o más (sc_auth create-ctk-identity y /usr/lib/ssh-keychain.dylib).
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$AQUI/../.." && pwd)"
DIR="${NEURONA_SELLO_DIR:-$HOME/.config/neurona/sello}"
PROV=/usr/lib/ssh-keychain.dylib
[ "$(uname -s)" = Darwin ] && [ -f "$PROV" ] || { echo "SELLO_FALTA esta Mac no trae llaves SSH en el chip (macOS 26 o más)"; exit 2; }
command -v sc_auth >/dev/null || { echo "SELLO_FALTA no encuentro sc_auth"; exit 2; }
mkdir -p "$DIR" && chmod 700 "$DIR"

# 1 · La principal, en el chip, protegida con huella («-ne»: no exportable).
if ! sc_auth list-ctk-identities 2>/dev/null | grep -q neurona-publicacion; then
  echo "· Creando la llave principal en el chip. La Mac puede pedir tu huella o tu contraseña."
  sc_auth create-ctk-identity -l neurona-publicacion -k p-256-ne -t bio
fi
# Su «mango» para ssh (no es la llave: solo dice al chip cuál usar).
( cd "$DIR" && SSH_SK_PROVIDER="$PROV" ssh-keygen -K -N "" )
PRINCIPAL="$(grep -l 'sk-ecdsa' "$DIR"/*.pub 2>/dev/null | head -1 || true)"
[ -n "$PRINCIPAL" ] || { echo "SELLO_FALTA no salió el mango de la llave del chip en $DIR (revisa: SSH_SK_PROVIDER=$PROV ssh-keygen -K)"; exit 3; }
PRINCIPAL="${PRINCIPAL%.pub}"

# 2 · La reserva: pide una contraseña larga. Guárdala en la bóveda.
if [ ! -f "$DIR/neurona-reserva.pub" ]; then
  echo "· Creando la llave de reserva. Escribe una contraseña larga (va a la bóveda) dos veces."
  ssh-keygen -t ed25519 -C neurona-reserva -f "$DIR/neurona-reserva"
fi

# 3 · Las públicas al repo (las tres copias: .github/firmas-permitidas, verificar.py, INSTALAR.md).
NUEVAS="$DIR/firmas-permitidas"
{
  echo "neurona-publicacion namespaces=\"git\" $(cut -d' ' -f1,2 "$PRINCIPAL.pub")"
  echo "neurona-reserva namespaces=\"git\" $(cut -d' ' -f1,2 "$DIR/neurona-reserva.pub")"
} > "$NUEVAS"
node "$REPO/neurona/sello/poner-llaves.mjs" "$NUEVAS"

# 4 · Prueba: firmar y verificar un texto (pide la huella).
echo "· Prueba de firma: pon tu dedo cuando la Mac lo pida."
P="$(mktemp -d)"; echo "prueba del sello $(date +%F)" > "$P/m"
SSH_SK_PROVIDER="$PROV" ssh-keygen -Y sign -n git -f "$PRINCIPAL" "$P/m" >/dev/null
ssh-keygen -Y verify -n git -f "$NUEVAS" -I neurona-publicacion -s "$P/m.sig" < "$P/m"
rm -rf "$P"
echo "SELLO_OK principal=$PRINCIPAL reserva=$DIR/neurona-reserva"
echo "Ahora: mueve $DIR/neurona-reserva (la privada, sin .pub) a la memoria USB o la bóveda y bórrala de esta Mac."
echo "Para firmar una versión: node neurona/sello/etiquetar.mjs AA.M.N --llave $PRINCIPAL"
