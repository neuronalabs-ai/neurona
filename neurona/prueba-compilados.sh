#!/usr/bin/env bash
# Prueba de la pieza A7 en una casa aislada (HOME temporal): la Mac del cliente baja los compilados SIN compilar y
# abre «Neurona». Nada toca la computadora real ni GitHub: «GitHub» es un repo local (git url.insteadOf), las llaves
# son de prueba y los adjuntos del release los sirve un servidor local con la MISMA ruta que GitHub
# (/neuronalabs-ai/neurona/releases/download/v<V>/<archivo>), anotando si llega alguna credencial.
#
#   bash neurona/prueba-compilados.sh <salida de neurona/compilados.mjs> [--sin-ventana]
#
# Comprueba (cada punto imprime OK o FALLA; sale con 1 si algo falla):
#   0. Candado de privacidad: abre cada adjunto y FRENA (sale con 1 antes de seguir) si alguno trae `/Users/<nombre>`
#      (salvo los de terceros de neurona/privacidad.mjs), el usuario de esta Mac, su carpeta personal o temporal, el nombre
#      del equipo o un dato de la lista privada (~/.config/neurona/datos-personales.txt, fuera del repo). Dos revisiones
#      independientes: grep sobre lo desempacado y neurona/privacidad.mjs.
#   1. La etiqueta firmada lleva las cuatro huellas (programa, escritorio, manos, voz) y verifica con el ancla del cliente.
#   2. escritorio.mjs instalar: baja Neurona.app, la huella coincide, codesign estricto pasa.
#   3. Se abre Neurona.app SIN servidor corriendo: la app lo enciende sola; el servidor usa el programa ya compilado
#      («no hace falta compilar»), no instala dependencias ni compila la web; Neurona Manos queda en
#      ~/Applications/Neurona Manos.app con la huella de la etiqueta; el módulo de voz queda en
#      ~/Library/Application Support/Neurona Voz con la huella de la etiqueta, NeuronaVoz.app firmada ad hoc con hardened
#      runtime y el permiso de micrófono, y la voz sigue APAGADA (ningún proceso del módulo); la web responde.
#   4. Las cuatro descargas fueron sin credencial y a la ruta de releases de neuronalabs-ai/neurona; y la dirección por
#      omisión en el código es la de GitHub (repo público).
#   5. Una descarga alterada de la ventana no se instala (salida 4, «no coincide»).
# Deja ENSAYO_DIR con los registros y una captura de pantalla de la ventana.
set -uo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SALIDA="$(cd "${1:?uso: prueba-compilados.sh <salida de compilados.mjs>}" && pwd)"
SIN_VENTANA="${2:-}"
V="$(node -p "require('$SALIDA/compilados.json').version")"
FUENTE="$(node -p "require('$SALIDA/compilados.json').commit")"
NODE_BIN="$(command -v node)"
T="$(mktemp -d "${TMPDIR:-/tmp}/prueba-compilados.XXXXXX")"; T="$(cd "$T" && pwd -P)"
echo "ENSAYO_DIR=$T"

FALLAS=0
ok() { echo "OK    $*"; }
mal() { echo "FALLA $*"; FALLAS=$((FALLAS + 1)); }

# ── 0 · Candado de privacidad (antes de cambiar HOME: necesita los datos reales de quien arma) ────────────────────────
PRIV=0
LISTA="${NEURONA_DATOS_PERSONALES:-$HOME/.config/neurona/datos-personales.txt}"
{ id -un; echo "$HOME"; hostname -s; getconf DARWIN_USER_TEMP_DIR 2>/dev/null | sed -n 's#.*/var/folders/[^/]*/\([^/]*\)/.*#\1#p'
  [ -f "$LISTA" ] && grep -v '^[[:space:]]*#' "$LISTA"; } | awk 'length($0) >= 4' > "$T/prohibidos.txt"
