# Instalar Neurona en Windows con doble clic (26.12.20): cualquier persona con Windows descarga un .exe y queda con su
# Neurona completa, como en la Mac.
#
# Lo abre Instalar-Neurona.exe (instalador.nsi). Este archivo NO trae Neurona dentro: hace en Windows lo mismo que el
# PASO 2 de GUION-INSTALAR.md hace en la Mac, sin Claude Code de por medio:
#   1. Git for Windows (winget, para el usuario) si falta: trae el bash con el que corre el instalador firmado.
#   2. Clona https://github.com/neuronalabs-ai/neurona en %USERPROFILE%\Arbrain (remoto «dani», rama mi-arbrain).
#   3. Escribe el ancla de firmas (~/.config/neurona/firmas-permitidas) si no existe y verifica la etiqueta firmada.
#   4. Corre el instalar.sh DE ESA ETIQUETA en bucle hasta INSTALAR_OK: requisitos (Node 22, Python, Claude Code con
#      versión mínima), programa ya compilado win32-x64, inicio de sesión de Claude en el navegador, arranque automático
#      y la app Neurona.exe con accesos en Inicio y Escritorio.
# La confianza sale de la firma de la etiqueta (la misma de la Mac), no de este .exe: si la firma no cuadra, no instala.
# Si ya hay Neurona, no reinstala: la abre y recuerda que se actualiza diciéndole a Nuri «actualiza Neurona».
# Nada se borra; nunca pide administrador (Git for Windows puede pedirlo solo si winget no logra la instalación por usuario).
# Idioma (26.12.20): el del nombre del .exe (Install-Neurona.exe = inglés, Instalar-Neurona.exe = español) y, si no,
# el de Windows (español si la interfaz está en español; si no, inglés). Se lo pasa al instalador
# firmado (--idioma=es|en), así la app, la bienvenida y Nuri nacen en ese idioma.

param([string]$Exe = '')
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$IDIOMA = if ($Exe -match '^Install-') { 'en' } elseif ($Exe -match '^Instalar-') { 'es' }
          elseif (((Get-UICulture).TwoLetterISOLanguageName -eq 'es') -or ((Get-Culture).TwoLetterISOLanguageName -eq 'es' -and (Get-UICulture).TwoLetterISOLanguageName -ne 'en')) { 'es' } else { 'en' }
function T($es, $en) { if ($IDIOMA -eq 'es') { $es } else { $en } }
$Host.UI.RawUI.WindowTitle = (T 'Instalando Neurona' 'Installing Neurona')

$REPO = 'https://github.com/neuronalabs-ai/neurona.git'
$CASA = $env:USERPROFILE
$D = Join-Path $CASA 'Arbrain'
$ANCLA = Join-Path $CASA '.config\neurona\firmas-permitidas'
$LLAVES = @'
neurona-publicacion namespaces="git" sk-ecdsa-sha2-nistp256@openssh.com AAAAInNrLWVjZHNhLXNoYTItbmlzdHAyNTZAb3BlbnNzaC5jb20AAAAIbmlzdHAyNTYAAABBBE4ZSDarNN4ZG0AYMNQvaxzulBOezRHvBRcRcbFefwwMOMLvNj61PmwFNRnCEJ0gHdO3rfc5cPYV1BXTSGBIgTUAAAAEc3NoOg==
neurona-reserva namespaces="git" ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIO9kZAGYjSFJdCum8VirQq5hNSJYi77KjGpUWSZHgGX2
'@
$TRABAJO = Join-Path $env:LOCALAPPDATA 'Neurona\instalador'
New-Item -ItemType Directory -Force -Path $TRABAJO | Out-Null
$REGISTRO = Join-Path $TRABAJO 'instalar.log'

function Di($texto) { Write-Host "  $texto" }
function Titulo($texto) { Write-Host ''; Write-Host "  $texto" -ForegroundColor Magenta }
function Fin($texto, $color = 'Yellow') {
  Write-Host ''; Write-Host "  $texto" -ForegroundColor $color; Write-Host ''
  Write-Host ('  ' + (T 'Puedes cerrar esta ventana.' 'You can close this window.')) -ForegroundColor DarkGray
  [void](Read-Host ('  ' + (T '(Enter para cerrar)' '(Press Enter to close)'))); exit 0
}
function Anotar($texto) { Add-Content -LiteralPath $REGISTRO -Value ("{0:s} {1}" -f (Get-Date), $texto) -Encoding UTF8 }

