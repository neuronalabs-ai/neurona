#!/usr/bin/env python3
"""Siembra tu capa de Neurona desde la semilla, sin pisar nada tuyo.

    python3 arbrain/cerebro/sembrar.py            # siembra lo que falte
    python3 arbrain/cerebro/sembrar.py --revisar  # solo dice qué sembraría

Qué hace (distribución por GitHub, 21 oct 2026):
  - La semilla vive en arbrain/cerebro/semilla/ con la misma forma de carpetas que tu cerebro
    (.claude/memory/, .claude/plan/objetivos.md, .claude/now.md, ...). Viene con Neurona y cambia con cada versión.
  - Tu memoria, tu plan, tu diario y tus skills propias son TUYOS: el repo del autor nunca los trae (ver CAPAS.json).
  - Este script copia de la semilla a su lugar solo los archivos que no existen. Nunca sobrescribe, nunca borra.
  - Lo que ya sembró queda anotado en .arbrain-sembrado.json (clave «semilla»): si después borras un archivo
    sembrado, no vuelve a aparecer.
  - 26.12.18: quita de tu memoria las rutas internas que dejó la semilla de antes (las veías en Taller › Memoria):
    en tu retrato ya aprobado, solo el bloque de guía «> Para Nuri…» si trae una ruta; en el retrato por llenar y en
    tu personalidad, solo el texto exacto de la ruta. Lo demás tuyo no se toca.
Solo usa la biblioteca estándar de Python 3 (macOS, Linux y Windows).
"""
from __future__ import annotations

import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
SEMILLA = AQUI / "semilla"
MARCA = RAIZ / ".arbrain-sembrado.json"


def leer_marca() -> dict:
    try:
        return json.loads(MARCA.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def version() -> str | None:
    try:
        return (RAIZ / "VERSION").read_text(encoding="utf-8").strip() or None
    except OSError:
        return None


RUTA_RETRATO = "`arbrain/cerebro/manuales/retrato.md`"
RUTA_ESTRATEGA = "Paso a paso: `arbrain/cerebro/manuales/estratega.md`."
RUTA_CAMINO = "mapa de `.claude/skills/bajar-a-tierra/references/mi-camino.md` y"
MARCA_RETRATO = re.compile(r"<!-- arbrain:retrato (pendiente|borrador sha256=([0-9a-f]{64})) -->\r?\n")
MARCA_CAMINO = "<!-- arbrain:camino pendiente -->"
GUIA = re.compile(r">\s*Para (Nuri|Levy)\b")


def retrato_sin_ruta(texto: str) -> str:
    """El retrato sin la ruta del manual. Pura."""
    m = MARCA_RETRATO.match(texto)
    if m:  # por llenar o borrador: la guía sigue haciendo falta; solo cambia la ruta por su nombre
        cuerpo = texto[m.end():]
        nuevo = cuerpo.replace(RUTA_RETRATO, "el manual del retrato")
        if nuevo == cuerpo:
            return texto
        if m.group(2) and hashlib.sha256(cuerpo.encode("utf-8")).hexdigest() == m.group(2):
            # Borrador intacto: sigue siendo del daemon con la huella nueva.
            return f"<!-- arbrain:retrato borrador sha256={hashlib.sha256(nuevo.encode('utf-8')).hexdigest()} -->\n" + nuevo
        return texto[:m.end()] + nuevo
    # Aprobado: fuera el bloque «> Para Nuri…» de la semilla (solo si trae una ruta), con una línea en blanco de las suyas.
    lineas = texto.splitlines(keepends=True)
    for i, linea in enumerate(lineas):
        if not GUIA.match(linea):
            continue
        j = i
        while j < len(lineas) and lineas[j].lstrip().startswith(">"):
            j += 1
        if "arbrain/cerebro/manuales/" not in "".join(lineas[i:j]):
            continue
        if j < len(lineas) and not lineas[j].strip() and (i == 0 or not lineas[i - 1].strip()):
            j += 1
        return "".join(lineas[:i] + lineas[j:])
    return texto


def quitar_rutas(revisar: bool) -> list[str]:
    """26.12.18: las rutas internas que la semilla de antes dejó en su memoria. Devuelve los archivos cambiados."""
    cambios = []
    memoria = RAIZ / ".claude" / "memory"
    arreglos = [
        (memoria / "RETRATO.md", retrato_sin_ruta),
        (memoria / "PERSONALIDAD.md", lambda t: t.replace(RUTA_ESTRATEGA, "Paso a paso: el manual del estratega.", 1)),
        # mi-camino solo mientras sea la semilla (la marca «pendiente»): con el camino ya traído, es de Neurona y se rehace.
        (memoria / "project" / "mi-camino.md",
         lambda t: t.replace(RUTA_CAMINO, "mapa del camino y", 1) if t.startswith(MARCA_CAMINO) else t),
    ]
    for ruta, arreglar in arreglos:
        if ruta.is_symlink() or not ruta.is_file():
            continue
        try:
            antes = ruta.read_bytes().decode("utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        despues = arreglar(antes)
        if despues == antes:
            continue
        cambios.append(ruta.relative_to(RAIZ).as_posix())
        if not revisar:
            ruta.write_bytes(despues.encode("utf-8"))
    return cambios


def main(argv: list[str]) -> int:
    revisar = "--revisar" in argv
    if not SEMILLA.is_dir():
        print(f"No hay semilla en {SEMILLA}: nada que sembrar.")
        return 0
    marca = leer_marca()
    previos = set((marca.get("semilla") or {}).get("archivos") or [])
    sembrados, ya_estaban, borrados_por_ti = [], 0, 0
    for origen in sorted(p for p in SEMILLA.rglob("*") if p.is_file()):
        rel = origen.relative_to(SEMILLA).as_posix()
        destino = RAIZ / rel
        if destino.exists() or destino.is_symlink():
            ya_estaban += 1
            continue
        if rel in previos:
            borrados_por_ti += 1  # lo sembramos antes y lo borraste: se respeta
            continue
        sembrados.append(rel)
        if not revisar:
            destino.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(origen, destino)
    verbo = "Sembraría" if revisar else "Sembré"
    print(f"{verbo} {len(sembrados)} archivo(s); {ya_estaban} ya estaban (no se tocaron); {borrados_por_ti} los borraste tú (no vuelven).")
    for rel in sembrados:
        print(f"  + {rel}")
    if not revisar and sembrados:
        marca["semilla"] = {"version": version(), "archivos": sorted(previos | set(sembrados))}
        MARCA.write_text(json.dumps(marca, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    limpios = quitar_rutas(revisar)
    if limpios:
        print(f"{'Quitaría' if revisar else 'Quité'} la ruta interna de la guía en: {', '.join(limpios)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
