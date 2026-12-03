import type { Historial, Sancion } from '../types'
import { etiquetaMotivo, fechaHoraLima, fechaCorta } from '../utils/format'
import { textoLegible } from '../utils/presentacion'

export default function RecorridoPrestamo({ prestamo, sanciones }: {
  prestamo: Historial['prestamos'][number]; sanciones: Sancion[]
}) {
  return <section><h2>Cronología</h2><ol className="linea-tiempo">
    <li><strong>Entrega registrada</strong><small>{fechaHoraLima(prestamo.entrega)} · {prestamo.operador}</small>
      <p>Se entregó {prestamo.titulo} · {prestamo.barcode} a {prestamo.prestatario}.</p></li>
    <li><strong>Vencimiento acordado</strong><small>{fechaHoraLima(prestamo.vencimiento)}</small></li>
    {prestamo.devolucion && <li><strong>Devolución recibida</strong><small>{fechaHoraLima(prestamo.devolucion)}</small>
      <p>{textoLegible(prestamo.inspeccion?.observaciones, 'Sin observaciones adicionales.')}</p></li>}
    {sanciones.map((s) => <li key={s.id}><strong>{s.estado === 'ANULADA' ? 'Decisión revocada, sin efecto' : etiquetaMotivo(s.motivo)}</strong>
      <p>{s.estado === 'ANULADA' ? 'No hay suspensión ni multa por este registro.'
        : `${s.diasSuspension} día(s) de suspensión · ${s.multa ? `S/ ${s.multa.toFixed(2)}` : 'Sin multa'}`}</p>
      <p>{textoLegible(s.observaciones)}</p>
      <small>{fechaCorta(s.fechaInicio)} — {fechaCorta(s.fechaFin)}</small>
      <small>Estado: {s.estado === 'ANULADA' ? 'Sin efecto' : s.estado === 'CUMPLIDA' ? 'Cumplida' : 'Activa'}{s.multa > 0 ? s.multaPagada ? ' · Multa pagada' : ' · Multa pendiente' : ''}</small>
    </li>)}
  </ol>{!sanciones.length && <p>No se registraron sanciones vinculadas a este préstamo.</p>}</section>
}
