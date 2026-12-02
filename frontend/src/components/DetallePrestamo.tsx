import type { Historial } from '../types'
import { fechaHoraLima } from '../utils/format'

export default function DetallePrestamo({ prestamo, expandido = false }: { prestamo: Historial['prestamos'][number] | null; expandido?: boolean }) {
  if (!prestamo) return <span>Registro histórico sin préstamo vinculado</span>
  const p = prestamo
  return <details open={expandido}><summary>{p.titulo} · {p.barcode}</summary>
    <dl>
      <dt>Préstamo</dt><dd>{p.id}</dd>
      <dt>Prestado a</dt><dd>{p.prestatario}</dd>
      <dt>Entregado por</dt><dd>{p.operador}</dd>
      <dt>Entrega / vencimiento (Lima)</dt><dd>{fechaHoraLima(p.entrega)} → {fechaHoraLima(p.vencimiento)}</dd>
      <dt>Devolución (Lima)</dt><dd>{p.devolucion ? fechaHoraLima(p.devolucion) : 'Pendiente'}</dd>
      <dt>Inspección</dt><dd>{p.inspeccion
        ? `${p.inspeccion.estadoFisico} · Recibió: ${p.inspeccion.recibidoPor} · ${p.inspeccion.observaciones || 'Sin observaciones'}${p.inspeccion.accesoriosFaltantes ? ' · Accesorios faltantes' : ''}`
        : 'Sin inspección registrada'}</dd>
    </dl>
  </details>
}