Clear-Host
Write-Host ''
Write-Host ('  ' + (T 'Neurona · tu cerebro artificial' 'Neurona · your artificial brain')) -ForegroundColor Magenta
Write-Host ('  ' + (T 'Vamos a instalar Neurona en tu computadora. No se borra nada de lo que ya tienes.' "Let's install Neurona on your computer. Nothing you already have is deleted."))
Write-Host ('  ' + (T 'Tarda de 5 a 15 minutos según tu internet. Solo te voy a necesitar para entrar a tu' 'It takes 5 to 15 minutes depending on your internet. I only need you to sign in to your'))
Write-Host ('  ' + (T 'cuenta de Claude en tu navegador (y, si Windows lo pide, para aceptar una ventana).' 'Claude account in your browser (and, if Windows asks, to accept a window).'))
Anotar "inicio $([Environment]::OSVersion.VersionString) $env:PROCESSOR_ARCHITECTURE idioma=$IDIOMA"

# ── 0. ¿Esta computadora sirve? ─────────────────────────────────────────────────────────────────────────────────────
if ([Environment]::OSVersion.Version.Major -lt 10) { Fin (T 'Neurona necesita Windows 10 u 11.' 'Neurona needs Windows 10 or 11.') }
if (-not [Environment]::Is64BitOperatingSystem) { Fin (T 'Neurona necesita Windows de 64 bits.' 'Neurona needs 64-bit Windows.') }

# ── 1. Git for Windows (trae el bash con el que corre el instalador firmado) ────────────────────────────────────────
function Buscar-Git {
  foreach ($r in @("$env:ProgramFiles\Git", "$env:LOCALAPPDATA\Programs\Git", "${env:ProgramFiles(x86)}\Git")) {
    if ($r -and (Test-Path -LiteralPath "$r\bin\bash.exe") -and (Test-Path -LiteralPath "$r\cmd\git.exe")) { return $r }
  }
  $g = Get-Command git.exe -ErrorAction SilentlyContinue
  if ($g) { $r = Split-Path (Split-Path $g.Source); if (Test-Path -LiteralPath "$r\bin\bash.exe") { return $r } }
  return $null
}
Titulo (T '1 de 3 · Herramientas' '1 of 3 · Tools')
$GIT = Buscar-Git
if (-not $GIT) {
  Di (T 'Instalando Git para Windows (de su sitio oficial, con winget)…' 'Installing Git for Windows (from its official source, with winget)…')
  $w = Get-Command winget.exe -ErrorAction SilentlyContinue
  if (-not $w) { Fin (T 'Falta «Instalador de aplicación» (winget) de Microsoft. Instálalo desde la Microsoft Store y vuelve a abrir este instalador.' 'Microsoft «App Installer» (winget) is missing. Install it from the Microsoft Store and open this installer again.') }
  & winget.exe install --id Git.Git -e --silent --scope user --accept-package-agreements --accept-source-agreements --disable-interactivity *>> $REGISTRO
  $GIT = Buscar-Git
  if (-not $GIT) {
    Di (T 'Probando la instalación para toda la computadora (Windows puede pedirte permiso: acéptalo)…' 'Trying the installation for the whole computer (Windows may ask for permission: accept it)…')
    & winget.exe install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements --disable-interactivity *>> $REGISTRO
    $GIT = Buscar-Git
  }
  if (-not $GIT) { Fin (T 'No pude instalar Git. Instálalo desde https://git-scm.com/download/win y vuelve a abrir este instalador.' "I couldn't install Git. Install it from https://git-scm.com/download/win and open this installer again.") }
}
$BASH = Join-Path $GIT 'bin\bash.exe'
$GITEXE = Join-Path $GIT 'cmd\git.exe'
Di ((T 'Git listo' 'Git ready') + " ($(& $GITEXE --version))")
Anotar "git $GIT"

# ── 2. ¿Ya hay Neurona? ─────────────────────────────────────────────────────────────────────────────────────────────
$yaInstalada = $false
if (Test-Path -LiteralPath $D) {
  # El valor guardado (no `remote get-url`, que aplica las reglas insteadOf del usuario), igual que actualizar.mjs.
  $remoto = (& $GITEXE -C $D config --get remote.dani.url 2>$null)
  if ($remoto -match '^https://github\.com/neuronalabs-ai/neurona(\.git)?/?$') {
    $yaInstalada = (Test-Path -Path (Join-Path $env:USERPROFILE '.arbrain\instalado-*'))
  } else {
    Fin (T 'Ya tienes una carpeta «Arbrain» en tu carpeta personal que no es de Neurona. No la toco. Escríbenos en https://comunidad.neuronalabs.ai y lo vemos contigo.' 'There is already an «Arbrain» folder in your home folder that is not from Neurona. I will not touch it. Write to us at https://comunidad.neuronalabs.ai and we will look at it with you.')
  }
}

