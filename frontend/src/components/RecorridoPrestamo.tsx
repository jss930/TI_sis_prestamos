import type { Historial, Sancion } from '../types'
import { etiquetaMotivo, fechaHoraLima } from '../utils/format'
import AccesoExpediente from './AccesoExpediente'

export default function RecorridoPrestamo({ prestamo, sanciones }: {
  prestamo: Historial['prestamos'][number]; sanciones: Sancion[]
}) {
  return <section><h2>Recorrido y decisiones</h2><ol className="linea-tiempo">
    <li><strong>Entrega registrada</strong><small>{fechaHoraLima(prestamo.entrega)} · {prestamo.operador}</small>
      <p>Se entregó {prestamo.titulo} · {prestamo.barcode} a {prestamo.prestatario}.</p></li>
    <li><strong>Vencimiento acordado</strong><small>{fechaHoraLima(prestamo.vencimiento)}</small></li>
    {prestamo.devolucion && <li><strong>Devolución recibida</strong><small>{fechaHoraLima(prestamo.devolucion)} · {prestamo.inspeccion?.recibidoPor ?? 'Biblioteca'}</small>
      <AccesoExpediente tipo="inspeccion" id={prestamo.id}>Ver inspección y observaciones</AccesoExpediente></li>}
    {sanciones.map((s) => <li key={s.id}><strong>{s.estado === 'ANULADA' ? 'Decisión revocada, sin efecto' : etiquetaMotivo(s.motivo)}</strong>
      <p>{s.estado === 'ANULADA' ? 'No hay suspensión ni multa por este registro.'
        : `${s.diasSuspension} día(s) de suspensión · ${s.multa ? `S/ ${s.multa.toFixed(2)}` : 'Sin multa'}`}</p>
      <AccesoExpediente tipo="sancion" id={s.id} className="boton secundario">Ver decisión y auditoría</AccesoExpediente>
    </li>)}
  </ol>{!sanciones.length && <p>No se registraron sanciones vinculadas a este préstamo.</p>}</section>
}
