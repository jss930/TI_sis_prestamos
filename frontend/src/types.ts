export type Pagina =
  | 'avisos'
  | 'prestamo-detalle'
  | 'actividad'
  | 'resumen'
  | 'mi-cuenta'
  | 'personas'
  | 'catalogo'
  | 'mis-prestamos'
  | 'mis-reservas'
  | 'prestamos'
  | 'sanciones'
  | 'administracion'
  | 'reservas'
  | 'catalogo-gestion'
  | 'catalogo-nuevo'
  | 'catalogo-editar'
  | 'ejemplar-nuevo'
  | 'reserva-nueva'
  | 'prestamo-nuevo'
  | 'historial'

export interface Sesion {
  nombre: string
  email: string
  publica: boolean
  id?: string
  token?: string
  permisos?: PermisoOperativo[]
  rolAcceso?: RolAcceso
}

export type TipoItem = 'LIBRO' | 'EQUIPO' | 'OTRO'

export type EstadoCuenta = 'PROVISIONAL' | 'VALIDADO' | 'SUSPENDIDO'

export type PerfilPrestatario = 'ALUMNO' | 'DOCENTE' | 'ADMINISTRATIVO'

export type RolAcceso = 'ESTUDIANTE' | 'DOCENTE' | 'ADMINISTRATIVO' | 'ADMINISTRADOR'

export type PermisoOperativo =
  | 'ADMINISTRAR_SISTEMA'
  | 'REGISTRAR_PRESTAMO'
  | 'REGISTRAR_DEVOLUCION'
  | 'VALIDAR_USUARIO_PROVISIONAL'
  | 'GESTIONAR_CATALOGO'
  | 'GESTIONAR_SANCIONES'
  | 'GESTIONAR_USUARIOS'

export type EstadoFisico = 'DISPONIBLE' | 'RESERVADO' | 'PRESTADO' | 'DANADO' | 'PERDIDO' | 'BAJA'

export type EstadoPrestamo = 'ACTIVO' | 'DEVUELTO' | 'PERDIDO'

export type LugarUso = 'EN_CAMPUS' | 'DOMICILIO'

export type MotivoSancion = 'RETRASO' | 'DANO' | 'PERDIDA'

export type EstadoSancion = 'ACTIVA' | 'CUMPLIDA' | 'ANULADA'

export type EstadoReserva = 'SOLICITADA' | 'APROBADA' | 'ATENDIDA' | 'EXPIRADA' | 'ACEPTADA' | 'DENEGADA' | 'CANCELADA'

export interface CatalogoDetalle {
  isbn: string | null
  autor: string | null
  editorial: string | null
  anioPublicacion: number | null
  marca: string | null
  modelo: string | null
  descripcion: string | null
}

export interface CatalogoItem {
  id: string
  titulo: string
  tipo: TipoItem
  activo: boolean
  detalle: CatalogoDetalle
}

export interface Usuario {
  id: string
  email: string
  nombreCompleto: string
  estado: EstadoCuenta
  perfil: PerfilPrestatario
  permisos: PermisoOperativo[]
  fechaAlta: string
  fechaValidacion: string | null
  motivoSuspension: string | null
  rolAcceso: RolAcceso
  codigoInstitucional: string | null
  validadoPorId: string | null
  observacionesRevision: string | null
  revisadoPorId: string | null
  fechaRevision: string | null
  correccionPendiente: boolean
}

export interface Ejemplar {
  id: string
  catalogoItemId: string
  barcode: string
  estadoFisico: EstadoFisico
  sala: string
  estante: string
  notas: string | null
}

export interface Prestamo {
  id: string
  operadorId: string
  prestatarioId: string
  ejemplarId: string
  fechaInicio: string
  fechaVencimiento: string
  fechaDevolucion: string | null
  lugarUso: LugarUso
  estado: EstadoPrestamo
  renovaciones: number
  vencido: boolean
  diasRetraso: number
  fechaHoraEntrega: string
  fechaHoraVencimiento: string
  fechaHoraDevolucion: string | null
}

