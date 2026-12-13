; Instalar-Neurona.exe (13-dic-2026): la puerta de Neurona en Windows. No trae Neurona dentro: deja
; instalar-neurona.ps1 en %LOCALAPPDATA%\Neurona\instalador y lo abre en una ventana con los pasos. Ese guion baja la
; versión FIRMADA de github.com/neuronalabs-ai/neurona y corre su instalar.sh (el mismo de la Mac). Así el .exe no
; caduca con cada versión y la confianza es la firma de la etiqueta. Por usuario: no pide administrador.
; Idioma: el mismo archivo se publica como Instalar-Neurona.exe (español) e Install-Neurona.exe (inglés); el guion
; lo decide por el nombre con que se descargó y, si no, por el idioma de Windows.
; También registra «Neurona» en Configuración › Aplicaciones (desinstalar = mover todo a Neurona-respaldos, sin borrar).
;
;   makensis -DVERSION=26.12.20 instalador.nsi      → Instalar-Neurona.exe   (construir-instalador.sh)

Unicode true
ManifestDPIAware true
RequestExecutionLevel user
SetCompressor /SOLID lzma
!ifndef VERSION
  !define VERSION "0.0.0"
!endif

; Idiomas de las pantallas del desinstalador: Windows elige el suyo (español o inglés).
LoadLanguageFile "${NSISDIR}\Contrib\Language files\English.nlf"
LoadLanguageFile "${NSISDIR}\Contrib\Language files\Spanish.nlf"

Name "Neurona"
Caption "Neurona"
OutFile "Instalar-Neurona.exe"
Icon "neurona.ico"
UninstallIcon "neurona.ico"
InstallDir "$LOCALAPPDATA\Neurona\instalador"
SilentInstall silent
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=${LANG_SPANISH} "ProductName" "Neurona"
VIAddVersionKey /LANG=${LANG_SPANISH} "CompanyName" "Neurona Labs"
VIAddVersionKey /LANG=${LANG_SPANISH} "FileDescription" "Instalar Neurona"
VIAddVersionKey /LANG=${LANG_SPANISH} "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_SPANISH} "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_SPANISH} "LegalCopyright" "Neurona Labs LLC"

!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Neurona"

Section
  SetOutPath "$INSTDIR"
  File "instalar-neurona.ps1"
  File "desinstalar-neurona.ps1"
  File "neurona.ico"
  WriteUninstaller "$INSTDIR\Desinstalar-Neurona.exe"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "Neurona"
  WriteRegStr HKCU "${CLAVE}" "Publisher" "Neurona Labs"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\neurona.ico"
  WriteRegStr HKCU "${CLAVE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar-Neurona.exe"'
  WriteRegStr HKCU "${CLAVE}" "URLInfoAbout" "https://comunidad.neuronalabs.ai"
  WriteRegDWORD HKCU "${CLAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLAVE}" "NoRepair" 1
  ; El .exe de NSIS es de 32 bits: $SYSDIR sería SysWOW64 y abriría el PowerShell de 32 bits. Sysnative = el de 64.
  Exec '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\instalar-neurona.ps1" -Exe "$EXEFILE"'
SectionEnd

Section "Uninstall"
  ; El desinstalador de Neurona mueve (no borra) su carpeta, datos, app y accesos a %USERPROFILE%\Neurona-respaldos.
  ExecWait '"$WINDIR\Sysnative\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\desinstalar-neurona.ps1"' $0
  StrCmp $0 0 0 +2
  DeleteRegKey HKCU "${CLAVE}"
SectionEnd
