# Seguridad de Neurona

*English below.*

## Reportar una vulnerabilidad

No abras un issue público con los detalles. Usa el reporte privado de GitHub: **Security › Report a vulnerability** en
este repositorio (<https://github.com/neuronalabs-ai/neurona/security/advisories/new>). Lo recibe Neurona Labs; te
contestamos y te avisamos cuando el arreglo esté publicado. Si no ves ese botón, abre un issue que diga solo «tengo un
reporte de seguridad para Neurona Labs», sin detalles, y te damos un canal privado.

Si la falla deja ver llaves, correos o datos de alguien, no los copies en el reporte: describe cómo se llega a ellos.

## Qué versiones reciben arreglos

Solo la última versión publicada (`VERSION` en `main`). Para actualizar, pega en Claude Code el mismo mensaje con el
que instalaste Neurona (está al principio de [INSTALAR.md](../INSTALAR.md)).

## Cómo verificar lo que bajas

Cada versión es una etiqueta `vX.Y.Z` **firmada** con la llave de publicación de Neurona Labs. Las llaves permitidas
están en [`.github/firmas-permitidas`](firmas-permitidas) y sus huellas son:

<!-- huellas: las escribe neurona/sello/poner-llaves.mjs -->
| Llave | Huella |
|---|---|
| `neurona-publicacion` | `SHA256:7bTk0nuF6yKjJKUdQ/udVBWV0sJuTsxZWl+tRPVSk7A` |
| `neurona-reserva` | `SHA256:/fgJ1rsdsRwH7ynpYfIPbL0gM8s2Yg2bTi7xrHec7sw` |
<!-- /huellas -->

La de publicación vive en una llave física; la de reserva está guardada fuera de línea y solo sirve para rotar la
principal. Si una etiqueta viene firmada con otra llave, no instales y avísanos.

```bash
cd ~/Arbrain
git fetch --tags https://github.com/neuronalabs-ai/neurona.git
git -c gpg.format=ssh -c gpg.ssh.allowedSignersFile="$HOME/.config/neurona/firmas-permitidas" verify-tag vX.Y.Z
```

(`~/Arbrain` es el nombre interno de la carpeta de Neurona.) La instalación guarda una copia de las llaves en
`~/.config/neurona/firmas-permitidas`, fuera del repo, y la actualización
(`.claude/skills/actualizar-arbrain/verificar.py`) verifica cada versión nueva contra **esa** copia: quien lograra
escribir en este repositorio no podría publicar una versión que tu Neurona acepte sin la llave de Neurona Labs. Una
etiqueta movida, renombrada o anterior a la tuya también se rechaza. El programa ya compilado, la app, Neurona Manos y
Neurona Voz se bajan del release de esa misma etiqueta y se comprueban con las huellas que trae su mensaje firmado.

---

# Neurona security

## Reporting a vulnerability

Don't open a public issue with the details. Use GitHub's private reporting: **Security › Report a vulnerability** in
this repository (<https://github.com/neuronalabs-ai/neurona/security/advisories/new>). It goes to Neurona Labs; we'll
reply and let you know when the fix is published. If you don't see that button, open an issue that only says "I have a
security report for Neurona Labs", with no details, and we'll give you a private channel.

If the flaw exposes keys, emails or someone's data, don't paste them into the report: describe how to reach them.

## Supported versions

Only the latest published version (`VERSION` on `main`). To update, paste into Claude Code the same message you used to
install Neurona (it's at the top of [INSTALAR.md](../INSTALAR.md)).

## Verifying what you download

Every version is a `vX.Y.Z` tag **signed** with Neurona Labs' release key. The allowed keys are in
[`.github/firmas-permitidas`](firmas-permitidas), with the fingerprints in the table above (`neurona-publicacion` is the
release key, on a hardware key; `neurona-reserva` is kept offline and only rotates the main one). Verify a tag with the
commands above. If a tag is signed with any other key, don't install it and let us know.
