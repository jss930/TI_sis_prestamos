import { textoLegible } from '../utils/presentacion'
import type {
  DatosCuentaPendiente,
  NuevaInspeccionDevolucion,
  InspeccionDevolucion,
  CatalogoItem,
  Historial,
  Ejemplar,
  EstadoFisico,
  NuevoEquipoCatalogo,
  NuevoEjemplar,
  NuevoLibroCatalogo,
  NuevoOtroCatalogo,
  NuevoPrestamo,
  NuevoUsuarioCuenta,
  PermisoOperativo,
  Prestamo,
  ProblemDetail,
  Reserva,

  Sancion,
  Usuario,
  DatosSancion, CambioSancion, Incidencia, Aviso, Calendario,
} from '../types'

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'
).replace(/\/+$/, '')

const MENSAJES_POR_CODIGO: Record<string, string> = {
  PRESTAMO_REQUERIDO: 'Aplica la sanción desde una devolución inspeccionada; debe quedar vinculada a un préstamo.',
  INSPECCION_REQUERIDA: 'Primero registra la devolución y su inspección.',
  RETRASO_INSUFICIENTE: 'El retraso no supera la hora de tolerancia; no corresponde sanción por retraso.',
  HORARIO_REQUERIDO: 'Selecciona la fecha y hora inicial y final.',
  DIA_NO_HABIL: 'Solo se atiende de lunes a viernes, sin feriados ni cierres institucionales.',
  ANTICIPACION_INSUFICIENTE: 'La reserva debe hacerse con al menos 30 minutos de anticipación.',
  DURACION_RESERVA_INSUFICIENTE: 'La reserva debe durar al menos una hora.',
  DURACION_PRESTAMO_INSUFICIENTE: 'El préstamo debe durar al menos una hora.',
  HORARIO_INVALIDO: 'La hora final debe ser posterior a la inicial.',
  DURACION_RESERVA_EXCEDIDA: 'La reserva supera el plazo permitido para su lugar de uso.',
  FUERA_DE_HORARIO: 'El horario de atención es de 07:00 a 20:00.',
  REPROGRAMACION_FUERA_DE_PLAZO: 'Solo puedes reprogramar hasta una hora antes del inicio.',
  RECOJO_ANTICIPADO: 'El bien se entrega desde la hora inicial reservada.',
  ADMINISTRADOR_REQUERIDO: 'Solo un administrador puede atender reservas.',
  EJEMPLAR_RESERVADO_EN_HORARIO: 'No hay ejemplares libres durante el horario seleccionado. Prueba otro horario.',
  ENTREGA_FUTURA_NO_PERMITIDA: 'La entrega presencial no puede registrarse en el futuro.',
  VENCIMIENTO_INVALIDO: 'La devolución prevista debe ser posterior a la entrega.',
  PLAZO_PRESTAMO_EXCEDIDO: 'La devolución prevista supera el plazo permitido para este tipo de préstamo.',
  CODIGO_INSTITUCIONAL_REQUERIDO: 'Completa el código universitario o de personal antes de validar la cuenta.',
  CODIGO_INSTITUCIONAL_DUPLICADO: 'Ya existe una cuenta con ese código institucional.',
  CORRECCION_PENDIENTE: 'La persona debe corregir sus datos y enviarlos a revisión antes de validar su cuenta.',
  REVISION_REQUERIDA: 'Confirma que revisaste los datos de la cuenta.',
  SOLICITUD_EXPIRADA: 'El plazo de recogida venció. El ejemplar se liberará automáticamente.',
  SOLICITUD_DUPLICADA: 'Ya tienes una solicitud activa para este artículo.',
  SANCION_ACTIVA: 'El usuario tiene una sanción activa. Debe cumplirla antes de un nuevo préstamo.',
  USUARIO_NO_HABILITADO: 'La cuenta del usuario no está validada para solicitar préstamos.',
  USUARIO_NO_VALIDADO: 'La cuenta debe estar validada para realizar esta operación.',
  AUTOPRESTAMO_NO_PERMITIDO: 'El operador no puede registrar un préstamo a su propia cuenta.',
  EJEMPLAR_NO_DISPONIBLE: 'No hay ejemplares libres durante el horario seleccionado. Prueba otro horario.',
  EJEMPLAR_YA_PRESTADO: 'El ejemplar ya tiene un préstamo activo.',
  PRESTAMO_VENCIDO_PENDIENTE: 'El usuario tiene un préstamo vencido sin devolver.',
  LIMITE_PRESTAMOS: 'El usuario alcanzó el máximo de préstamos simultáneos.',
  LIMITE_RESERVAS: 'El usuario alcanzó el máximo de reservas activas.',
  DOMICILIO_NO_PERMITIDO: 'El perfil no puede llevar este tipo de bien a domicilio.',
  OPERADOR_NO_HABILITADO: 'El operador no tiene permiso para realizar esta operación.',
  ITEM_INACTIVO: 'El bien está fuera de circulación.',
  RECURSO_NO_ENCONTRADO: 'No se encontró el recurso solicitado.',
  VALIDACION: 'Revisa los campos del formulario.',
  PETICION_INVALIDA: 'La solicitud no se pudo interpretar.',
  ERROR_INTERNO: 'Ocurrió un error interno en el servidor.',
  SIN_CONEXION:
    'No se pudo conectar con la API. Verifica que el backend esté ejecutándose en http://localhost:8080.',
}

