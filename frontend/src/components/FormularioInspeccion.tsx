import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { DatosSancion, NuevaInspeccionDevolucion } from '../types'
import { diasSugeridosRetraso } from '../utils/plazos'
import { tiempoRetraso } from '../utils/presentacion'
import { useAhora } from '../hooks/useAhora'
import CamposSancion from './CamposSancion'

interface Props {
  bien: string; persona: string; enviando: boolean; vencimiento: string; puedeSancionar: boolean
  fechaDevolucion?: string | null; soloInspeccion?: boolean
  confirmar: (inspeccion: NuevaInspeccionDevolucion) => Promise<void>; cancelar: () => void
}
export default function FormularioInspeccion({ bien, persona, enviando, confirmar, cancelar, vencimiento, puedeSancionar, fechaDevolucion, soloInspeccion = false }: Props) {
  const ahora = useAhora()
  const recepcion = fechaDevolucion ? Date.parse(fechaDevolucion) : ahora
  const sugeridos = diasSugeridosRetraso(vencimiento, new Date(recepcion))
  const [aplicar, setAplicar] = useState(false)
  const [sancion, setSancion] = useState<DatosSancion>({ motivo: 'RETRASO', diasSuspension: sugeridos, multa: 0, observaciones: '' })
  const [inspeccion, setInspeccion] = useState<NuevaInspeccionDevolucion>({ estadoFisico: 'DISPONIBLE', accesoriosFaltantes: false, observaciones: '' })
  const [faltantes, setFaltantes] = useState('')
  const [error, setError] = useState('')
  const selector = useRef<HTMLSelectElement>(null)
  useEffect(() => { selector.current?.focus() }, [])
  const conIncidente = inspeccion.estadoFisico !== 'DISPONIBLE'
  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (enviando) return
    if (conIncidente && !inspeccion.observaciones.trim()) { setError('Describe el daño o la pérdida antes de continuar.'); return }
    if (inspeccion.accesoriosFaltantes && !faltantes.trim()) { setError('Indica qué accesorios o componentes faltan.'); return }
    const observaciones = [inspeccion.observaciones.trim(), inspeccion.accesoriosFaltantes ? `Accesorios faltantes: ${faltantes.trim()}.` : ''].filter(Boolean).join('\n')
    if (observaciones.length > 1000) { setError('Reduce las observaciones y los accesorios a un máximo conjunto de 1000 caracteres.'); return }
    setError('')
    await confirmar({ ...inspeccion, observaciones, ...(aplicar && puedeSancionar ? { sancion } : {}) })
  }
  return <section className="formulario formulario-inspeccion">
    <div className="context-card"><strong>{bien}</strong><span>Prestado a {persona}</span></div>
    {soloInspeccion && <p className="nota-informativa">Completa la inspección de una devolución ya registrada. Se conserva su fecha original. Esta evidencia histórica no modifica el estado actual de la copia; ese estado se administra en el catálogo.</p>}
    <form onSubmit={(e) => void enviar(e)}><fieldset disabled={enviando} className="formulario-sin-borde">
      <legend>Inspección</legend>
      <label>Estado del bien<select ref={selector} value={inspeccion.estadoFisico} onChange={(e) => {
        const estado = e.target.value as NuevaInspeccionDevolucion['estadoFisico']
        setInspeccion({ ...inspeccion, estadoFisico: estado, accesoriosFaltantes: estado === 'DISPONIBLE' ? false : inspeccion.accesoriosFaltantes })
        if (estado === 'DISPONIBLE') setFaltantes('')
        setSancion({ ...sancion, motivo: estado === 'PERDIDO' ? 'PERDIDA' : estado === 'DANADO' ? 'DANO' : 'RETRASO' })
      }}><option value="DISPONIBLE">Bueno, sin daños</option><option value="DANADO">Con daños</option><option value="PERDIDO">Perdido</option></select></label>
      {conIncidente && <><label className="opcion-permiso"><input type="checkbox" checked={inspeccion.accesoriosFaltantes}
        onChange={(e) => { setInspeccion({ ...inspeccion, accesoriosFaltantes: e.target.checked }); if (!e.target.checked) setFaltantes('') }} />Faltan accesorios</label>
        {inspeccion.accesoriosFaltantes && <label>¿Qué falta?<textarea required maxLength={300} rows={2} value={faltantes} onChange={(e) => setFaltantes(e.target.value)} placeholder="Por ejemplo: cargador y cable de alimentación" /></label>}</>}
      <label>Observaciones de la inspección{conIncidente ? ' (obligatorias)' : ''}<textarea required={conIncidente} rows={3} maxLength={700} value={inspeccion.observaciones}
        onChange={(e) => setInspeccion({ ...inspeccion, observaciones: e.target.value })} placeholder="Describe de forma clara lo que recibes." /></label>
      <div className="resumen-medidas"><div><span>Retraso de devolución</span><strong>{tiempoRetraso(Math.max(0,Math.floor((recepcion-Date.parse(vencimiento))/60000)))}</strong></div><div><span>Suspensión orientativa</span><strong>{sugeridos} día(s)</strong></div></div>
      <p className="texto-suave">Una hora de tolerancia. La sugerencia no genera una sanción automática.</p>
      {puedeSancionar ? <section className="decision-devolucion">
        <label className="opcion-permiso"><input type="checkbox" checked={aplicar} aria-controls="decision-sancion" onChange={(e) => setAplicar(e.target.checked)} />Registrar decisión</label>
        {aplicar && <div id="decision-sancion" className="decision-expandida"><CamposSancion valor={sancion} cambiar={setSancion} /></div>}
      </section> : <p className="nota-informativa">Puedes recibir el bien. Las incidencias quedarán pendientes para personal autorizado para gestionar sanciones.</p>}
      {error && <p role="alert" className="aviso error-aviso">{error}</p>}
      <div className="acciones-finales"><button className="boton secundario" type="button" onClick={cancelar}>Cancelar</button><button className="boton primario">{enviando ? 'Registrando…' : soloInspeccion ? 'Registrar inspección' : 'Confirmar recepción'}</button></div>
    </fieldset></form>
  </section>
}
