import { useEffect, useState } from 'react'
import { api, mensajeDeError } from '../services/api'
import type { RegistroAuditoria, Usuario } from '../types'
import { fechaHoraLima } from '../utils/format'

export default function Auditoria({ usuarios }: { usuarios: Usuario[] }) {
  const [pagina, setPagina] = useState(0)
  const [referencia, setReferencia] = useState('')
  const [filtro, setFiltro] = useState('')
  const [filas, setFilas] = useState<RegistroAuditoria[]>([])
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)
  useEffect(() => {
    let activo = true
    setCargando(true); setError('')
    void api.getAuditoria(pagina, filtro).then((r) => { if (activo) setFilas(r) })
      .catch((e) => { if (activo) { setFilas([]); setError(mensajeDeError(e)) } })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [pagina, filtro])
  return <section className="panel no-imprimir"><h2>Trazabilidad de operaciones</h2>
    <p>Solo administración. Operaciones de escritura y eventos de negocio desde la actualización; no reconstruye eventos históricos.</p>
    <form onSubmit={(e) => { e.preventDefault(); setPagina(0); setFiltro(referencia) }}>
      <label>Referencia, ID de persona, préstamo u operación<input maxLength={120} value={referencia} onChange={(e) => setReferencia(e.target.value)} /></label>
      <button className="boton secundario" disabled={cargando}>Buscar</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {cargando ? <p role="status">Consultando auditoría…</p> : filas.map((r) => <details key={r.id}>
      <summary>{fechaHoraLima(r.fecha)} · {r.tipo} · {r.accion} · {r.resultado ?? 'Evento de negocio'}</summary>
      <p>Responsable: {usuarios.find((u) => u.id === r.operadorId)?.nombreCompleto ?? r.operadorId ?? 'Proceso interno o solicitud sin autenticar'}</p>
      <p>Ruta: {r.ruta} · Correlación: {r.correlacion ?? 'Proceso interno'}</p><pre style={{ whiteSpace: 'pre-wrap' }}>{r.detalle}</pre>
    </details>)}
    {!cargando && !filas.length && <p>Sin registros para esta consulta.</p>}
    <div className="acciones-fila"><button className="boton secundario" disabled={cargando || pagina === 0} onClick={() => setPagina(pagina-1)}>Anterior</button>
      <span>Página {pagina+1}</span><button className="boton secundario" disabled={cargando || filas.length < 20} onClick={() => setPagina(pagina+1)}>Siguiente</button></div>
  </section>
}
