import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, mensajeDeError } from '../services/api'
import type { RegistroAuditoria, Usuario } from '../types'
import { fechaHoraLima } from '../utils/format'
import EstadoCarga from './EstadoCarga'

function descripcion(r: RegistroAuditoria) {
  const eventos: Record<string,string> = { PrestamoRegistradoEvent:'Préstamo registrado', PrestamoDevueltoEvent:'Devolución registrada',
    PrestamoDevueltoConRetrasoEvent:'Devolución fuera de plazo', EjemplarDevueltoEvent:'Estado del ejemplar actualizado',
    ReservaAprobadaEvent:'Reserva aprobada', ReservaSolicitadaEvent:'Reserva solicitada', ReservaCanceladaEvent:'Reserva cancelada',
    ReservaAceptadaEvent:'Reserva entregada', ReservaExpiradaEvent:'Reserva expirada sin sanción', SancionRegistradaEvent:'Decisión registrada',
    SancionCumplidaEvent:'Sanción cumplida', UsuarioValidadoEvent:'Cuenta validada', UsuarioSuspendidoEvent:'Cuenta suspendida', PermisoOtorgadoEvent:'Permiso concedido' }
  if (r.tipo === 'EVENTO') return eventos[r.accion] ?? 'Actualización de negocio'
  if (r.ruta.includes('inspeccion-devolucion') || r.ruta.endsWith('/devolucion')) return 'Recepción e inspección de devolución'
  if (r.ruta.includes('/sanciones')) return r.ruta.endsWith('/revocar') ? 'Revocación de sanción' : r.ruta.endsWith('/pago') ? 'Confirmación de pago' : r.accion === 'PATCH' ? 'Corrección de sanción' : 'Gestión de una decisión'
  if (r.ruta.includes('/auth')) return 'Acceso a la cuenta'
  if (r.ruta.includes('/reservas')) return 'Gestión de reserva'
  if (r.ruta.includes('/prestamos')) return 'Registro de préstamo'
  if (r.ruta.includes('/usuarios')) return 'Gestión de cuenta y permisos'
  if (r.ruta.includes('/catalogo') || r.ruta.includes('/inventario')) return 'Gestión de catálogo o ejemplares'
  if (r.ruta.includes('/avisos')) return 'Actualización de avisos'
  return 'Operación de biblioteca'
}
function enlaceRelacionado(r: RegistroAuditoria) {
  const uuid = '[0-9a-f-]{36}'
  const prestamo = r.ruta.match(new RegExp(`/prestamos/(${uuid})`,'i'))?.[1]
  if (prestamo) return `/prestamos/${prestamo}`
  const sancion = r.ruta.match(new RegExp(`/sanciones/(${uuid})`,'i'))?.[1]
  if (sancion) return `/sanciones?sancion=${sancion}`
  if (r.tipo === 'EVENTO') {
    try { const p=JSON.parse(r.detalle)?.prestamoId?.value; if (typeof p === 'string' && /^[0-9a-f-]{36}$/i.test(p)) return `/prestamos/${p}` } catch { /* Registro legado sin JSON. */ }
  }
  return null
}
export default function Auditoria({ usuarios }: { usuarios: Usuario[] }) {
  const [pagina, setPagina] = useState(0)
  const [referencia, setReferencia] = useState('')
  const [filtro, setFiltro] = useState('')
  const [tipo, setTipo] = useState('OPERACION')
  const [filas, setFilas] = useState<RegistroAuditoria[]>([])
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [cargando, setCargando] = useState(false)
  useEffect(() => {
    let activo = true
    setCargando(true); setError('')
    void api.getAuditoria(pagina,filtro,tipo).then((r) => { if (activo) setFilas(r) })
      .catch((e) => { if (activo) { setFilas([]); setError(mensajeDeError(e)) } })
      .finally(() => { if (activo) setCargando(false) })
    return () => { activo = false }
  }, [pagina,filtro,tipo])
  return <section className="panel no-imprimir"><h2>Trazabilidad de operaciones</h2><p>Responsables, resultados y accesos directos a los expedientes. Solo administración.</p>
    <form className="formulario filtros-compactos" onSubmit={(e) => { e.preventDefault(); setPagina(0); setFiltro(referencia) }}>
      <label>Persona o referencia<input maxLength={120} placeholder="Nombre del responsable o referencia copiada" value={referencia} onChange={(e) => setReferencia(e.target.value)} /></label>
      <label>Mostrar<select value={tipo} onChange={(e) => { setTipo(e.target.value); setPagina(0) }}><option value="OPERACION">Operaciones</option><option value="EVENTO">Eventos de negocio</option><option value="">Ambos</option></select></label>
      <button className="boton secundario" disabled={cargando}>Buscar</button>
    </form>
    {error && <p role="alert">{error}</p>}{aviso && <p role="status">{aviso}</p>}
    {cargando ? <EstadoCarga mensaje="Consultando auditoría…" /> : <ol className="linea-tiempo">{filas.map((r) => {
      const enlace=enlaceRelacionado(r)
      return <li key={r.id}><strong>{descripcion(r)}</strong><small>{fechaHoraLima(r.fecha)} · {usuarios.find((u) => u.id === r.operadorId)?.nombreCompleto ?? (r.operadorId ? 'Cuenta registrada' : 'Proceso interno o acceso sin identificar')}</small>
        <p><span className={`estado-caso ${r.resultado && r.resultado >= 400 ? 'pendiente' : 'resuelto'}`}>{r.tipo === 'EVENTO' ? 'Hecho de negocio' : r.resultado && r.resultado >= 400 ? 'No completada' : 'Completada'}</span></p>
        <div className="acciones-fila">{enlace && <Link className="boton secundario" to={enlace}>Abrir expediente relacionado →</Link>}
          {r.correlacion && <button className="boton terciario" onClick={() => {
            void navigator.clipboard.writeText(r.correlacion!).then(() => setAviso('Referencia copiada. Pégala en el buscador para agrupar los eventos de esta operación.'))
              .catch(() => setAviso('El navegador no permitió copiar la referencia.'))
          }}>Copiar referencia de seguimiento</button>}</div>
      </li>
    })}</ol>}
    {!cargando && !filas.length && <p>Sin registros para esta consulta.</p>}
    <footer className="paginacion"><span>Página {pagina+1}</span><div><button className="boton terciario" disabled={cargando || pagina === 0} onClick={() => setPagina(pagina-1)}>Anterior</button>
      <button className="boton secundario" disabled={cargando || filas.length < 20} onClick={() => setPagina(pagina+1)}>Siguiente</button></div></footer>
  </section>
}
