import type { Historial } from '../types'
import { fechaHoraLima } from '../utils/format'
import AccesoExpediente from './AccesoExpediente'
import ResultadoInspeccion from './ResultadoInspeccion'

export default function DetallePrestamo({ prestamo, expandido = false, mostrarInspeccion = true }: {
  prestamo: Historial['prestamos'][number] | null; expandido?: boolean; mostrarInspeccion?: boolean
}) {
  if (!prestamo) return <span>Registro histórico sin préstamo vinculado</span>
  const p = prestamo
  if (!expandido) return <div className="celda-principal"><strong>{p.titulo}</strong><small>{p.barcode}</small><AccesoExpediente tipo="historial" id={p.id}>Ver préstamo e historial</AccesoExpediente></div>
  return <section className="ficha-prestamo">
    <h3>{p.titulo}<small>{p.barcode} · {p.lugarUso === 'DOMICILIO' ? 'A domicilio' : 'En campus'}</small></h3>
    <dl className="datos-expediente">
      <div><dt>Prestado a</dt><dd>{p.prestatario}</dd></div>
      <div><dt>Entregado por</dt><dd>{p.operador}</dd></div>
      <div><dt>Entrega (Lima)</dt><dd>{fechaHoraLima(p.entrega)}</dd></div>
      <div><dt>Vencimiento (Lima)</dt><dd>{fechaHoraLima(p.vencimiento)}</dd></div>
      <div><dt>Devolución (Lima)</dt><dd>{p.devolucion ? fechaHoraLima(p.devolucion) : 'Pendiente de recepción'}</dd></div>
      <div><dt>Recibido por</dt><dd>{p.inspeccion?.recibidoPor ?? 'Sin recepción registrada'}</dd></div>
    </dl>
    {mostrarInspeccion && p.inspeccion && <ResultadoInspeccion prestamo={p} />}
  </section>
}
