import type { Historial } from '../types'
import { fechaHoraLima } from '../utils/format'
import { textoLegible } from '../utils/presentacion'
import AccesoExpediente from './AccesoExpediente'

export default function ResultadoInspeccion({ prestamo, acceso = true }: {
  prestamo: Historial['prestamos'][number]; acceso?: boolean
}) {
  const i = prestamo.inspeccion
  if (!i) return <p className="nota-informativa">Todavía no hay una inspección registrada para este préstamo. La recepción y sus observaciones aparecerán aquí cuando se devuelva el bien.</p>
  return <section className="inspeccion-resumen"><h4>Resultado de inspección</h4>
    <span className="estado-caso">{({ DISPONIBLE: 'En buen estado', DANADO: 'Con daños', PERDIDO: 'Pérdida registrada' } as Record<string,string>)[i.estadoFisico] ?? 'Estado no registrado'}</span>
    <p>{textoLegible(i.observaciones)}</p>
    {i.accesoriosFaltantes && <p>Se reportaron accesorios o componentes faltantes.</p>}
    <small>{fechaHoraLima(i.fecha)} · Inspeccionó: {i.recibidoPor}</small>
    {acceso && <div className="acciones-detalle"><AccesoExpediente tipo="inspeccion" id={prestamo.id}>Ver detalle de inspección</AccesoExpediente></div>}
  </section>
}