# ── 3. Bajar, verificar la firma y correr el instalador firmado (el mismo bloque que la Mac) ─────────────────────────
$bloque = @'
exec 2>&1
D="$HOME/Arbrain"; OPC="--idioma=@@IDIOMA@@"
[ -d "$D/.git" ] || git clone -q --origin dani https://github.com/neuronalabs-ai/neurona.git "$D" || { echo "INSTALAR_FALTA no pude bajar Neurona de GitHub (¿hay internet?)"; exit 4; }
mkdir -p ~/.config/neurona
[ -f ~/.config/neurona/firmas-permitidas ] || cat > ~/.config/neurona/firmas-permitidas <<'LLAVES'
@@LLAVES@@LLAVES
cd "$D" && V="v$(cat VERSION)"
F=(-c gpg.format=ssh -c gpg.ssh.program=ssh-keygen -c gpg.ssh.allowedSignersFile="$HOME/.config/neurona/firmas-permitidas")
if git "${F[@]}" verify-tag "$V" >/dev/null 2>&1 && git merge-base --is-ancestor "$V" HEAD && git diff --quiet "$V" -- arbrain \
   && { [ "$(git rev-parse HEAD)" = "$(git rev-parse "$V^{commit}")" ] || [ "$(git branch --show-current)" = mi-arbrain ]; }; then
  echo "FIRMA_OK $V"; S="${TMPDIR:-/tmp}/arbrain-instalar.sh"
  git show "${V}:arbrain/scripts/instalar/instalar.sh" > "$S" && bash "$S" "$D" $OPC
else
  echo "FIRMA_FALLA $V"; git "${F[@]}" verify-tag "$V"
fi
'@
$bloque = $bloque.Replace('@@LLAVES@@', $LLAVES.TrimEnd() + "`n").Replace('@@IDIOMA@@', $IDIOMA)
$guion = Join-Path $TRABAJO 'bloque.sh'
[IO.File]::WriteAllText($guion, $bloque.Replace("`r`n", "`n"), (New-Object Text.UTF8Encoding $false))

