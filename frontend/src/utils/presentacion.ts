const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi

/** Presentacion de registros legados. Nunca modifica la evidencia almacenada. */
export function textoLegible(texto: string | null | undefined, alternativo = 'Sin observaciones adicionales') {
  if (!texto?.trim()) return alternativo
  const limpio = texto
    .replace(/Prestamo\s+[0-9a-f-]{36}\.\s*Estado:\s*\w+\.\s*Accesorios faltantes:\s*(true|false)\.\s*Dias sugeridos:\s*\d+\.\s*/gi, '')
    .replace(UUID, '')
    .replace(/(?:PrestamoId|UsuarioId)\[value=\]/g, '')
    .replace(/Ã±/g, 'ñ').replace(/Ã‘/g, 'Ñ').replace(/Ã¡/g, 'á').replace(/Ã©/g, 'é').replace(/Ã­/g, 'í').replace(/Ã³/g, 'ó').replace(/Ãº/g, 'ú')
    .trim()
  return limpio || alternativo
}

export function tiempoRetraso(minutos: number) {
  const dias = Math.floor(minutos / 1440)
  const horas = Math.floor((minutos % 1440) / 60)
  const resto = minutos % 60
  return [dias && `${dias} día(s)`, horas && `${horas} h`, resto && `${resto} min`].filter(Boolean).join(' ') || 'Sin retraso'
}

export function camposAuditoria(valor: string) {
  const etiquetas: Record<string, string> = { estado: 'Estado', motivo: 'Motivo', dias: 'Días', multa: 'Multa (S/)', pagada: 'Pago confirmado', inicio: 'Inicio', fin: 'Fin', observaciones: 'Observaciones' }
  const valores: Record<string, string> = { ACTIVA: 'Activa', ANULADA: 'Sin efecto', CUMPLIDA: 'Cumplida', RETRASO: 'Retraso', DANO: 'Daño', PERDIDA: 'Pérdida', true: 'Sí', false: 'No' }
  if (valor.trim().startsWith('{')) {
    try {
      return Object.entries(JSON.parse(valor) as Record<string, unknown>).flatMap(([clave,dato]) => etiquetas[clave]
        ? [{ etiqueta: etiquetas[clave], valor: valores[String(dato)] ?? textoLegible(dato == null ? '' : String(dato),'—') }] : [])
    } catch { return [] }
  }
  return valor.split(/;\s*(?=[A-Za-z]+=)/).flatMap((parte) => {
    const i = parte.indexOf('=')
    const clave = parte.slice(0, i).trim().toLowerCase()
    if (!etiquetas[clave]) return []
    const dato = parte.slice(i+1).trim()
    return [{ etiqueta: etiquetas[clave], valor: valores[dato] ?? textoLegible(dato, '—') }]
  })
}
