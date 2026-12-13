#!/usr/bin/env bash
# Desinstalar Neurona sin borrar nada (23 oct 2026, para reinstalar desde cero). Lo pide la persona («desinstala
# Neurona») y lo corre Claude Code siguiendo INSTALAR.md › «Desinstalar». Bash de macOS, Linux o Git Bash de Windows.
# Por dentro la carpeta, la rama y los datos se llaman «Arbrain»; lo que se le dice a la persona dice «Neurona».
#
#   bash ~/Arbrain/arbrain/scripts/instalar/desinstalar.sh [carpeta]      (por defecto ~/Arbrain)
#
# Qué hace, en orden: cierra la app de escritorio (abierta volvería a encender Neurona), Neurona Manos y Neurona Voz,
# apaga Neurona y su arranque automático y MUEVE (no borra) a ~/Neurona-respaldos/<fecha>-desinstalado/ la carpeta de
# Neurona, sus datos (conversaciones, contraseña y llaves, con los mismos permisos privados), la app y sus accesos
# directos, Neurona Manos (~/Applications/Neurona Manos.app y su marca), el módulo de voz
# (~/Library/Application Support/Neurona Voz) y los servicios que arrancan con la Mac. Node, Python, Git y Claude Code
# se quedan: son herramientas de la computadora, no de Neurona. Las anclas de firmas (~/.config/arbrain/ y
# ~/.config/neurona/firmas-permitidas) también se quedan. Para volver atrás: mover las carpetas de regreso (las rutas
# originales quedan en RESTAURAR.txt dentro del respaldo).
#
# Salida: líneas «· …» y, al final, UNA línea: DESINSTALADO <respaldo> · DESINSTALAR_FALTA <motivo>
set -uo pipefail

di() { printf '· %s\n' "$*"; }
falta() { printf 'DESINSTALAR_FALTA %s\n' "$*"; exit 4; }

# Se copia a una carpeta temporal y corre desde ahí: así puede mover la carpeta de Neurona que lo contiene.
if [ -z "${ARBRAIN_DESINSTALAR_COPIA:-}" ]; then
  T="$(mktemp -d)"; cp "$0" "$T/desinstalar.sh" || exit 1
  cd "$HOME" || exit 1
  ARBRAIN_DESINSTALAR_COPIA=1 exec bash "$T/desinstalar.sh" "$@"
fi
cd "$HOME" || exit 1
# shellcheck source=/dev/null
. "$HOME/.arbrain/entorno.sh" 2>/dev/null || true

REPO="${1:-$HOME/Arbrain}"
case "$(uname -s)" in
  Darwin) SO=mac; DATOS="$HOME/Library/Application Support/ai.arbrain.servidor" ;;
  MINGW*|MSYS*|CYGWIN*) SO=win; DATOS="$(cygpath -u "$APPDATA")/ai.arbrain.servidor" ;;
  *) SO=linux; DATOS="${XDG_DATA_HOME:-$HOME/.local/share}/ai.arbrain.servidor" ;;
esac
[ -z "${ARBRAIN_SERVIDOR_DATOS:-}" ] || DATOS="$ARBRAIN_SERVIDOR_DATOS"
CFG_APP="$HOME/.config/arbrain/escritorio.json"

MANOS_APP="$HOME/Applications/Neurona Manos.app"
VOZ_DIR="${NEURONA_VOZ_DIR:-$HOME/Library/Application Support/Neurona Voz}"
if [ ! -f "$REPO/arbrain/EDICION" ] && [ ! -d "$DATOS" ] && [ ! -f "$CFG_APP" ] && [ ! -e "$MANOS_APP" ] && [ ! -e "$VOZ_DIR" ]; then
  falta "no encontré Neurona instalada en esta computadora (ni su carpeta, ni sus datos, ni la app)"
fi
if [ -d "$REPO" ] && [ ! -f "$REPO/arbrain/EDICION" ]; then
  falta "la carpeta de Neurona no es una copia instalada para ti (le falta su marca de edición): no la toco"
fi

R="$HOME/Neurona-respaldos/$(date +%Y-%m-%d-%H%M%S)-desinstalado"
mkdir -p "$R" || falta "no pude crear la carpeta de respaldos en tu carpeta personal"
: > "$R/RESTAURAR.txt"
mover() { # $1 origen · $2 nombre dentro del respaldo · $3 cómo se le dice a la persona (por defecto, $2)
  [ -e "$1" ] || return 0
  if mv "$1" "$R/$2" 2>/dev/null; then
    printf '%s  →  %s\n' "$R/$2" "$1" >> "$R/RESTAURAR.txt"; di "Guardé ${3:-$2} en el respaldo."
  else
    falta "no pude mover ${3:-$2} (¿una ventana o una terminal la tiene abierta? Ciérrala y vuelve a intentarlo)"
  fi
}

# 1. La app de escritorio: cerrarla (solo la del alumno: se busca por su id o por su ruta exacta).
APP=""
[ -f "$CFG_APP" ] && APP="$(node -e 'try{process.stdout.write(String(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).app||""))}catch{}' "$CFG_APP" 2>/dev/null)"
case "$SO" in
  mac)
    # La app, Neurona Manos y la mini-app de Neurona Voz, cada una por su identificador (nunca otra app).
    for id in ai.arbrain.escritorio ai.neuronalabs.manos ai.neuronalabs.voz; do
      osascript -e "if application id \"$id\" is running then tell application id \"$id\" to quit" >/dev/null 2>&1 || true
    done
    ;;
  win)
    [ -z "$APP" ] || powershell.exe -NoProfile -Command "Get-Process -Name Arbrain -ErrorAction SilentlyContinue | Where-Object { \$_.Path -eq '$APP' } | Stop-Process -Force" >/dev/null 2>&1 || true
    ;;
  linux)
    if [ -n "$APP" ]; then
      for pid in $(ps -eo pid=,args= | awk -v a="$APP" '$2 == a { print $1 }'); do kill "$pid" 2>/dev/null || true; done
    fi
    ;;
