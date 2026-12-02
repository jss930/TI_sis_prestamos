import { useEffect, useState } from 'react'
import { api, mensajeDeError } from '../services/api'
import type { Historial } from '../types'
import DetallePrestamo from './DetallePrestamo'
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
    {cargando ? <p role="status">Consultando devoluciones…</p> : <>
      {!filas.length && <p>No hay devoluciones en esta página.</p>}
      {filas.map((p) => <article className="aviso" key={p.id}><strong>{p.prestatario} · {p.devolucion && fechaHoraLima(p.devolucion)}</strong><DetallePrestamo prestamo={p} /></article>)}
    </>}
    <div className="acciones-fila"><button className="boton secundario" disabled={cargando || pagina === 0} onClick={() => setPagina(pagina-1)}>Anterior</button>
      <span>Página {pagina+1}</span><button className="boton secundario" disabled={cargando || filas.length < 20} onClick={() => setPagina(pagina+1)}>Siguiente</button></div>
  </section>
}
