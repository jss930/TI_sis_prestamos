import { useState, type FormEvent } from 'react'
import type { Ejemplar, EstadoFisico } from '../types'
import { api, mensajeDeError } from '../services/api'
import EtiquetaEstado from './EtiquetaEstado'

const ESTADOS: Array<{ id: EstadoFisico; texto: string }> = [
  { id: 'DISPONIBLE', texto: 'Disponible' },
  { id: 'DANADO', texto: 'Dañado' },
  { id: 'PERDIDO', texto: 'Perdido' },
  { id: 'BAJA', texto: 'Dar de baja' },
]

export default function GestionEjemplares({ ejemplares, actualizar }: {
  ejemplares: Ejemplar[]; actualizar: () => Promise<void>
}) {
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [estado, setEstado] = useState<EstadoFisico>('BAJA')
  const [motivo, setMotivo] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const seleccionado = ejemplares.find((e) => e.id === seleccion)
  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (!seleccionado || guardando) return
    setGuardando(true); setError(''); setMensaje('')
    try {
      if (estado === 'BAJA') await api.darDeBajaEjemplar(seleccionado.id, motivo.trim())
      else await api.cambiarEstadoEjemplar(seleccionado.id, estado, motivo.trim())
      await actualizar()
      setMensaje(`Estado de ${seleccionado.barcode} actualizado correctamente.`)
      setSeleccion(null); setMotivo('')
    } catch (e) { setError(mensajeDeError(e)) }
    finally { setGuardando(false) }
  }
  return <section className="gestion-ejemplares">
    <h3>Ejemplares físicos ({ejemplares.length})</h3>
    <p>Cambia el estado de una copia concreta, no del título completo. Prestado y reservado se actualizan automáticamente mediante la atención de préstamos y reservas.</p>
    {error && <p className="aviso error-aviso" role="alert">{error}</p>}
    {mensaje && <p className="aviso correcto-aviso" role="status">{mensaje}</p>}
    {!ejemplares.length && <p className="empty-state">Este título todavía no tiene ejemplares.</p>}
    <ul className="lista-ejemplares">{ejemplares.map((e) => {
      const bloqueado = e.estadoFisico === 'PRESTADO' || e.estadoFisico === 'RESERVADO'
      return <li key={e.id} className={seleccion === e.id ? 'seleccionado' : ''}>
        <div className="panel-titulo"><div><strong>{e.barcode}</strong><small className="tabla-subtexto">{e.sala} · {e.estante}</small></div><EtiquetaEstado estado={e.estadoFisico} /></div>
        {e.notas && <p className="nota-ejemplar"><strong>Último motivo:</strong> {e.notas}</p>}
        {bloqueado ? <p className="nota-informativa">Resuelve el préstamo o la reserva antes de editar esta copia.</p>
          : <button type="button" className="boton secundario" disabled={guardando} aria-expanded={seleccion === e.id} onClick={() => {
            setSeleccion(seleccion === e.id ? null : e.id); setEstado(e.estadoFisico === 'BAJA' ? 'DISPONIBLE' : 'BAJA'); setMotivo(''); setError(''); setMensaje('')
          }}>{seleccion === e.id ? 'Cancelar edición' : 'Cambiar estado'}</button>}
        {seleccion === e.id && !bloqueado && <form className="formulario editar-ejemplar" onSubmit={(evento) => void guardar(evento)}>
          <fieldset disabled={guardando}><legend>Cambiar estado de {e.barcode}</legend>
            <label>Nuevo estado<select value={estado} onChange={(evento) => setEstado(evento.target.value as EstadoFisico)}>
              {ESTADOS.map((opcion) => <option key={opcion.id} value={opcion.id} disabled={opcion.id === e.estadoFisico}>{opcion.texto}</option>)}
            </select></label>
            <label>Motivo del cambio<textarea required maxLength={500} rows={3} value={motivo} onChange={(evento) => setMotivo(evento.target.value)} placeholder="Por ejemplo: deterioro irreparable, reparación terminada o ejemplar recuperado." /></label>
            <p className="nota-informativa">{estado === 'BAJA' ? 'La copia quedará fuera de circulación. No se borran sus préstamos ni su historial.' : estado === 'DISPONIBLE' ? 'Confirma que la copia está completa y en condiciones de prestarse.' : 'La copia no podrá prestarse mientras tenga este estado.'}</p>
            <button className="boton primario" disabled={!motivo.trim() || estado === e.estadoFisico}>{guardando ? 'Guardando…' : estado === 'BAJA' ? 'Confirmar baja' : 'Guardar estado'}</button>
          </fieldset>
        </form>}
      </li>
    })}</ul>
  </section>
}