esac
sleep 1

# 2. Apagar Neurona y su arranque automático (con el script de la propia copia). La voz es hija del motor: se apaga con él.
if [ -f "$REPO/arbrain/scripts/servidor.mjs" ] && command -v node >/dev/null 2>&1; then
  ( cd "$REPO/arbrain" && node scripts/servidor.mjs detener >/dev/null 2>&1; node scripts/servidor.mjs arranque-automatico desactivar >/dev/null 2>&1 ) || true
  di "Apagué Neurona y su arranque automático."
fi
# Lo que quede del núcleo de voz (solo el que corre desde la carpeta del módulo).
[ "$SO" = mac ] && pkill -f "$VOZ_DIR/nucleo/" >/dev/null 2>&1 || true
# Los servicios que arrancan con la Mac: si alguno sigue (por ejemplo, sin Node para desactivarlo), se apaga y se guarda.
if [ "$SO" = mac ]; then
  for pl in "$HOME/Library/LaunchAgents/ai.arbrain.servidor.plist" "$HOME/Library/LaunchAgents"/ai.neuronalabs.*.plist; do
    [ -f "$pl" ] || continue
    launchctl bootout "gui/$(id -u)/$(basename "$pl" .plist)" >/dev/null 2>&1 || true
    mover "$pl" "LaunchAgents-$(basename "$pl")" "un servicio que arrancaba con tu Mac"
  done
fi

# 3. La app y sus accesos directos.
case "$SO" in
  mac)
    [ -n "$APP" ] && [ -d "$APP" ] && mover "$APP" "$(basename "$APP")" "la app Neurona"
    mover "$MANOS_APP" "Neurona Manos.app" "Neurona Manos"
    mover "$HOME/.config/neurona/manos.json" "manos.json" "la marca de Neurona Manos"
    mover "$VOZ_DIR" "Neurona Voz" "Neurona Voz"
    ;;
  win)
    if [ -n "$APP" ]; then
      D="$(dirname "$(cygpath -u "$APP")")"
      [ -d "$D" ] && mover "$D" "Arbrain-app" "la app Neurona"
      INICIO="$(cygpath -u "$APPDATA")/Microsoft/Windows/Start Menu/Programs"
      ESCRITORIO="$(cygpath -u "$(powershell.exe -NoProfile -Command "[Environment]::GetFolderPath('Desktop')" | tr -d '\r')")"
      # 26.12.20: la app de Windows se llama Neurona.exe (antes Arbrain.exe); se quitan los accesos de las dos.
      for l in "$INICIO/Neurona.lnk" "$ESCRITORIO/Neurona.lnk" "$INICIO/Arbrain.lnk" "$ESCRITORIO/Arbrain.lnk"; do
        [ -f "$l" ] || continue
        # Solo el acceso que apunta a la app del alumno (el de la app 0.1.x u otra se queda).
        destino="$(powershell.exe -NoProfile -Command "(New-Object -ComObject WScript.Shell).CreateShortcut('$(cygpath -w "$l")').TargetPath" | tr -d '\r')"
        [ "$destino" = "$APP" ] && mover "$l" "$(basename "$(dirname "$l")")-$(basename "$l")" "un acceso directo de Neurona"
      done
    fi
    ;;
  linux)
    [ -n "$APP" ] && [ -d "$(dirname "$APP")" ] && mover "$(dirname "$APP")" "arbrain-escritorio" "la app Neurona"
    mover "${XDG_DATA_HOME:-$HOME/.local/share}/applications/ai.arbrain.escritorio.desktop" "ai.arbrain.escritorio.desktop" "el acceso directo de Neurona"
    ;;
esac
mover "$CFG_APP" "escritorio.json" "el ajuste de la app"

# 4. Sus datos (conversaciones, lienzos, contraseña, llaves) y la carpeta de Neurona (memoria, plan, skills).
mover "$DATOS" "datos-ai.arbrain.servidor" "tus datos (conversaciones, lienzos, contraseña y llaves)"
# 26.12.17 (ronda 11): lo que Claude guarda de cada conversación con tu Neurona (con tu suscripción, en
# ~/.claude/projects/<la ruta de la carpeta, con «-» en vez de lo que no es letra o número>). Antes se quedaba ahí y el
# «se mueve todo» no era cierto. Solo la de esta carpeta: las de tus otros proyectos de Claude no se tocan.
if [ -d "$REPO" ]; then
  for ruta in "$REPO" "$(cd "$REPO" 2>/dev/null && pwd -P)"; do
    P="$HOME/.claude/projects/$(printf '%s' "$ruta" | sed 's/[^A-Za-z0-9]/-/g')"
    [ -d "$P" ] && mover "$P" "claude-$(basename "$P")" "lo que Claude guardó de tus conversaciones"
  done
fi
mover "$REPO" "$(basename "$REPO")" "tu carpeta de Neurona (memoria, plan y skills)"
mover "$HOME/.arbrain/arranque.log" "arranque.log" "el registro de arranque"
# 26.12.4: la marca «app ya instalada» de cada versión. Si se quedaba, reinstalar la misma versión no ponía la app.
for m in "$HOME/.arbrain"/instalado-*; do
  [ -f "$m" ] && mover "$m" "$(basename "$m")" "la marca de instalación"
done

printf 'DESINSTALADO %s\n' "$R"
