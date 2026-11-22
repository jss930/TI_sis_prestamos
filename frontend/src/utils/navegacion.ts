import type { Pagina, PermisoOperativo } from '../types'

export function puedeVerPersonas(permisos: PermisoOperativo[]) {
  return permisos.some((p) => ['GESTIONAR_USUARIOS', 'VALIDAR_USUARIO_PROVISIONAL', 'ADMINISTRAR_SISTEMA'].includes(p))
}

export function opcionesNavegacion(permisos: PermisoOperativo[], validada: boolean, publica: boolean): Pagina[] {
  if (publica) return ['catalogo']
  if (!validada) return ['catalogo', 'avisos']
  const opciones: Pagina[] = []
  if (permisos.length) opciones.push('resumen')
  opciones.push('catalogo')
  if (permisos.includes('ADMINISTRAR_SISTEMA')) opciones.push('reservas')
  if (permisos.includes('REGISTRAR_PRESTAMO') || permisos.includes('REGISTRAR_DEVOLUCION')) opciones.push('prestamos')
  if (puedeVerPersonas(permisos)) opciones.push('personas')
  if (permisos.includes('ADMINISTRAR_SISTEMA')) opciones.push('historial')
  if (permisos.includes('ADMINISTRAR_SISTEMA') && permisos.includes('GESTIONAR_SANCIONES')) opciones.push('sanciones')
  if (permisos.includes('ADMINISTRAR_SISTEMA')) opciones.push('calendario')
  opciones.push('avisos')
  opciones.push('actividad')
  return opciones
}
