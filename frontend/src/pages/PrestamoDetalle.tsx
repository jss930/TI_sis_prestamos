import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DetallePrestamo from '../components/DetallePrestamo'
import EstadoCarga from '../components/EstadoCarga'
import { api, mensajeDeError } from '../services/api'
import type { Historial, Sancion } from '../types'
import RecorridoPrestamo from '../components/RecorridoPrestamo'

export default function PrestamoDetalle({ id }: { id: string; puedeGestionar: boolean }) {
  const navegar = useNavigate()
  const [prestamo, setPrestamo] = useState<Historial['prestamos'][number] | null>(null)
  const [sanciones, setSanciones] = useState<Sancion[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  useEffect(() => {
    let vigente = true
    setCargando(true); setError('')
    void Promise.all([api.getDetallePrestamo(id), api.getBandejaSanciones('TODAS',0,'',undefined,id)]).then(([p,s]) => {
      if (vigente) { setPrestamo(p); setSanciones(s.registros) }
    }).catch((e) => { if (vigente) { setPrestamo(null); setError(mensajeDeError(e)) } })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [id])
  return <div className="pagina-expediente">
    <button className="volver" onClick={() => navegar(-1)}>← Volver</button>
    <header className="page-header"><div><span className="sobrelinea">HISTORIAL DEL PRÉSTAMO</span><h1>Un préstamo, toda su historia</h1><p>Entrega, devolución, inspección y decisiones relacionadas.</p></div></header>
    {error && <p className="aviso error-aviso" role="alert">{error}</p>}
    {cargando ? <EstadoCarga mensaje="Consultando préstamo…" tipo="detalle" /> : prestamo && <div className="expediente-grid">
      <section className="panel"><DetallePrestamo prestamo={prestamo} expandido /></section>
      <section className="panel"><RecorridoPrestamo prestamo={prestamo} sanciones={sanciones} /></section>
    </div>}
  </div>
}