TERCEROS="$(cd "$REPO" && node -e "import('./neurona/privacidad.mjs').then((m) => console.log(m.USUARIOS_DE_TERCEROS.join('|')))")"
for f in "$SALIDA"/*.tar.gz "$SALIDA"/*.zip; do
  n="$(basename "$f")"; A="$T/abiertos/$n"; mkdir -p "$A"
  case "$n" in *.zip) ditto -x -k "$f" "$A" ;; *) tar -xzf "$f" -C "$A" ;; esac
  # Contenido, nombres de archivo y destinos de enlaces.
  dentro="$( { LC_ALL=C grep -rlaiF -f "$T/prohibidos.txt" "$A"; (cd "$A" && find .) | LC_ALL=C grep -iF -f "$T/prohibidos.txt";
              find "$A" -type l -exec readlink {} \; | LC_ALL=C grep -iF -f "$T/prohibidos.txt"; } 2>/dev/null | sed "s#^$A/##" | sort -u)"
  users="$(LC_ALL=C grep -rhaoE '/Users/[A-Za-z0-9][A-Za-z0-9._-]*' "$A" 2>/dev/null | sort -u | LC_ALL=C grep -vxE "/Users/($TERCEROS)")"
  if [ -n "$dentro$users" ]; then
    mal "0 · $n trae rutas o datos de quien arma:"; echo "$dentro" | head -5 | sed 's/^/        /'; echo "$users" | head -5 | sed 's/^/        /'; PRIV=1
  else ok "0 · $n abierto entero: sin /Users/<nombre>, usuario, carpeta personal o temporal, equipo ni datos de la lista privada ($(find "$A" -type f | wc -l | tr -d ' ') archivos)"; fi
done
(cd "$REPO" && node neurona/privacidad.mjs "$SALIDA"/*.tar.gz "$SALIDA"/*.zip) >"$T/privacidad.log" 2>&1 \
  && ok "0 · neurona/privacidad.mjs: los $(grep -c '^LIMPIO' "$T/privacidad.log") adjuntos limpios" \
  || { mal "0 · neurona/privacidad.mjs encontró filtraciones"; grep '^FILTRA' "$T/privacidad.log" | head -10; PRIV=1; }
[ "$PRIV" = 0 ] || { echo "ENSAYO_FALLAS=$FALLAS"; echo "PRUEBA_FALLA: los compilados filtran datos de quien arma; no se siguen probando ni se publican"; exit 1; }
export HOME="$T/casa" XDG_CONFIG_HOME="$T/casa/.config" GIT_CONFIG_NOSYSTEM=1 LC_ALL=C
unset ARBRAIN_ANCLA_FIRMAS ARBRAIN_FIRMAS_PERMITIDAS GIT_DIR GIT_WORK_TREE ARBRAIN_PROGRAMA
mkdir -p "$HOME/Applications" "$T/llaves" "$T/github"
APP_PID=""; HTTP_PID=""
limpiar() {
  [ -n "$APP_PID" ] && kill "$APP_PID" 2>/dev/null
  [ -d "$HOME/Arbrain/arbrain" ] && (cd "$HOME/Arbrain/arbrain" && "$NODE_BIN" scripts/servidor.mjs detener >/dev/null 2>&1)
  [ -n "$HTTP_PID" ] && kill "$HTTP_PID" 2>/dev/null
}
trap limpiar EXIT

git config --global user.name "Neurona Labs"
git config --global user.email "neuronalabs-ai@users.noreply.github.com"
git config --global init.defaultBranch main
git config --global url."file://$T/github/neurona.git".insteadOf https://github.com/neuronalabs-ai/neurona.git

# ── «GitHub releases» local: misma ruta que GitHub, sin credencial, anota cada pedido ─────────────────────────────────
mkdir -p "$T/release"; cp "$SALIDA"/*.tar.gz "$SALIDA"/*.zip "$T/release/"
cat > "$T/http.mjs" <<'EOS'
import { createServer } from 'node:http'
import { appendFileSync, createReadStream, existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
const [dir, prefijo, bitacora] = process.argv.slice(2)
const s = createServer((req, res) => {
  const cred = req.headers.authorization ? 'CON_CREDENCIAL' : 'sin_credencial'
  appendFileSync(bitacora, `${req.method} ${req.url} ${cred}\n`)
  const nombre = req.url.startsWith(prefijo + '/') ? req.url.slice(prefijo.length + 1) : ''
  const ruta = nombre && !nombre.includes('/') ? join(dir, decodeURIComponent(nombre)) : ''
  if (!ruta || !existsSync(ruta)) { res.writeHead(404); return res.end('Not Found') }
  res.writeHead(200, { 'Content-Length': statSync(ruta).size, 'Content-Type': 'application/octet-stream' })
  createReadStream(ruta).pipe(res)
})
s.listen(0, '127.0.0.1', () => console.log(s.address().port))
EOS
PREFIJO="/neuronalabs-ai/neurona/releases/download/v$V"
"$NODE_BIN" "$T/http.mjs" "$T/release" "$PREFIJO" "$T/http.log" > "$T/http.port" & HTTP_PID=$!
for _ in $(seq 1 50); do [ -s "$T/http.port" ] && break; sleep 0.1; done
BASE="http://127.0.0.1:$(cat "$T/http.port")$PREFIJO"
export ARBRAIN_PROGRAMA_BASE="$BASE" ARBRAIN_ESCRITORIO_BASE="$BASE" NEURONA_MANOS_BASE="$BASE" NEURONA_VOZ_BASE="$BASE"
unset NEURONA_VOZ_DIR

# ── Lado Neurona Labs: llaves de prueba y la etiqueta v<V> con las cuatro huellas ───────────────────────────────────────
for k in publicacion reserva; do ssh-keygen -q -t ed25519 -N "" -C "neurona-$k" -f "$T/llaves/$k"; done
{ echo "neurona-publicacion namespaces=\"git\" $(cut -d' ' -f1,2 "$T/llaves/publicacion.pub")"
  echo "neurona-reserva namespaces=\"git\" $(cut -d' ' -f1,2 "$T/llaves/reserva.pub")"; } > "$T/llaves/firmas-permitidas"
git init -q --bare "$T/github/neurona.git"
git clone -q --no-local "$REPO" "$T/obra" && cd "$T/obra" || exit 2
git checkout -q -B main "$FUENTE" && git remote remove origin
node neurona/sello/poner-llaves.mjs "$T/llaves/firmas-permitidas" >/dev/null && git commit -qam "Llaves de prueba"
node neurona/sello/etiquetar.mjs "$V" --llave "$T/llaves/publicacion" --extra "$SALIDA/huellas.txt" >"$T/etiquetar.log" 2>&1 \
  && git push -q "$T/github/neurona.git" main "refs/tags/v$V" && ok "v$V firmada con las cuatro huellas y publicada en el «GitHub» de prueba" \
  || { mal "no se pudo etiquetar"; cat "$T/etiquetar.log"; exit 1; }

# ── Lado cliente: el bloque del PASO 2 de neurona/GUION-INSTALAR.md (solo sus pasos de git; el resto lo hace esta prueba) ─────────
cat > "$T/instalar-ensayo.sh" <<'EOS'
set -e; cd "$1"
git switch -q mi-arbrain 2>/dev/null || git switch -q -c mi-arbrain
git config --local user.name "Mi cerebro"; git config --local user.email "yo@mi-cerebro.local"
echo "INSTALAR_OK ensayo"
EOS
awk '/^## PASO 2 /{p=1} p&&/^```bash$/{b=1;next} b&&/^```$/{exit} b' "$T/obra/neurona/GUION-INSTALAR.md" \
  | sed "s#bash \"\$S\" \"\$D\" \$OPC#bash \"$T/instalar-ensayo.sh\" \"\$D\"#" > "$T/paso2.sh"
cd "$HOME" && bash "$T/paso2.sh" >"$T/paso2.log" 2>&1
D="$HOME/Arbrain"
grep -q "^FIRMA_OK v$V" "$T/paso2.log" && ok "1 · el cliente verifica v$V con su ancla (FIRMA_OK)" || { mal "1 · sin FIRMA_OK"; cat "$T/paso2.log"; exit 1; }
MENSAJE="$(git -C "$D" tag -l --format='%(contents)' "v$V")"
for q in programa escritorio manos voz; do
  echo "$MENSAJE" | grep -q "^$q darwin-arm64 " && ok "1 · la etiqueta trae «$q darwin-arm64 …»" || mal "1 · la etiqueta no trae $q"
done

# ── 2 · La ventana ────────────────────────────────────────────────────────────────────────────────────────────────────
cd "$D/arbrain"
"$NODE_BIN" scripts/escritorio.mjs instalar --destino "$HOME/Applications" --sin-abrir >"$T/escritorio.log" 2>&1; E=$?
APP="$HOME/Applications/Neurona.app"
[ "$E" = 0 ] && grep -q "La huella coincide con la etiqueta firmada" "$T/escritorio.log" && [ -d "$APP" ] \
  && ok "2 · Neurona.app bajada y con la huella de la etiqueta" || { mal "2 · escritorio instalar ($E)"; cat "$T/escritorio.log"; }
codesign --verify --deep --strict "$APP" 2>/dev/null && ok "2 · codesign --verify --strict pasa" || mal "2 · codesign"
[ "$(/usr/libexec/PlistBuddy -c 'Print :CFBundleName' "$APP/Contents/Info.plist" 2>/dev/null)" = Neurona ] && ok "2 · se llama Neurona (CFBundleName)" || mal "2 · nombre de la app"

# ── 3 · Abrir Neurona sin servidor: ella lo enciende con el programa ya compilado ─────────────────────────────────────
if [ "$SIN_VENTANA" = "--sin-ventana" ]; then
  "$NODE_BIN" scripts/servidor.mjs iniciar --sin-navegador >"$T/iniciar.log" 2>&1 &
else
  "$APP/Contents/MacOS/arbrain" >"$T/app.log" 2>&1 & APP_PID=$!
fi
DATOS="$HOME/Library/Application Support/ai.arbrain.servidor"
LOG="$DATOS/logs/servidor.log"
listo=""
for _ in $(seq 1 240); do  # hasta 8 min
  "$NODE_BIN" scripts/servidor.mjs estado 2>/dev/null | grep -q Corriendo && { listo=1; break; }
  sleep 2
done
[ -n "$listo" ] && ok "3 · Neurona encendió y está corriendo" || { mal "3 · no quedó corriendo"; tail -25 "$LOG" 2>/dev/null; }
grep -q "no hace falta compilar" "$LOG" 2>/dev/null && ok "3 · usó el programa ya compilado («no hace falta compilar»)" || { mal "3 · no usó el programa compilado"; grep -i "compilo aquí\|compilando" "$LOG" | head -3; }
[ ! -d "$D/arbrain/node_modules" ] && [ ! -d "$D/arbrain/.next" ] && [ ! -d "$D/arbrain/server/node_modules" ] \
  && ok "3 · no instaló dependencias ni compiló en la Mac del cliente" || mal "3 · hay node_modules o .next en la copia"
if [ -z "$SIN_VENTANA" ]; then
  grep -q "La app de escritorio enciende" "$DATOS/logs/escritorio.log" 2>/dev/null && ok "3 · fue la ventana Neurona la que encendió el servidor" || mal "3 · el arranque no vino de la ventana"
fi
MANOS="$HOME/Applications/Neurona Manos.app"
SHA_M="$(echo "$MENSAJE" | awk '$1=="manos"{print $4}')"
if [ -d "$MANOS" ]; then
  [ "$(node -p "require('$HOME/.config/neurona/manos.json').sha256" 2>/dev/null)" = "$SHA_M" ] && codesign --verify --strict "$MANOS" 2>/dev/null \
    && ok "3 · Neurona Manos instalada con la huella de la etiqueta (${SHA_M:0:12}…) y firma válida" || mal "3 · Neurona Manos con otra huella o firma"
else mal "3 · no se instaló Neurona Manos"; grep "Neurona Manos" "$LOG" | tail -3; fi
VOZ="$HOME/Library/Application Support/Neurona Voz"
SHA_V="$(echo "$MENSAJE" | awk '$1=="voz"{print $4}')"
for _ in $(seq 1 60); do [ -f "$HOME/.config/neurona/voz-modulo.json" ] && break; sleep 1; done
if [ -d "$VOZ/NeuronaVoz.app" ]; then
  [ "$(node -p "require('$HOME/.config/neurona/voz-modulo.json').sha256" 2>/dev/null)" = "$SHA_V" ] && [ -f "$VOZ/nucleo/arrancar.mjs" ] \
    && ok "3 · módulo de voz instalado en «Neurona Voz» con la huella de la etiqueta (${SHA_V:0:12}…)" || mal "3 · módulo de voz con otra huella o incompleto"
  # Sin «grep -q» tras codesign: con pipefail, grep -q cierra la tubería y codesign muere por SIGPIPE (falla al azar).
  codesign --verify --strict "$VOZ/NeuronaVoz.app" 2>/dev/null && codesign -dv "$VOZ/NeuronaVoz.app" 2>&1 | grep "flags=0x10002(adhoc,runtime)" >/dev/null \
    && ok "3 · NeuronaVoz.app firmada ad hoc con hardened runtime" || mal "3 · firma de NeuronaVoz.app"
  codesign -d --entitlements - --xml "$VOZ/NeuronaVoz.app" 2>/dev/null | grep "com.apple.security.device.audio-input" >/dev/null \
    && ok "3 · NeuronaVoz.app trae el permiso de micrófono (audio-input)" || mal "3 · NeuronaVoz.app sin el permiso de micrófono"
  pgrep -f "$VOZ/nucleo/arrancar.mjs" >/dev/null && mal "3 · la voz arrancó sin que la prendieran" || ok "3 · la voz sigue apagada (ningún proceso del módulo)"
else mal "3 · no se instaló el módulo de voz"; grep "Voz en vivo" "$LOG" | tail -3; fi
PUERTO="$("$NODE_BIN" scripts/servidor.mjs estado 2>/dev/null | sed -n 's#.*http://127\.0\.0\.1:\([0-9]*\).*#\1#p' | head -1)"
web=""; for _ in $(seq 1 60); do curl -fsS "http://127.0.0.1:$PUERTO/api/version" >"$T/version.json" 2>/dev/null && { web=1; break; }; sleep 1; done
[ -n "$PUERTO" ] && [ -n "$web" ] \
  && ok "3 · la web responde en 127.0.0.1:$PUERTO ($(head -c 80 "$T/version.json"))" || mal "3 · la web no responde (puerto «$PUERTO»)"
if [ -z "$SIN_VENTANA" ]; then
  sleep 6
  kill -0 "$APP_PID" 2>/dev/null && ok "3 · la ventana Neurona sigue abierta (pid $APP_PID)" || { mal "3 · la ventana se cerró"; tail -5 "$T/app.log"; }
  screencapture -x "$T/pantalla.png" 2>/dev/null && echo "CAPTURA=$T/pantalla.png"
fi

# ── 4 · Descargas sin credencial, a la ruta pública ───────────────────────────────────────────────────────────────────
cat "$T/http.log" > "$T/http-antes-5.log" 2>/dev/null
for f in "$SALIDA"/*.tar.gz "$SALIDA"/*.zip; do
  n="$(basename "$f")"
  # 26.12.20: la versión trae también las piezas de Windows; la Mac baja solo las suyas (darwin-*) y nunca las de otro sistema.
  case "$n" in
    *darwin-*) grep -q "^GET $PREFIJO/$n sin_credencial$" "$T/http.log" && ok "4 · bajó $n sin credencial" || mal "4 · no bajó $n (o con credencial)" ;;
    *) grep -q "$n" "$T/http.log" && mal "4 · la Mac pidió $n, que es de otro sistema" || ok "4 · no pidió $n (es de otro sistema)" ;;
  esac
done
grep -q CON_CREDENCIAL "$T/http.log" && mal "4 · algún pedido llevó credencial" || ok "4 · ningún pedido llevó credencial"
for f in arbrain/scripts/servidor/programa.mjs arbrain/scripts/escritorio.mjs neurona/manos.mjs neurona/voz/modulo.mjs; do
  # La voz toma REPO_NEURONA de manos.mjs (import): el literal se busca allí.
  r="$D/$f"; grep -q "REPO_NEURONA.*from '../manos.mjs'" "$r" && r="$D/neurona/manos.mjs"
  grep -q 'https://github.com/${REPO_[A-Z]*}/releases/download/${[a-z.]*etiqueta}' "$D/$f" && grep -q "'neuronalabs-ai/neurona'" "$r" \
    && ok "4 · $f baja por omisión de github.com/neuronalabs-ai/neurona/releases" || mal "4 · dirección por omisión en $f"
done

# ── 5 · Ventana alterada: no se instala ──────────────────────────────────────────────────────────────────────────────
NE="arbrain-escritorio-v$V-darwin-arm64.tar.gz"
# Un byte DISTINTO del que hay (en v26.12.6 el byte 1000 ya era «x» y la «alteración» dejaba la descarga igual).
B=$(dd if="$T/release/$NE" bs=1 skip=1000 count=1 2>/dev/null | od -An -c | tr -d ' '); [ "$B" = x ] && C=y || C=x
cp "$T/release/$NE" "$T/bueno.tar.gz" && printf '%s' "$C" | dd of="$T/release/$NE" bs=1 seek=1000 conv=notrunc 2>/dev/null
cmp -s "$T/release/$NE" "$T/bueno.tar.gz" && mal "5 · la descarga alterada quedó igual a la buena"
"$NODE_BIN" scripts/escritorio.mjs instalar --destino "$HOME/Applications" --sin-abrir --forzar >"$T/alterada.log" 2>&1; E=$?
[ "$E" = 4 ] && grep -q "no coincide con la huella firmada" "$T/alterada.log" \
  && ok "5 · descarga alterada: no instala (salida 4, «no coincide con la huella firmada»)" || { mal "5 · alterada ($E)"; cat "$T/alterada.log"; }
cp "$T/bueno.tar.gz" "$T/release/$NE"

echo "ENSAYO_FALLAS=$FALLAS"
[ "$FALLAS" = 0 ] && echo "PRUEBA_OK" || echo "PRUEBA_FALLA (registros en $T)"
[ "$FALLAS" = 0 ]
