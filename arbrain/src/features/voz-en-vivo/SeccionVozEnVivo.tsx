'use client'
/**
 * Ajustes › Voz en vivo (Neurona Labs, piezas V4 y V6, 2-dic 2026; diseño: DISENO-NEURONA-JARVIS «Ajuste 15:15 · A3»).
 *
 * Interruptor (apagado de fábrica), la llave de Gemini (campo que no la muestra; va al archivo privado del motor por
 * /api/llaves/servidor, nunca al chat ni al cerebro), el nombre para despertar, la voz y «Probar» (pide los permisos del
 * micrófono a nombre de «Neurona Voz» y abre una llamada). Abajo, el enlace al código exacto del módulo (AGPL-3.0).
 * Lo hace el motor (neurona/voz/motor.mjs) por /api/ajustes-voz; esta pantalla solo pregunta y pide.
 */
import { useCallback, useEffect, useState } from 'react'
import { ExternalLink, Loader2, Mic, PhoneCall, PhoneOff, Zap } from 'lucide-react'
import { Interruptor } from '@/features/configuracion/components/Interruptor'
import { Aviso, BotonQuitar, EstadoGuardada } from '@/features/primer-arranque/components/PanelLlaves'
import { llaveGuardar, llavesEstado, limpiarLlave, type EstadoLlaves, type NombreLlave } from '@/features/primer-arranque/lib/llaves'
import { avisarCambioVozEnVivo } from '@/lib/voz/en-uso'
import { CONSOLA_GEMINI, LICENCIA_VOZ, URL_CODIGO_VOZ, URL_CREDITOS_VOZ } from '@/lib/voz/modulo'
import { tr } from '@/shared/i18n'

interface EstadoVoz {
  estado?: string
  plataforma?: 'mac' | 'otra'
  encendida?: boolean
  nombre?: string
  voz?: string
  voces?: string[]
  llave?: boolean
  modulo?: boolean
  corriendo?: boolean
  motivo?: string | null
  aviso?: { razon: string; t: string } | null
  topes?: { llamadaMin: number; diaMin: number }
  error?: string
}

/**
 * La llave de la voz. El motor la acepta (scripts/servidor/rutas.mjs › LLAVES); el tipo NombreLlave del autor no la
 * nombra y no lo tocamos (menos choques al mezclar sus versiones).
 */
const LLAVE_GEMINI = 'GEMINI_API_KEY' as NombreLlave

async function pedir(metodo: 'GET' | 'POST', cuerpo?: Record<string, unknown>): Promise<EstadoVoz> {
  const r = await fetch('/api/ajustes-voz', {
    method: metodo, cache: 'no-store',
    ...(cuerpo ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : {}),
  })
  const j = await r.json().catch(() => ({})) as EstadoVoz
  if (!r.ok && !j.encendida && j.error) throw new Error(j.error)
  return j
}

