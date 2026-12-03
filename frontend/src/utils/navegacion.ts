import type { Pagina, PermisoOperativo } from '../types'

export function puedeVerPersonas(permisos: PermisoOperativo[]) {
  return permisos.some((p) => ['GESTIONAR_USUARIOS', 'VALIDAR_USUARIO_PROVISIONAL', 'ADMINISTRAR_SISTEMA'].includes(p))
}

/** Los avisos antiguos también respetan la separación entre gestión y actividad propia. */
export function destinoAviso(ruta: string, permisos: PermisoOperativo[]): string | null {
  if (!ruta.startsWith('/') || ruta.startsWith('//') || ruta.includes('\\')) return null
  const url = new URL(ruta, 'https://biblioteca.invalid')
  if (url.pathname === '/personas' && !puedeVerPersonas(permisos)) return null
  if (url.pathname === '/reservas' && !permisos.includes('ADMINISTRAR_SISTEMA')) return null
  if (url.pathname === '/sanciones' && !permisos.includes('GESTIONAR_SANCIONES')) return null
  if (!['/personas', '/reservas', '/sanciones', '/mi-cuenta', '/mi-actividad', '/mis-reservas', '/mis-prestamos'].includes(url.pathname)
      && !/^\/prestamos\/[0-9a-f-]{36}$/i.test(url.pathname)) return null
  return url.pathname + url.search
}

export function opcionesNavegacion(permisos: PermisoOperativo[], validada: boolean, publica: boolean): Pagina[] {
  if (publica) return ['catalogo']
  if (!validada) return ['catalogo', 'avisos']
  const opciones: Pagina[] = []
  opciones.push('resumen')
  opciones.push('catalogo')
  if (permisos.includes('ADMINISTRAR_SISTEMA')) opciones.push('reservas')
  if (permisos.includes('REGISTRAR_PRESTAMO') || permisos.includes('REGISTRAR_DEVOLUCION')) opciones.push('prestamos')
  if (puedeVerPersonas(permisos)) opciones.push('personas')
  if (permisos.includes('ADMINISTRAR_SISTEMA')) opciones.push('historial')
  if (permisos.includes('GESTIONAR_SANCIONES')) opciones.push('sanciones')
  opciones.push('avisos')
  opciones.push('actividad')
  return opciones
}