export interface Historial {
  pagina: number
  tamano: number
  totalPrestamos: number
  totalReservas: number
  totalSanciones: number
  hayMas: boolean
  busqueda: string
  usuario: { id: string; nombre: string; codigo: string | null; perfil: string; estado: string } | null
  ejemplar: { id: string; titulo: string; barcode: string; estado: string } | null
  generadoEn: string
  desde: string | null
  hasta: string | null
  estado: EstadoPrestamo | null
  resumen: { totalPrestamos: number; activos: number; vencidos: number; devolucionesTardias: number; sancionesActivas: number }
  prestamos: Array<{
    id: string; prestatarioId: string; ejemplarId: string; prestatario: string; operador: string
    titulo: string; barcode: string; lugarUso: LugarUso; estado: EstadoPrestamo
    entrega: string; vencimiento: string; devolucion: string | null; renovaciones: number
    vencido: boolean; devolucionTardia: boolean
    inspeccion: { recibidoPor: string; estadoFisico: string; accesoriosFaltantes: boolean; observaciones: string; fecha: string } | null
  }>
  reservas: Array<{ id: string; prestatario: string; titulo: string; estado: string; inicio: string | null; fin: string | null; motivo: string | null }>
  sanciones: Array<{ id: string; persona: string; motivo: string; estado: string; inicio: string; fin: string; multa: number; observaciones: string | null; activa: boolean; diasSuspension: number; multaPagada: boolean; prestamo: Historial['prestamos'][number] | null }>
}

export type VistaPrestamos = 'TODOS' | 'ACTIVOS' | 'DEVUELTOS' | 'POR_INSPECCIONAR'
export interface BandejaPrestamos {
  registros: Historial['prestamos']; total: number; pagina: number; tamano: number
}

export interface Sancion {
  id: string
  usuarioId: string
  prestamoId: string | null
  motivo: MotivoSancion
  diasSuspension: number
  multa: number
  moneda: string
  fechaInicio: string
  fechaFin: string
  estado: EstadoSancion
  observaciones: string | null
  multaPagada: boolean
  prestamo: Historial['prestamos'][number] | null
  vigente: boolean
}

export interface BandejaSanciones {
  registros: Sancion[]; total: number; activas: number; historial: number; incidencias: number; pagina: number
}

export interface Reserva {
  id: string
  prestatarioId: string
  catalogoItemId: string
  estado: EstadoReserva
  operadorId: string | null
  prestamoId: string | null
  motivo: string | null
  fechaAlta: string
  fechaDecision: string | null
  ejemplarId: string | null
  fechaLimiteRetiro: string | null
  fechaEntrega: string | null
  entregadoPorId: string | null
  lugarUso: LugarUso
  inicioReserva: string | null
  finReserva: string | null
}

export interface NuevoEjemplar {
  catalogoItemId: string
  barcode: string
  sala: string
  estante: string
  notas?: string | null
}

export interface NuevoPrestamo {
  operadorId: string
  prestatarioId: string
  ejemplarId: string
  lugarUso: LugarUso
  fechaHoraEntrega: string
  fechaHoraVencimiento: string
}

export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  codigo?: string
  campos?: Record<string, string>
}

export interface NuevoLibroCatalogo {
  titulo: string
  isbn: string
  autor: string
  editorial: string
  anioPublicacion: number
}

export interface NuevoEquipoCatalogo {
  titulo: string
  marca: string
  modelo: string
}

export interface NuevoOtroCatalogo {
  titulo: string
  descripcion: string
}

export interface DatosCuentaPendiente {
  email: string
  nombreCompleto: string
  perfil: PerfilPrestatario
  codigoInstitucional: string
}

export interface NuevoUsuarioCuenta extends DatosCuentaPendiente {
  email: string
  nombreCompleto: string
  perfil: PerfilPrestatario
  password: string
}

export interface DatosBiblioteca {
  totalSancionesActivas?: number
  catalogo: CatalogoItem[]
  usuarios: Usuario[]
  ejemplares: Ejemplar[]
  prestamos: Prestamo[]
  sanciones: Sancion[]
  reservas: Reserva[]
}


export interface NuevaInspeccionDevolucion {
  estadoFisico: 'DISPONIBLE' | 'DANADO' | 'PERDIDO'
  accesoriosFaltantes: boolean
  observaciones: string
  sancion?: DatosSancion
}

export interface DatosSancion {
  motivo: MotivoSancion
  diasSuspension: number
  multa: number
  observaciones: string
}
export interface CambioSancion {
  id: string; operadorId: string; accion: string; motivo: string
  anterior: string; posterior: string; fecha: string
  responsable: string
  correlacion: string | null
}
export interface Incidencia {
  prestamoId: string; usuarioId: string; persona: string; detalle: string; diasSugeridos: number
  prestamo: Historial['prestamos'][number] | null
}
export interface Aviso {
  id: string; categoria: string; mensaje: string; ruta: string; leido: boolean; fecha: string
}
export interface RegistroAuditoria {
  id: string; correlacion: string | null; tipo: string; operadorId: string | null
  accion: string; ruta: string; resultado: number | null; detalle: string; fecha: string
}
export interface Calendario {
  feriados: string[]
  cierres: Array<{ fecha: string; motivo: string }>
}
export interface InspeccionDevolucion extends NuevaInspeccionDevolucion {
  prestamoId: string
  recibidoPorId: string
  fecha: string
  estadoResultante: EstadoFisico
}
