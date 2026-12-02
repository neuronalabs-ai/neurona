/**
 * El módulo de voz en vivo (Neurona Labs, pieza V6, 2-dic 2026). Es código abierto aparte, AGPL-3.0, en
 * neuronalabs-ai/neurona-voz: sale de Jarvis (Eric Tech, sobre Roamies de Ken Kai). Neurona no lleva su código: el motor
 * lo lanza como un programa aparte (neurona/voz/motor.mjs). Ajustes › Voz en vivo enlaza al commit EXACTO que trae
 * esta versión, como pide la AGPL al entregarlo. Al cambiar de versión del módulo, cambia COMMIT_VOZ en el mismo commit.
 */
export const REPO_VOZ = 'neuronalabs-ai/neurona-voz'
/** Commit del módulo, abreviado a 12 (GitHub lo resuelve igual; un hash entero de 40 parece llave al revisar secretos). */
export const COMMIT_VOZ = '3e911982130d'
export const LICENCIA_VOZ = 'AGPL-3.0'
/** El código exacto del módulo que trae esta versión. */
export const URL_CODIGO_VOZ = `https://github.com/${REPO_VOZ}/tree/${COMMIT_VOZ}`
/** Créditos de los autores originales, en ese mismo commit. */
export const URL_CREDITOS_VOZ = `https://github.com/${REPO_VOZ}/blob/${COMMIT_VOZ}/CREDITOS.md`
/** Donde se crea la llave de Gemini (la persona entra con su cuenta de Google). */
export const CONSOLA_GEMINI = 'https://aistudio.google.com/apikey'
