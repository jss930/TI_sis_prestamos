import { useEffect, useState } from 'react'
import Volver from '../components/Volver'
import PanelLateral from '../components/PanelLateral'
import FormularioInspeccion from '../components/FormularioInspeccion'
import DetallePrestamo from '../components/DetallePrestamo'
import EstadoCarga from '../components/EstadoCarga'
import { api, mensajeDeError } from '../services/api'
import type { Historial, Sancion, NuevaInspeccionDevolucion, InspeccionDevolucion } from '../types'
import RecorridoPrestamo from '../components/RecorridoPrestamo'

export default function PrestamoDetalle({ id, puedeGestionar, puedeDevolver, devolver }: {
  id: string; puedeGestionar: boolean; puedeDevolver: boolean;
  devolver: (id: string, inspeccion: NuevaInspeccionDevolucion) => Promise<InspeccionDevolucion>
}) {
  const [prestamo, setPrestamo] = useState<Historial['prestamos'][number] | null>(null)
  const [sanciones, setSanciones] = useState<Sancion[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  const [recepcion, setRecepcion] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [errorRecepcion, setErrorRecepcion] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let vigente = true
    setCargando(true); setError('')
    void Promise.all([api.getDetallePrestamo(id), api.getBandejaSanciones('TODAS',0,'',undefined,id)]).then(([p,s]) => {
      if (vigente) { setPrestamo(p); setSanciones(s.registros) }
    }).catch((e) => { if (vigente) { setPrestamo(null); setError(mensajeDeError(e)) } })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [id, revision])
  async function registrar(inspeccion: NuevaInspeccionDevolucion) {
    if (enviando) return
    setEnviando(true); setErrorRecepcion('')
    try {
      await devolver(id, inspeccion)
      setRecepcion(false); setMensaje(prestamo?.estado === 'ACTIVO' ? 'Devolución registrada.' : 'Inspección registrada.'); setRevision((v) => v+1)
    } catch (e) { setErrorRecepcion(mensajeDeError(e)) }
    finally { setEnviando(false) }
  }
  return <div className="pagina-expediente">
    <Volver a="/mi-actividad?tab=prestamos" />
    <header className="page-header"><div><span className="sobrelinea">HISTORIAL DEL PRÉSTAMO</span><h1>Un préstamo, toda su historia</h1><p>Entrega, devolución, inspección y decisiones relacionadas.</p></div></header>
    {error && <p className="aviso error-aviso" role="alert">{error}</p>}
    {mensaje && <p className="aviso correcto-aviso" role="status">{mensaje}</p>}
    {cargando ? <EstadoCarga mensaje="Consultando préstamo…" tipo="detalle" /> : prestamo && <div className="expediente-grid">
      <section className="panel"><DetallePrestamo prestamo={prestamo} expandido />
        {puedeDevolver && prestamo.estado === 'ACTIVO' && <button className="boton primario" onClick={() => { setRecepcion(true); setErrorRecepcion('') }}>Registrar devolución</button>}
        {puedeDevolver && prestamo.estado === 'DEVUELTO' && prestamo.devolucion && !prestamo.inspeccion && <button className="boton primario" onClick={() => { setRecepcion(true); setErrorRecepcion('') }}>Registrar inspección</button>}
      </section>
      <section className="panel"><RecorridoPrestamo prestamo={prestamo} sanciones={sanciones} /></section>
    </div>}
    {recepcion && prestamo && <PanelLateral titulo={prestamo.estado === 'ACTIVO' ? 'Registrar devolución' : 'Registrar inspección'} cerrar={() => setRecepcion(false)} ocupado={enviando}>
      {errorRecepcion && <p className="aviso error-aviso" role="alert">{errorRecepcion}</p>}
      <FormularioInspeccion bien={`${prestamo.titulo} · ${prestamo.barcode}`} persona={prestamo.prestatario} vencimiento={prestamo.vencimiento}
        fechaDevolucion={prestamo.devolucion} soloInspeccion={prestamo.estado !== 'ACTIVO'}
        puedeSancionar={puedeGestionar} enviando={enviando} confirmar={registrar} cancelar={() => setRecepcion(false)} />
    </PanelLateral>}
  </div>
}