export class ApiError extends Error {
  readonly status: number
  readonly codigo: string
  readonly campos?: Record<string, string>
  readonly operacionId?: string

  constructor(status: number, codigo: string, mensaje: string, campos?: Record<string, string>, operacionId?: string) {
    super(mensaje)
    this.name = 'ApiError'
    this.status = status
    this.codigo = codigo
    this.campos = campos
    this.operacionId = operacionId
  }
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof ApiError) return textoLegible(error.message, 'No se pudo completar la operación.')
  if (error instanceof Error) return textoLegible(error.message, 'No se pudo completar la operación.')
  return 'No se pudo completar la solicitud.'
}

async function solicitar<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const token = localStorage.getItem('biblioteca_token')
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let respuesta: Response
  try {
    respuesta = await fetch(`${API_BASE_URL}${ruta}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'SIN_CONEXION', MENSAJES_POR_CODIGO.SIN_CONEXION)
  }

  const texto = await respuesta.text()
  let datos: unknown = null
  if (texto) {
    try {
      datos = JSON.parse(texto)
    } catch {
      datos = texto
    }
  }

  if (!respuesta.ok) {
    const problema =
      typeof datos === 'object' && datos !== null ? (datos as ProblemDetail) : null
    const codigo = problema?.codigo ?? `HTTP_${respuesta.status}`
    const detalle =
      problema?.detail ??
      (typeof datos === 'string' ? datos : 'La API rechazó la solicitud.')
    throw new ApiError(
      respuesta.status,
      codigo,
      MENSAJES_POR_CODIGO[codigo] ?? detalle,
      problema?.campos,
      respuesta.headers.get('X-Operacion-Id') ?? undefined,
    )
  }

  return datos as T
}

export const api = {
  getBandejaPrestamos: (filtros: { vista: string; estado: string; modalidad: string; busqueda: string; pagina: number }) =>
    solicitar<import('../types').BandejaPrestamos>(`/prestamos/bandeja?${new URLSearchParams({
      ...filtros, pagina: String(filtros.pagina), tamano: '10',
    })}`),
  getBandejaSanciones: (vista = 'ACTIVAS', pagina = 0, busqueda = '', usuarioId?: string, prestamoId?: string) => {
    const p = new URLSearchParams({ vista, pagina: String(pagina), busqueda })
    if (usuarioId) p.set('usuarioId', usuarioId)
    if (prestamoId) p.set('prestamoId', prestamoId)
    return solicitar<import('../types').BandejaSanciones>(`/sanciones/bandeja?${p}`)
  },
  getSancion: (id: string) => solicitar<Sancion>(`/sanciones/${id}`),
  getIncidencia: (id: string) => solicitar<Incidencia>(`/sanciones/incidencias/${id}`),
  getBandejaIncidencias: (pagina = 0, busqueda = '', usuarioId?: string) => {
    const p = new URLSearchParams({ pagina: String(pagina), busqueda })
    if (usuarioId) p.set('usuarioId', usuarioId)
    return solicitar<{ registros: Incidencia[]; total: number; pagina: number }>(`/sanciones/incidencias/bandeja?${p}`)
  },
  getDetallePrestamo: (id: string) => solicitar<import('../types').Historial['prestamos'][number]>(`/prestamos/${id}/detalle`),
  getAuditoria: (pagina = 0, referencia = '', tipo = '') => solicitar<import('../types').RegistroAuditoria[]>(`/auditoria?pagina=${pagina}&referencia=${encodeURIComponent(referencia)}&tipo=${tipo}`),
  getDevoluciones: (pagina = 0) => solicitar<import('../types').Historial['prestamos']>(`/prestamos/devoluciones?pagina=${pagina}`),
  getAvisos: (pagina = 0, categoria = '', soloNoLeidos = false) => solicitar<{ avisos: Aviso[]; noLeidos: number; total: number }>(`/avisos?pagina=${pagina}&categoria=${categoria}&soloNoLeidos=${soloNoLeidos}`),
  leerAviso: (id: string) => solicitar<void>(`/avisos/${id}/leer`, { method: 'POST' }),
  leerTodosAvisos: () => solicitar<void>('/avisos/leer-todos', { method: 'POST' }),
  getCalendario: (anio: number) => solicitar<Calendario>(`/calendario?anio=${anio}`),
  guardarCierre: (fecha: string, motivo: string) => solicitar<void>(`/calendario/cierres/${fecha}`, { method: 'POST', body: JSON.stringify({ motivo }) }),
  quitarCierre: (fecha: string) => solicitar<void>(`/calendario/cierres/${fecha}`, { method: 'DELETE' }),
  getIncidencias: () => solicitar<Incidencia[]>('/sanciones/incidencias'),
  descartarIncidencia: (id: string, motivo: string) => solicitar<void>(`/sanciones/incidencias/${id}/descartar`, { method: 'POST', body: JSON.stringify({ motivo }) }),
  crearSancion: (s: DatosSancion & { usuarioId: string; prestamoId?: string }) =>
    solicitar<Sancion>('/sanciones', { method: 'POST', body: JSON.stringify(s) }),
  modificarSancion: (id: string, s: DatosSancion & { justificacion: string; reactivar?: boolean }) =>
    solicitar<Sancion>(`/sanciones/${id}`, { method: 'PATCH', body: JSON.stringify(s) }),
  accionSancion: (id: string, accion: 'revocar' | 'pago' | 'cumplir', motivo: string) =>
    solicitar<Sancion>(`/sanciones/${id}/${accion}`, { method: 'POST', body: JSON.stringify({ motivo }) }),
  historialSancion: (id: string) => solicitar<CambioSancion[]>(`/sanciones/${id}/historial`),
  getHistorial: (tipo: 'general' | 'usuario' | 'ejemplar', id: string,
    filtros: { desde: string; hasta: string; estado: string; busqueda?: string }, pagina = 0, completo = false) => {
    const parametros = new URLSearchParams()
    for (const [clave, valor] of Object.entries(filtros)) if (valor) parametros.set(clave, valor)
    parametros.set('pagina', String(pagina)); parametros.set('tamano', '10'); parametros.set('completo', String(completo))
    const ruta = tipo === 'general' ? 'general' : `${tipo === 'usuario' ? 'usuarios' : 'ejemplares'}/${encodeURIComponent(id)}`
    return solicitar<Historial>(`/reportes/${ruta}?${parametros}`)
  },
  getInspeccionesDevolucion: () => solicitar<InspeccionDevolucion[]>('/inspecciones-devolucion'),
  inspeccionarDevolucion: (id: string, inspeccion: NuevaInspeccionDevolucion) =>
    solicitar<InspeccionDevolucion>(`/prestamos/${id}/inspeccion-devolucion`, {
      method: 'POST', body: JSON.stringify(inspeccion),
    }),
  getCatalogo: () => solicitar<CatalogoItem[]>('/catalogo'),
  getUsuarios: () => solicitar<Usuario[]>('/usuarios'),
  getEjemplares: () => solicitar<Ejemplar[]>('/inventario/ejemplares'),
  getPrestamos: () => solicitar<Prestamo[]>('/prestamos?estado=ACTIVO'),
  getSanciones: () => solicitar<Sancion[]>('/sanciones'),
  crearPrestamo: (prestamo: NuevoPrestamo) =>
    solicitar<Prestamo>('/prestamos', {
      method: 'POST',
      body: JSON.stringify(prestamo),
    }),
  devolverPrestamo: (id: string, estadoFisico: EstadoFisico = 'DISPONIBLE') =>
    solicitar<Prestamo>(`/prestamos/${id}/devolucion`, {
      method: 'POST',
      body: JSON.stringify({ estadoFisico }),
    }),

  // Catalogo
  crearLibroCatalogo: (libro: NuevoLibroCatalogo) =>
    solicitar<CatalogoItem>('/catalogo/libros', {
      method: 'POST',
      body: JSON.stringify(libro),
    }),
  crearEquipoCatalogo: (equipo: NuevoEquipoCatalogo) =>
    solicitar<CatalogoItem>('/catalogo/equipos', {
      method: 'POST',
      body: JSON.stringify(equipo),
    }),
  crearOtroCatalogo: (otro: NuevoOtroCatalogo) =>
    solicitar<CatalogoItem>('/catalogo/otros', {
      method: 'POST',
      body: JSON.stringify(otro),
    }),
  actualizarTituloCatalogo: (id: string, titulo: string) =>
    solicitar<CatalogoItem>(`/catalogo/${id}/titulo`, {
      method: 'PATCH',
      body: JSON.stringify({ titulo }),
    }),
  activarCatalogo: (id: string) =>
    solicitar<CatalogoItem>(`/catalogo/${id}/activar`, { method: 'POST' }),
  desactivarCatalogo: (id: string) =>
    solicitar<CatalogoItem>(`/catalogo/${id}/desactivar`, { method: 'POST' }),

  // Usuarios
  registrarCuenta: (usuario: NuevoUsuarioCuenta) =>
    solicitar<Usuario>('/usuarios', {
      method: 'POST',
      body: JSON.stringify(usuario),
    }),
  validarUsuario: (id: string, operadorId: string) =>
    solicitar<Usuario>(`/usuarios/${id}/validar`, {
      method: 'POST',
      body: JSON.stringify({ operadorId, datosRevisados: true }),
    }),
  solicitarCorreccionCuenta: (id: string, observaciones: string) => solicitar<Usuario>(`/usuarios/${id}/solicitar-correccion`, {
    method: 'POST', body: JSON.stringify({ observaciones }),
  }),
  actualizarDatosCuenta: (id: string, datos: DatosCuentaPendiente) => solicitar<Usuario>(`/usuarios/${id}/datos-pendientes`, {
    method: 'PATCH', body: JSON.stringify(datos),
  }),
  suspenderUsuario: (id: string, operadorId: string, motivo: string) =>
    solicitar<Usuario>(`/usuarios/${id}/suspender`, {
      method: 'POST',
      body: JSON.stringify({ operadorId, motivo }),
    }),
  reactivarUsuario: (id: string, operadorId: string) =>
    solicitar<Usuario>(`/usuarios/${id}/reactivar`, {
      method: 'POST',
      body: JSON.stringify({ operadorId }),
    }),
  otorgarPermisoUsuario: (id: string, operadorId: string, permiso: PermisoOperativo) =>
    solicitar<Usuario>(`/usuarios/${id}/permisos`, {
      method: 'POST',
      body: JSON.stringify({ operadorId, permiso }),
    }),
  revocarPermisoUsuario: (id: string, permiso: PermisoOperativo, operadorId: string) =>
    solicitar<Usuario>(`/usuarios/${id}/permisos/${permiso}?operadorId=${operadorId}`, {
      method: 'DELETE',
    }),

  // Inventario
  cambiarEstadoEjemplar: (id: string, estadoFisico: EstadoFisico, motivo: string) =>
    solicitar<Ejemplar>(`/inventario/ejemplares/${id}/estado`, {
      method: 'PATCH', body: JSON.stringify({ estadoFisico, motivo }),
    }),
  crearEjemplar: (ejemplar: NuevoEjemplar) =>
    solicitar<Ejemplar>('/inventario/ejemplares', {
      method: 'POST',
      body: JSON.stringify(ejemplar),
    }),
  darDeBajaEjemplar: (id: string, motivo: string) =>
    solicitar<Ejemplar>(`/inventario/ejemplares/${id}/baja`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),

  // Reservas
  login: (email: string, password: string) =>
    solicitar<{ token: string; usuario: Usuario }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getReservas: (prestatarioId?: string, estado?: string) => {
    const params = new URLSearchParams()
    if (prestatarioId) params.set('prestatarioId', prestatarioId)
    if (estado) params.set('estado', estado)
    const qs = params.toString()
    return solicitar<Reserva[]>(`/reservas${qs ? `?${qs}` : ''}`)
  },
  solicitarReserva: (catalogoItemId: string, lugarUso: 'EN_CAMPUS' | 'DOMICILIO', inicioReserva: string, finReserva: string) =>
    solicitar<Reserva>('/reservas', {
      method: 'POST',
      body: JSON.stringify({ catalogoItemId, lugarUso, inicioReserva, finReserva }),
    }),
  aceptarReserva: (id: string) =>
    solicitar<Reserva>(`/reservas/${id}/aceptar`, {
      method: 'POST',
    }),
  entregarSolicitud: (id: string) => solicitar<Reserva>(`/reservas/${id}/entregar`, { method: 'POST' }),
  denegarReserva: (id: string, motivo: string) =>
    solicitar<Reserva>(`/reservas/${id}/denegar`, {
      method: 'POST',
      body: JSON.stringify({ motivo }),
    }),
  cancelarReserva: (id: string) =>
    solicitar<Reserva>(`/reservas/${id}/cancelar`, {
      method: 'POST',
    }),
  reprogramarReserva: (id: string, inicioReserva: string, finReserva: string) =>
    solicitar<Reserva>(`/reservas/${id}/horario`, {
      method: 'PATCH', body: JSON.stringify({ inicioReserva, finReserva }),
    }),
}

export const API_BASE_URL_PUBLICA = API_BASE_URL