if ($yaInstalada) {
  Titulo (T 'Ya tienes Neurona' 'You already have Neurona')
  Di (T 'La abro. Para actualizarla, dile a Nuri: «actualiza Neurona».' 'Opening it. To update it, tell Nuri: «update Neurona».')
  $abrir = Join-Path $TRABAJO 'abrir.sh'
  [IO.File]::WriteAllText($abrir, ". ~/.arbrain/entorno.sh 2>/dev/null; cd ~/Arbrain/arbrain && node scripts/servidor.mjs abrir`n", (New-Object Text.UTF8Encoding $false))
  Start-Process -FilePath $BASH -ArgumentList ('"' + $abrir.Replace('\', '/') + '"') -WindowStyle Hidden
  Fin (T 'Listo.' 'Done.') 'Green'
}

Titulo (T '2 de 3 · Bajando y verificando Neurona' '2 of 3 · Downloading and verifying Neurona')
# El bash corre en una ventana oculta propia: lo que deja encendido (Neurona) sigue vivo aunque se cierre esta ventana.
$vistos = @{}
$primero = $true
$loginAbierto = $false
$inicio = Get-Date
while ($true) {
  if (((Get-Date) - $inicio).TotalMinutes -gt 45) { Fin (T 'La instalación tardó demasiado. Vuelve a abrir este instalador: sigue desde donde se quedó.' 'The installation took too long. Open this installer again: it continues where it stopped.') }
  $salida = Join-Path $TRABAJO 'salida.txt'
  Remove-Item -LiteralPath $salida -ErrorAction SilentlyContinue
  # Comillas propias: la carpeta personal puede tener espacios («Ana Pérez») y Start-Process une los argumentos.
  $p = Start-Process -FilePath $BASH -ArgumentList ('"' + $guion.Replace('\', '/') + '"') -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput $salida -RedirectStandardError (Join-Path $TRABAJO 'error.txt')
  $leidas = 0
  while ($true) {
    $termino = $p.HasExited
    $lineas = @()
    if (Test-Path -LiteralPath $salida) { $lineas = @(Get-Content -LiteralPath $salida -Encoding UTF8 -ErrorAction SilentlyContinue) }
    for ($i = $leidas; $i -lt $lineas.Count; $i++) {
      $l = $lineas[$i]; Anotar $l
      if ($l -like '· *' -and -not $vistos.ContainsKey($l)) { $vistos[$l] = 1; Di $l.Substring(2) }
      elseif ($l -like 'FIRMA_OK*' -and $primero) { $primero = $false; Di (T 'Neurona verificada con la firma de Neurona Labs.' "Neurona verified with Neurona Labs' signature."); Titulo (T '3 de 3 · Instalando' '3 of 3 · Installing') }
    }
    $leidas = $lineas.Count
    if ($termino) { break }
    Start-Sleep -Milliseconds 700
  }
  $ultima = ($lineas | Where-Object { $_ -match '^(INSTALAR_|FIRMA_FALLA)' } | Select-Object -Last 1)
  Anotar "ultima: $ultima"
  if (-not $ultima) { $ultima = 'INSTALAR_FALTA ' + (T 'el instalador terminó sin decir nada' 'the installer ended without saying anything') }
  switch -Regex ($ultima) {
    '^FIRMA_FALLA' { Fin (T 'La copia de Neurona que bajó NO está firmada por Neurona Labs. No instalé nada. Escríbenos en https://comunidad.neuronalabs.ai.' 'The Neurona copy that was downloaded is NOT signed by Neurona Labs. Nothing was installed. Write to us at https://comunidad.neuronalabs.ai.') 'Red' }
    '^INSTALAR_OK' {
      Titulo (T 'Neurona quedó instalada' 'Neurona is installed')
      if ($ultima -match 'app=navegador') { Di (T 'Se abrió en tu navegador. Para entrar después: http://127.0.0.1:4310' 'It opened in your browser. To come back later: http://127.0.0.1:4310') }
      else { Di (T 'Ábrela cuando quieras desde el menú Inicio o tu Escritorio: «Neurona».' 'Open it anytime from the Start menu or your Desktop: «Neurona».') }
      Di (T 'Arranca sola al prender tu computadora. Cerrar la ventana de Neurona no la apaga.' 'It starts by itself when you turn on your computer. Closing the Neurona window does not turn it off.')
      Di (T 'Para actualizarla, dile a Nuri: «actualiza Neurona».' 'To update it, tell Nuri: «update Neurona».')
      Di (T 'Clases y ayuda: https://comunidad.neuronalabs.ai' 'Classes and help: https://comunidad.neuronalabs.ai')
      Fin (T '¡Listo! Bienvenido a Neurona.' 'Done! Welcome to Neurona.') 'Green'
    }
    '^INSTALAR_SIGUE login' {
      if (-not $loginAbierto) { $loginAbierto = $true; Titulo (T 'Entra a tu cuenta de Claude' 'Sign in to your Claude account'); Di (T 'Se abrió tu navegador: entra con tu cuenta de Claude (Pro o Max) y pulsa «Autorizar».' 'Your browser opened: sign in with your Claude account (Pro or Max) and press «Authorize».'); Di (T 'Mientras tanto sigo instalando…' 'Meanwhile I keep installing…') }
      continue
    }
    '^INSTALAR_SIGUE sesion' { Di (T 'Todavía falta que autorices tu cuenta de Claude en el navegador…' 'You still need to authorize your Claude account in the browser…'); Start-Sleep -Seconds 5; continue }
    '^INSTALAR_SIGUE' { continue }
    '^INSTALAR_ESPERA (.*)' { Di $Matches[1]; Start-Sleep -Seconds 30; continue }
    '^INSTALAR_PREGUNTA' { Fin (T 'En tu computadora ya hay otro cerebro artificial («Arbrain»). Neurona no se instala junto a otro. Escríbenos en https://comunidad.neuronalabs.ai y lo vemos contigo.' 'There is already another artificial brain («Arbrain») on your computer. Neurona does not install next to another one. Write to us at https://comunidad.neuronalabs.ai and we will look at it with you.') }
    '^INSTALAR_FALTA (.*)' { Fin ((T 'Necesito tu ayuda: ' 'I need your help: ') + $Matches[1] + "`n  " + (T 'Cuando lo tengas, vuelve a abrir este instalador: sigue desde donde se quedó.' 'When it is ready, open this installer again: it continues where it stopped.')) }
    default { Fin ((T 'Algo no salió. El registro está en ' 'Something went wrong. The log is at ') + $REGISTRO + (T '. Escríbenos en https://comunidad.neuronalabs.ai.' '. Write to us at https://comunidad.neuronalabs.ai.')) 'Red' }
  }
}
