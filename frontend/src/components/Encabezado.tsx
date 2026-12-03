import type { Pagina } from '../types'

const TITULOS: Record<Pagina, [string, string]> = {
  avisos: ['Avisos', 'Movimientos de tu cuenta, reservas, préstamos y sanciones.'],
  'prestamo-detalle': ['Detalle del préstamo', 'Entrega, devolución y decisiones relacionadas.'],
  actividad: ['Mi actividad', 'Tus préstamos activos, reservas e historial personal.'],
   resumen: ['Inicio', 'Consulta la actividad de la biblioteca.'],
  'mi-cuenta': ['Mi cuenta', 'Consulta el estado y los datos de tu cuenta institucional.'],
  personas: ['Usuarios', 'Gestiona las cuentas de nuestra comunidad universitaria.'],
  catalogo: ['Catálogo', 'Libros, equipos y otros recursos disponibles.'],
  'mis-prestamos': ['Mis préstamos', 'Historial de préstamos de tu cuenta.'],
  'mis-reservas': ['Mis reservas', 'Consulta el estado de tus reservas.'],
  'reservas': ['Reservas', 'Revisa las solicitudes de nuestra comunidad.'],
  prestamos: ['Préstamos', 'Consulta las entregas y registra su devolución.'],
  sanciones: ['Sanciones', 'Revisa las decisiones de biblioteca.'],
  administracion: ['Panel administrador', 'Administra los recursos y la configuración de la biblioteca.'],
  'catalogo-gestion': ['Gestión del catálogo', 'Administra títulos y ejemplares.'],
  'catalogo-nuevo': ['Nuevo título', 'Registra un nuevo recurso.'],
  'catalogo-editar': ['Editar título', 'Actualiza la información principal.'],
  'ejemplar-nuevo': ['Nuevo ejemplar', 'Registra una copia física.'],
  'reserva-nueva': ['Nueva reserva', 'Selecciona un horario.'],
  'prestamo-nuevo': ['Nuevo préstamo', 'Registra una entrega presencial.'],
  historial: ['Reportes', 'Consulta el historial general, de una persona o de un ejemplar.'],
}

interface Props {
  pagina: Pagina
  publica?: boolean
}

export default function Encabezado({ pagina, publica = false }: Props) {
  const [titulo, subtitulo] = TITULOS[pagina]


  return (
    <header className="encabezado">
      <div>
        <p className="sobrelinea">BIBLIOTECA · UNSA</p>
        <h1>{publica ? 'Catálogo público' : titulo}</h1>
        <p>{publica ? 'Explora libros, equipos y recursos para seguir aprendiendo.' : subtitulo}</p>
      </div>
    </header>
  )
}
