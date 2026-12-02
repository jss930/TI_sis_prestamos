import { Link } from 'react-router-dom'
import Tabla, { type Columna } from '../components/Tabla'
import EtiquetaEstado from '../components/EtiquetaEstado'
import AccesoExpediente from '../components/AccesoExpediente'
import type { CatalogoItem, Ejemplar, Prestamo } from '../types'
import { etiquetaLugar, tituloDeEjemplar, fechaHoraLima } from '../utils/format'

export default function MisPrestamos({ prestamos, catalogo, ejemplares }: {
  prestamos: Prestamo[]; catalogo: CatalogoItem[]; ejemplares: Ejemplar[]
}) {
  const filas = prestamos.filter((p) => p.estado === 'ACTIVO').sort((a,b) => b.fechaHoraEntrega.localeCompare(a.fechaHoraEntrega))
  const columnas: Columna<Prestamo>[] = [
    { clave: 'bien', titulo: 'BIEN', render: (p) => <div className="celda-principal"><strong>{tituloDeEjemplar(ejemplares, catalogo, p.ejemplarId)}</strong><small>{etiquetaLugar(p.lugarUso)}</small></div> },
    { clave: 'entrega', titulo: 'ENTREGA', render: (p) => fechaHoraLima(p.fechaHoraEntrega) },
    { clave: 'vence', titulo: 'VENCIMIENTO', render: (p) => fechaHoraLima(p.fechaHoraVencimiento) },
    { clave: 'estado', titulo: 'ESTADO', render: (p) => <EtiquetaEstado estado={p.vencido ? 'VENCIDO' : p.estado} /> },
    { clave: 'detalle', titulo: 'DETALLE', render: (p) => <AccesoExpediente tipo="historial" id={p.id}>Ver mi préstamo</AccesoExpediente> },
  ]
  return <section className="panel">
    <div className="panel-titulo"><div><h2>Mis préstamos activos</h2><p>{filas.length} pendientes de devolución. Los préstamos no admiten renovación.</p></div>
      <Link className="boton secundario" to="/mi-actividad?tab=historial">Ver historial y reporte</Link></div>
    <Tabla filas={filas} columnas={columnas} vacio="No tienes préstamos activos" />
  </section>
}
