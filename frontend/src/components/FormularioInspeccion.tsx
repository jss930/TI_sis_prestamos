import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { NuevaInspeccionDevolucion } from '../types'
import { diasSugeridosRetraso } from '../utils/plazos'
import { useAhora } from '../hooks/useAhora'

interface Props {
  bien: string
  persona: string
  enviando: boolean
  confirmar: (inspeccion: NuevaInspeccionDevolucion) => Promise<void>
  cancelar: () => void
  vencimiento: string
  puedeSancionar: boolean
}
export default function FormularioInspeccion({ bien, persona, enviando, confirmar, cancelar, vencimiento, puedeSancionar }: Props) {
  const ahora = useAhora()
  const sugeridos = diasSugeridosRetraso(vencimiento, new Date(ahora))
  const [registrarSancion, setRegistrarSancion] = useState(false)
  const [sancion, setSancion] = useState({ motivo: 'RETRASO' as 'RETRASO' | 'DANO' | 'PERDIDA', diasSuspension: sugeridos, multa: 0, observaciones: '' })
  const [inspeccion, setInspeccion] = useState<NuevaInspeccionDevolucion>({
    estadoFisico: 'DISPONIBLE', accesoriosFaltantes: false, observaciones: '',
  })
  const [error, setError] = useState<string | null>(null)
  const selector = useRef<HTMLSelectElement>(null)
  useEffect(() => { selector.current?.focus() }, [])
  const requiereObservaciones = inspeccion.estadoFisico !== 'DISPONIBLE' || inspeccion.accesoriosFaltantes
  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviando) return
    if (requiereObservaciones && !inspeccion.observaciones.trim()) {
      setError('Describe los daños, la pérdida o los accesorios faltantes.')
      return
    }
    setError(null)
    if (registrarSancion && !sancion.diasSuspension && !sancion.multa) {
      setError('Indica días de suspensión o una multa.'); return
    }
    await confirmar({ ...inspeccion, observaciones: inspeccion.observaciones.trim(),
      ...(registrarSancion && puedeSancionar ? { sancion } : {}) })
  }
  return <section className="panel formulario formulario-inspeccion">
    <h2>Inspección de devolución</h2>
    <p><strong>Bien y código:</strong> {bien}</p><p><strong>Prestado a:</strong> {persona}</p>
    <form onSubmit={(e) => void enviar(e)}>
      <fieldset disabled={enviando}>
        <legend>Recepción del bien</legend>
        <label>Estado físico del bien
          <select ref={selector} value={inspeccion.estadoFisico} onChange={(e) => setInspeccion({
            ...inspeccion, estadoFisico: e.target.value as NuevaInspeccionDevolucion['estadoFisico'],
          })}>
            <option value="DISPONIBLE">Bueno</option><option value="DANADO">Dañado</option><option value="PERDIDO">Perdido</option>
          </select>
        </label>
        <label className="opcion-permiso"><input type="checkbox" checked={inspeccion.accesoriosFaltantes}
          onChange={(e) => setInspeccion({ ...inspeccion, accesoriosFaltantes: e.target.checked })} />
          Faltan accesorios o componentes
        </label>
        <label>Observaciones{requiereObservaciones ? ' (obligatorias)' : ''}
          <textarea rows={4} maxLength={1000} required={requiereObservaciones} value={inspeccion.observaciones}
            onChange={(e) => setInspeccion({ ...inspeccion, observaciones: e.target.value })}
            placeholder="Describe el estado del bien y sus accesorios" />
        </label>
        {inspeccion.accesoriosFaltantes && inspeccion.estadoFisico === 'DISPONIBLE' &&
          <p className="aviso">El ejemplar quedará en revisión y no estará disponible para préstamos.</p>}
        <h3>Sanción y multa</h3>
        <p>Retraso: {Math.max(0, Math.floor((ahora-Date.parse(vencimiento))/60000))} minuto(s). Suspensión sugerida: {sugeridos} día(s).</p>
        <p>Hasta una hora de retraso no se sugiere sanción. La decisión y la multa son manuales.</p>
        {puedeSancionar ? <>
          <button type="button" className="boton secundario" aria-pressed={registrarSancion} onClick={() => setRegistrarSancion(!registrarSancion)}>{registrarSancion ? 'No aplicar sanción' : 'Aplicar sanción con esta devolución'}</button>
          {registrarSancion && <div className="campos dos">
            <label>Motivo<select value={sancion.motivo} onChange={(e) => setSancion({ ...sancion, motivo:e.target.value as typeof sancion.motivo })}><option value="RETRASO">Retraso</option><option value="DANO">Daño</option><option value="PERDIDA">Pérdida</option></select></label>
            <label>Días de suspensión<input type="number" min="0" step="1" required value={sancion.diasSuspension} onChange={(e) => setSancion({ ...sancion, diasSuspension:Number(e.target.value) })} /></label>
          </div>}
          <label>Multa manual (S/)<input type="number" min="0" max="9999999999.99" step="0.01" disabled={!registrarSancion} value={sancion.multa}
            onChange={(e) => setSancion({ ...sancion, multa:Number(e.target.value) })} /></label>
          {registrarSancion && <label>Justificación de la sanción<textarea required maxLength={500} value={sancion.observaciones} onChange={(e) => setSancion({ ...sancion, observaciones:e.target.value })} /></label>}
        </> : <p className="aviso">Puedes recibir el bien. Si hay retraso, daño o pérdida, quedará una incidencia para el administrador general con permiso de gestionar sanciones.</p>}
        {error && <div className="aviso error-aviso" role="alert">{error}</div>}
        <div className="acciones"><button className="boton primario" type="submit">{enviando ? 'Registrando…' : 'Confirmar recepción'}</button>
          <button className="boton secundario" type="button" onClick={cancelar}>Cancelar</button>
        </div>
      </fieldset>
    </form>
  </section>
}
