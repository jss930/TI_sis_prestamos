import { useEffect, useState } from 'react'
import { api, mensajeDeError } from '../services/api'
import type { Historial } from '../types'
import AccesoExpediente from './AccesoExpediente'
import EstadoCarga from './EstadoCarga'
import { fechaHoraLima } from '../utils/format'

export default function Devoluciones() {
  const [pagina, setPagina] = useState(0)
  const [filas, setFilas] = useState<Historial['prestamos']>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(true)
  useEffect(() => {
    let activo = true
    setCargando(true); setError('')
    void api.getDevoluciones(pagina).then((r) => { if (activo) setFilas(r) })
      .catch((e) => { if (activo) { setFilas([]); setError(mensajeDeError(e)) } })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [pagina])
  return <section className="panel"><h2>Historial de devoluciones</h2>
    <p>Incluye inspecciones y quién recibió el bien. Los registros se conservan, no se borran.</p>
    {error && <p role="alert">{error}</p>}
    {cargando ? <EstadoCarga mensaje="Consultando devoluciones…" /> : <>
      {!filas.length && <p>No hay devoluciones en esta página.</p>}
      {filas.map((p) => <article className="fila-caso" key={p.id}><div><strong>{p.prestatario}</strong><small>{p.titulo} · {p.barcode} · {p.devolucion && fechaHoraLima(p.devolucion)}</small></div>
        <div className="acciones-fila"><AccesoExpediente tipo="inspeccion" id={p.id} className="boton secundario">Ver inspección</AccesoExpediente>
          <AccesoExpediente tipo="historial" id={p.id}>Ver recorrido</AccesoExpediente></div></article>)}
    </>}
    <div className="acciones-fila"><button className="boton secundario" disabled={cargando || pagina === 0} onClick={() => setPagina(pagina-1)}>Anterior</button>
      <span>Página {pagina+1}</span><button className="boton secundario" disabled={cargando || filas.length < 20} onClick={() => setPagina(pagina+1)}>Siguiente</button></div>
  </section>
}
