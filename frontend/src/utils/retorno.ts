import type { Pagina } from '../types'

export function contextoRetorno(location: { pathname: string; search: string; state?: unknown }) {
  const ruta = location.pathname
  const seccion: Pagina = ruta.startsWith('/mi-actividad') || ruta.startsWith('/mis-') ? 'actividad'
    : ruta.startsWith('/sanciones') ? 'sanciones'
    : ruta.startsWith('/historial') ? 'historial'
    : ruta.startsWith('/personas') ? 'personas'
    : ruta.startsWith('/reservas') ? 'reservas'
    : ruta.startsWith('/catalogo') || ruta.startsWith('/admin/catalogo') ? 'catalogo'
    : 'prestamos'
  return { volverA: `${ruta}${location.search}`, seccion, ...(location.state ? { origen: location.state } : {}) }
}

export function rutaRetorno(state: unknown, alternativa: string) {
  const ruta = (state as { volverA?: unknown } | null)?.volverA
  return typeof ruta === 'string' && ruta.startsWith('/') && !ruta.startsWith('//') ? ruta : alternativa
}