export function SeccionVozEnVivo() {
  const [estado, setEstado] = useState<EstadoVoz | null>(null)
  const [llaves, setLlaves] = useState<EstadoLlaves | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>('leer')
  const [valor, setValor] = useState('')
  const [nombre, setNombre] = useState('')

  const leer = useCallback(async () => {
    setOcupado('leer'); setError(null)
    try {
      const e = await pedir('GET')
      setEstado(e); setNombre(e.nombre ?? '')
      setLlaves(await llavesEstado().catch(() => null))
    } catch (e) { setError(e instanceof Error ? e.message : tr('No pude leer la voz en vivo.')) } finally { setOcupado(null) }
  }, [])
  useEffect(() => { void leer() }, [leer])

  const accion = async (nombreAccion: string, cuerpo: Record<string, unknown> = {}) => {
    setOcupado(nombreAccion); setError(null)
    try {
      const e = await pedir('POST', { accion: nombreAccion, ...cuerpo })
      setEstado(e)
      avisarCambioVozEnVivo(e) // las otras voces de la app sueltan el micrófono (o lo recuperan)
      if (e.error) setError(e.error)
    } catch (e) { setError(e instanceof Error ? e.message : tr('No se pudo.')) } finally { setOcupado(null) }
  }

  const guardarLlave = async () => {
    const v = limpiarLlave(valor)
    if (!v) return
    setOcupado('llave'); setError(null)
    try { setLlaves(await llaveGuardar(LLAVE_GEMINI, v)); setValor(''); setEstado(await pedir('GET')) }
    catch (e) { setError(e instanceof Error ? e.message : tr('No pude guardar la llave.')) } finally { setOcupado(null) }
  }

  if (estado?.estado === 'sin-modo-servidor') return <Aviso tono="info">{tr('La voz en vivo funciona con Neurona instalada en tu Mac.')}</Aviso>
  if (estado?.plataforma === 'otra') return <Aviso tono="info">{tr('La voz en vivo por ahora solo está en Mac.')}</Aviso>

  const llave = llaves?.llaves.find((l) => l.nombre === 'GEMINI_API_KEY')
  const conLlave = !!(llave?.presente ?? estado?.llave)

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border-subtle bg-surface/70 p-4" aria-label={tr('Voz en vivo')}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Mic className="size-4 text-brand-ink" aria-hidden /> {tr('Voz en vivo')}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">{tr('Dices «Oye {nombre}» y tu asistente te contesta con voz. Lo interrumpes cuando quieras y cuelga solo cuando dejas de hablar.', { nombre: estado?.nombre ?? 'Nuri' })} {estado?.encendida ? '' : tr('Mientras esté apagada no corre nada ni se usa el micrófono.')}</p>
          </div>
          <Interruptor activo={!!estado?.encendida} etiqueta={tr('Voz en vivo')} disabled={!!ocupado || !estado} onCambio={(a) => void accion('ajustes', { encendida: a })} />
        </div>
        {estado && (
          <p className="mt-2 text-[12.5px] text-muted" role="status">
            {ocupado === 'leer' ? tr('Leyendo…') : estado.corriendo ? tr('Encendida y escuchando «Oye {nombre}».', { nombre: estado.nombre ?? '' }) : estado.motivo ? tr(estado.motivo) : ''}
          </p>
        )}
        {estado?.topes && (
          <p className="mt-1 text-[12.5px] text-muted">{tr('Tope de minutos: {llamada} por llamada y {dia} al día. Al llegar, cuelga y te avisa.', { llamada: estado.topes.llamadaMin, dia: estado.topes.diaMin })}</p>
        )}
        {estado?.aviso?.razon === 'tope_dia' && new Date(estado.aviso.t).toDateString() === new Date().toDateString() && (
          <Aviso tono="alerta" className="mt-2">{tr('Por hoy ya se usaron los minutos de voz. Mañana se renuevan.')}</Aviso>
        )}
        <Aviso tono="info" className="mt-3">{tr('Mientras la llamada está abierta, tu voz, el resumen de tu día y las respuestas de tu cerebro viajan a Google (Gemini). Lo delicado (pagar, borrar, mandar algo a otra persona) siempre se confirma en la pantalla, nunca por voz. No la uses con datos delicados de otras personas (pacientes, clientes).')}</Aviso>
      </section>

      <section className="rounded-2xl border border-border-subtle bg-surface/70 p-4" aria-label={tr('Llave de Gemini')}>
        <h3 className="text-sm font-semibold text-foreground">{tr('Llave de Gemini')}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{tr('Es tuya, de tu cuenta de Google. Solo la recibe la voz en vivo; tu cerebro y el chat nunca la ven. Pégala aquí, nunca en el chat.')}</p>
        {conLlave ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <EstadoGuardada vista={llave?.vista ?? null} />
            <BotonQuitar nombre={LLAVE_GEMINI} onError={setError} onHecho={(e) => { setLlaves(e); void leer() }} />
          </div>
        ) : (
          <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void guardarLlave() }}>
            <label className="sr-only" htmlFor="llave-gemini">{tr('Llave de Gemini')}</label>
            <div className="flex gap-2">
              <input id="llave-gemini" type="password" value={valor} onChange={(e) => setValor(e.target.value)} placeholder={tr('Pega tu llave de Gemini')}
                autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
                className="input-field min-h-10 min-w-0 flex-1 px-3 font-mono text-[13px]" />
              <button type="submit" className="btn-secondary min-h-10 shrink-0 !px-3 text-[13px]" disabled={!valor || !!ocupado}>
                {ocupado === 'llave' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : tr('Guardar')}
              </button>
            </div>
            <a href={CONSOLA_GEMINI} target="_blank" rel="noreferrer" className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-brand-ink underline-offset-2 hover:underline">
              {tr('Crear mi llave en Google AI Studio')} <ExternalLink className="size-3" aria-hidden />
            </a>
            {/* La llave va del portapapeles al archivo privado en el motor: no pasa por esta página, el chat ni el modelo. */}
            <button type="button" className="btn-secondary mt-2 flex min-h-10 items-center gap-1.5 !px-3 text-[13px]" disabled={!!ocupado}
              aria-label={tr('Pegar la llave copiada')} data-voz-llave-portapapeles
              onClick={() => void accion('llave-portapapeles').then(async () => setLlaves(await llavesEstado().catch(() => null)))}>
              {ocupado === 'llave-portapapeles' ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : null} {tr('Pegar la llave copiada')}
            </button>
            <p className="mt-1 text-[12px] text-muted">{tr('Si la copiaste con el botón «Copiar» de Google, este botón la guarda sin mostrarla y vacía el portapapeles.')}</p>
          </form>
        )}
      </section>

      <section className="rounded-2xl border border-border-subtle bg-surface/70 p-4" aria-label={tr('Cómo te escucha')}>
        <h3 className="text-sm font-semibold text-foreground">{tr('Cómo te escucha')}</h3>
        <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void accion('ajustes', { nombre }) }}>
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-[12.5px] text-muted">{tr('Nombre para despertar (una palabra)')}
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} className="input-field min-h-10 px-3 text-[13px]" maxLength={20} />
          </label>
          <button type="submit" className="btn-secondary min-h-10 !px-3 text-[13px]" disabled={!!ocupado || !nombre || nombre === estado?.nombre}>{tr('Guardar')}</button>
        </form>
        <label className="mt-3 flex flex-col gap-1 text-[12.5px] text-muted">{tr('Voz')}
          <select value={estado?.voz ?? ''} disabled={!!ocupado} onChange={(e) => void accion('ajustes', { voz: e.target.value })} className="input-field min-h-10 px-3 text-[13px]">
            {(estado?.voces ?? ['']).map((v) => <option key={v} value={v}>{v || tr('La de Gemini por defecto')}</option>)}
          </select>
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn-secondary !px-3 !py-2 text-[13px]" disabled={!!ocupado || !estado?.encendida || !conLlave} onClick={() => void accion('probar')}>
            {ocupado === 'probar' ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Zap className="size-3.5" aria-hidden />} {tr('Probar (pide el micrófono)')}
          </button>
          <button type="button" className="btn-secondary !px-3 !py-2 text-[13px]" disabled={!!ocupado || !estado?.corriendo} onClick={() => void accion('llamar')}>
            <PhoneCall className="size-3.5" aria-hidden /> {tr('Hablar ahora')}
          </button>
          <button type="button" className="btn-secondary !px-3 !py-2 text-[13px]" disabled={!!ocupado || !estado?.corriendo} onClick={() => void accion('colgar')}>
            <PhoneOff className="size-3.5" aria-hidden /> {tr('Colgar')}
          </button>
        </div>
        <p className="mt-2 text-[12px] text-muted">{tr('La Mac te pedirá dos permisos a nombre de «Neurona Voz»: micrófono y reconocimiento de voz. Permite los dos.')}</p>
      </section>

      <section className="rounded-2xl border border-border-subtle bg-surface/70 p-4" aria-label={tr('Código de la voz en vivo')}>
        <h3 className="text-sm font-semibold text-foreground">{tr('Código de la voz en vivo')}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">{tr('La voz en vivo es un módulo de código abierto ({licencia}) basado en Jarvis, de Eric Tech, sobre Roamies, de Ken Kai. Este es el código exacto que trae tu Neurona.', { licencia: LICENCIA_VOZ })}</p>
        <div className="mt-2 flex flex-wrap gap-3 text-[12.5px]">
          <a href={URL_CODIGO_VOZ} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-ink underline-offset-2 hover:underline">{tr('Ver el código del módulo de voz')} <ExternalLink className="size-3" aria-hidden /></a>
          <a href={URL_CREDITOS_VOZ} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-ink underline-offset-2 hover:underline">{tr('Créditos')} <ExternalLink className="size-3" aria-hidden /></a>
        </div>
      </section>

      {error && <Aviso tono="alerta">{tr(error)}</Aviso>}
    </div>
  )
}
