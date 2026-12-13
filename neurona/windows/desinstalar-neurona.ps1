# Desinstalar Neurona desde Configuración › Aplicaciones (13-dic-2026). Corre el desinstalar.sh de Neurona (el mismo de
# la Mac y de GUION-INSTALAR.md › Desinstalar): MUEVE su carpeta, datos, app y accesos a %USERPROFILE%\Neurona-respaldos,
# sin borrar nada. Node, Python, Git y Claude Code se quedan. Sale con 0 solo si quedó desinstalada.
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$IDIOMA = if ((Get-UICulture).TwoLetterISOLanguageName -eq 'es') { 'es' } else { 'en' }
function T($es, $en) { if ($IDIOMA -eq 'es') { $es } else { $en } }
$Host.UI.RawUI.WindowTitle = (T 'Desinstalar Neurona' 'Uninstall Neurona')
$GIT = $null
foreach ($r in @("$env:ProgramFiles\Git", "$env:LOCALAPPDATA\Programs\Git", "${env:ProgramFiles(x86)}\Git")) {
  if ($r -and (Test-Path -LiteralPath "$r\bin\bash.exe")) { $GIT = $r; break }
}
$d = Join-Path $env:USERPROFILE 'Arbrain\arbrain\scripts\instalar\desinstalar.sh'
if (-not $GIT -or -not (Test-Path -LiteralPath $d)) {
  Write-Host ('  ' + (T 'No encontré Neurona en esta computadora (o falta Git). No hice nada.' "I couldn't find Neurona on this computer (or Git is missing). Nothing was done."))
  [void](Read-Host ('  ' + (T '(Enter para cerrar)' '(Press Enter to close)'))); exit 1
}
# La ventana Neurona.exe abierta impide mover su carpeta (desinstalar.sh solo la cierra en la Mac): se cierra antes.
Get-Process Neurona -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\Programs\Neurona\*' } | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 1
Write-Host ''
Write-Host ('  ' + (T 'Desinstalando Neurona. No se borra nada: todo se guarda en tu carpeta Neurona-respaldos.' 'Uninstalling Neurona. Nothing is deleted: everything is saved in your Neurona-respaldos folder.')) -ForegroundColor Magenta
$salida = & "$GIT\bin\bash.exe" -c 'cd ~ && . ~/.arbrain/entorno.sh 2>/dev/null; bash ~/Arbrain/arbrain/scripts/instalar/desinstalar.sh 2>&1'
foreach ($l in $salida) { if ($l -like '· *') { Write-Host "  $($l.Substring(2))" } }
$ultima = ($salida | Where-Object { $_ -match '^(DESINSTALADO|DESINSTALAR_FALTA)' } | Select-Object -Last 1)
if ($ultima -like 'DESINSTALADO*') {
  Write-Host ''; Write-Host ('  ' + (T 'Neurona quedó desinstalada. Lo tuyo está en: ' 'Neurona is uninstalled. Your things are in: ') + $ultima.Substring(13)) -ForegroundColor Green
  [void](Read-Host ('  ' + (T '(Enter para cerrar)' '(Press Enter to close)'))); exit 0
}
Write-Host ''; Write-Host ('  ' + (T 'No pude desinstalar: ' "I couldn't uninstall: ") + $ultima) -ForegroundColor Yellow
[void](Read-Host ('  ' + (T '(Enter para cerrar)' '(Press Enter to close)'))); exit 1
