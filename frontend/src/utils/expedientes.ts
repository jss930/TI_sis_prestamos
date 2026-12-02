export type TipoExpediente = 'prestamo' | 'inspeccion' | 'historial' | 'sancion'
export interface ReferenciaExpediente { tipo: TipoExpediente; id: string }
const TIPOS: TipoExpediente[] = ['prestamo', 'inspeccion', 'historial', 'sancion']

export function leerExpediente(parametros: URLSearchParams): ReferenciaExpediente | null {
  const tipo = parametros.get('expediente') as TipoExpediente
  const id = parametros.get('registro')
  return TIPOS.includes(tipo) && id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ? { tipo, id } : null
}

/** Conserva los filtros y la seleccion de la pantalla que origino el detalle. */
export function parametrosExpediente(actuales: URLSearchParams, destino: ReferenciaExpediente | null) {
  const nuevos = new URLSearchParams(actuales)
  nuevos.delete('expediente'); nuevos.delete('registro')
  if (destino) { nuevos.set('expediente', destino.tipo); nuevos.set('registro', destino.id) }
  return nuevos
}
