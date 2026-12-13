#!/usr/bin/env bash
# Arma Instalar-Neurona.exe en la Mac (makensis de Homebrew: brew install makensis). Uso: bash construir-instalador.sh <versión>
set -euo pipefail
cd "$(dirname "$0")"
V="${1:?uso: construir-instalador.sh <AA.M.N>}"
LC_ALL=en_US.UTF-8 makensis -INPUTCHARSET UTF8 -V2 -DVERSION="$V" instalador.nsi
shasum -a 256 Instalar-Neurona.exe | tee Instalar-Neurona.exe.sha256
