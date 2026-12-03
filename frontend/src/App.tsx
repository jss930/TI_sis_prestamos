import { useCallback, useEffect, useRef, useState } from 'react'
import BarraLateral from './components/BarraLateral'
import Encabezado from './components/Encabezado'
import EstadoCarga from './components/EstadoCarga'
import Login from './pages/Login'
import Resumen from './pages/Resumen'
import Personas from './pages/Personas'
import MiCuenta from './pages/MiCuenta'
import Catalogo from './pages/Catalogo'
import MisPrestamos from './pages/MisPrestamos'
import MisReservas from './pages/MisReservas'
import Reservas from './pages/Reservas'
import Prestamos from './pages/Prestamos'
import Sanciones from './pages/Sanciones'
import Avisos from './pages/Avisos'
import PrestamoDetalle from './pages/PrestamoDetalle'
import { configurarCierres } from './utils/plazos'
import Administracion from './pages/Administracion'
import ReservaNueva from './pages/ReservaNueva'
import CatalogoGestion from './pages/CatalogoGestion'
import CatalogoAlta from './pages/CatalogoAlta'
import EjemplarAlta from './pages/EjemplarAlta'
import PrestamoNuevo from './pages/PrestamoNuevo'
import CatalogoEditar from './pages/CatalogoEditar'
import Historial from './pages/Historial'
import MiActividad from './components/MiActividad'
import PanelExpediente from './components/PanelExpediente'
import Icono from './components/Icono'
import { opcionesNavegacion, puedeVerPersonas } from './utils/navegacion'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api, ApiError, mensajeDeError } from './services/api'
import type {
  DatosBiblioteca,
  DatosCuentaPendiente,
  LugarUso,
  NuevaInspeccionDevolucion,
  NuevoEquipoCatalogo,
  NuevoLibroCatalogo,
  NuevoOtroCatalogo,
  NuevoPrestamo,
  NuevoUsuarioCuenta,
  Pagina,
  Sesion,
} from './types'

const DATOS_VACIOS: DatosBiblioteca = {
  catalogo: [],
  usuarios: [],
  ejemplares: [],
  prestamos: [],
  sanciones: [],
  reservas: [],
}

export default function App() {
  const navegar = useNavigate()
  const location = useLocation()
  const segmentosRuta = location.pathname.split('/').filter(Boolean)
  const catalogoItemIdRuta = segmentosRuta[0] === 'catalogo'
    ? segmentosRuta[1]
    : segmentosRuta[0] === 'admin' && segmentosRuta[1] === 'catalogo'
      ? segmentosRuta[2]
      : undefined
  const [sesion, setSesion] = useState<Sesion | null>(() => {
    try {
      const raw = localStorage.getItem('biblioteca_sesion')
      return raw ? (JSON.parse(raw) as Sesion) : null
    } catch {
      return null
    }
  })
  const rutas: Record<Pagina, string> = {
    avisos: '/avisos', 'prestamo-detalle': '/prestamos/:id',
    actividad: '/mi-actividad',
    resumen: '/', 'mi-cuenta': '/mi-cuenta', personas: '/personas', catalogo: '/catalogo',
    'mis-prestamos': '/mis-prestamos', 'mis-reservas': '/mis-reservas', prestamos: '/prestamos',
    sanciones: '/sanciones', administracion: '/administracion', reservas: '/reservas',
    'catalogo-gestion': '/admin/catalogo', 'catalogo-nuevo': '/admin/catalogo/nuevo',
    'catalogo-editar': location.pathname,
    'ejemplar-nuevo': location.pathname, 'reserva-nueva': location.pathname, 'prestamo-nuevo': '/prestamos/nuevo',
    historial: '/historial',
  }
  const rutasEstaticas = [
    '/', '/mi-cuenta', '/personas', '/catalogo', '/mis-prestamos', '/mis-reservas',
    '/prestamos', '/prestamos/nuevo', '/sanciones', '/administracion', '/reservas',
    '/admin/catalogo', '/admin/catalogo/nuevo', '/historial', '/mi-actividad', '/avisos',
  ]
  const rutaConocida = rutasEstaticas.includes(location.pathname)
    || /^\/admin\/catalogo\/[^/]+\/(editar|ejemplares\/nuevo)$/.test(location.pathname)
    || /^\/catalogo\/[^/]+\/reservar$/.test(location.pathname)
    || /^\/prestamos\/[^/]+$/.test(location.pathname)
  const pagina: Pagina = location.pathname === '/' ? 'resumen'
    : location.pathname === '/admin/catalogo' ? 'catalogo-gestion'
    : location.pathname === '/admin/catalogo/nuevo' ? 'catalogo-nuevo'
    : /^\/admin\/catalogo\/[^/]+\/editar$/.test(location.pathname) ? 'catalogo-editar'
    : /^\/admin\/catalogo\/[^/]+\/ejemplares\/nuevo$/.test(location.pathname) ? 'ejemplar-nuevo'
    : /^\/catalogo\/[^/]+\/reservar$/.test(location.pathname) ? 'reserva-nueva'
    : location.pathname === '/prestamos/nuevo' ? 'prestamo-nuevo'
    : /^\/prestamos\/[^/]+$/.test(location.pathname) ? 'prestamo-detalle'
    : location.pathname === '/historial' ? 'historial'
    : location.pathname === '/mi-actividad' ? 'actividad'
    : (Object.entries(rutas).find(([, ruta]) => ruta === location.pathname)?.[0] as Pagina | undefined) ?? 'catalogo'
  const irA = (destino: Pagina) => navegar(rutas[destino] ?? '/catalogo')
  const [datos, setDatos] = useState<DatosBiblioteca>(DATOS_VACIOS)
  const [cargando, setCargando] = useState(true)
  const [errorCarga, setErrorCarga] = useState<string | null>(null)
  const cargaActual = useRef(0)
  const [avisosNoLeidos, setAvisosNoLeidos] = useState(0)
  const [versionAvisos, setVersionAvisos] = useState(0)
  useEffect(() => {
    if (!sesion || sesion.publica) { setAvisosNoLeidos(0); return }
    let activo = true
    const cargar = () => void api.getAvisos().then((r) => { if (activo) setAvisosNoLeidos(r.noLeidos) }).catch(() => { if (activo) setAvisosNoLeidos(0) })
    cargar()
    const intervalo = window.setInterval(cargar, 60000)
    return () => { activo=false; window.clearInterval(intervalo) }
  }, [sesion?.id, sesion?.publica, versionAvisos])

  const cargarDatos = useCallback(async (silencioso = false) => {
    const carga = ++cargaActual.current
    if (!silencioso) setCargando(true)
    setErrorCarga(null)
    try {
      const anio = new Date().getFullYear()
      await Promise.all([anio, anio+1].map(async (a) => {
        const calendario=await api.getCalendario(a)
        configurarCierres(a, calendario.cierres.map((c) => c.fecha))
      }))
      const [catalogo, usuarios, ejemplares, prestamos, sanciones, reservas] = await Promise.all([
        api.getCatalogo(),
        api.getUsuarios(),
        api.getEjemplares(),
        localStorage.getItem('biblioteca_token') ? api.getPrestamos() : Promise.resolve([]),
        localStorage.getItem('biblioteca_token') ? api.getBandejaSanciones('ACTIVAS') : Promise.resolve({ registros: [], activas: 0 }),
        localStorage.getItem('biblioteca_token') ? api.getReservas() : Promise.resolve([]),
      ])
      if (carga === cargaActual.current) setDatos({ catalogo, usuarios, ejemplares, prestamos, sanciones: sanciones.registros, totalSancionesActivas: sanciones.activas, reservas })
    } catch (error) {
      if (carga !== cargaActual.current) return
      setDatos((actual) => ({ ...actual, prestamos: [], sanciones: [], reservas: [] }))
      if (error instanceof ApiError && error.status === 401) {
        setSesion(null)
        localStorage.removeItem('biblioteca_sesion')
        localStorage.removeItem('biblioteca_token')
      }
      setErrorCarga(mensajeDeError(error))
    } finally {
      if (carga === cargaActual.current) setCargando(false)
    }
  }, [])

  useEffect(() => {
    void cargarDatos()
  }, [cargarDatos])

  const usuarioActual = sesion && !sesion.publica
    ? datos.usuarios.find((usuario) => usuario.id === sesion.id || usuario.email === sesion.email) ?? null
    : null
  const permisosActuales = usuarioActual?.permisos ?? sesion?.permisos ?? []
  const rolActual = usuarioActual?.rolAcceso ?? sesion?.rolAcceso
  const esPersonal =
    usuarioActual?.estado === 'VALIDADO' && permisosActuales.length > 0
  const misPrestamos = usuarioActual
    ? datos.prestamos.filter((prestamo) => prestamo.prestatarioId === usuarioActual.id)
    : []

  const actualizarDatosCuenta = useCallback(async (id: string, datosCuenta: DatosCuentaPendiente) => {
    const actualizado = await api.actualizarDatosCuenta(id, datosCuenta)
    if (usuarioActual?.id === id) {
      setSesion((anterior) => {
        if (!anterior) return anterior
        const nueva = { ...anterior, nombre: actualizado.nombreCompleto, email: actualizado.email }
        localStorage.setItem('biblioteca_sesion', JSON.stringify(nueva))
        return nueva
      })
    }
    await cargarDatos(true)
  }, [cargarDatos, usuarioActual?.id])

  const solicitarCorreccionCuenta = useCallback(async (id: string, observaciones: string) => {
    await api.solicitarCorreccionCuenta(id, observaciones)
    await cargarDatos(true)
  }, [cargarDatos])

  const crearPrestamo = useCallback(
    async (nuevoPrestamo: NuevoPrestamo) => {
      await api.crearPrestamo(nuevoPrestamo)
      await cargarDatos(true)
    },
    [cargarDatos],
  )

  const devolverPrestamo = useCallback(
    async (id: string, inspeccion: NuevaInspeccionDevolucion) => {
      const registrada = await api.inspeccionarDevolucion(id, inspeccion)
      await cargarDatos(true)
      return registrada
    },
    [cargarDatos],
  )

  const solicitarReserva = useCallback(
    async (catalogoItemId: string, lugarUso: LugarUso, inicioReserva: string, finReserva: string) => {
      await api.solicitarReserva(catalogoItemId, lugarUso, inicioReserva, finReserva)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const cancelarReserva = useCallback(
    async (id: string) => {
      if (!usuarioActual?.id) return
      await api.cancelarReserva(id)
      await cargarDatos(true)
    },
    [cargarDatos, usuarioActual],
  )
  const aceptarReserva = useCallback(
    async (id: string) => {
      if (!usuarioActual?.id) return
      await api.aceptarReserva(id)
      await cargarDatos(true)
    },
    [cargarDatos, usuarioActual],
  )
  const denegarReserva = useCallback(
    async (id: string, motivo: string) => {
      if (!usuarioActual?.id) return
      await api.denegarReserva(id, motivo)
      await cargarDatos(true)
    },
    [cargarDatos, usuarioActual],
  )


  useEffect(() => {
    if (cargando) return
    if (usuarioActual && usuarioActual.estado !== 'VALIDADO' && !['catalogo','mi-cuenta','avisos'].includes(pagina)) {
      navegar('/catalogo', { replace: true })
      return
    }
    if (pagina === 'prestamos' && !permisosActuales.includes('REGISTRAR_PRESTAMO') && !permisosActuales.includes('REGISTRAR_DEVOLUCION')) {
      navegar('/catalogo', { replace: true })
    }
    if (pagina === 'reservas' && !permisosActuales.includes('ADMINISTRAR_SISTEMA')) {
      navegar('/catalogo', { replace: true })
    }
    if (pagina === 'prestamo-nuevo' && !permisosActuales.includes('REGISTRAR_PRESTAMO')) {
      navegar('/catalogo', { replace: true })
    }
    if (['catalogo-gestion', 'catalogo-nuevo', 'catalogo-editar', 'ejemplar-nuevo'].includes(pagina)
        && !permisosActuales.includes('GESTIONAR_CATALOGO')) {
      navegar('/catalogo', { replace: true })
    }
    if (pagina === 'reserva-nueva' && usuarioActual?.estado !== 'VALIDADO') {
      navegar('/catalogo', { replace: true })
    }
  }, [cargando, pagina, permisosActuales, usuarioActual, navegar])

  const crearLibroCatalogo = useCallback(
    async (libro: NuevoLibroCatalogo) => {
      await api.crearLibroCatalogo(libro)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const crearEquipoCatalogo = useCallback(
    async (equipo: NuevoEquipoCatalogo) => {
      await api.crearEquipoCatalogo(equipo)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const crearOtroCatalogo = useCallback(
    async (otro: NuevoOtroCatalogo) => {
      await api.crearOtroCatalogo(otro)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const actualizarTituloCatalogo = useCallback(async (id: string, titulo: string) => {
    await api.actualizarTituloCatalogo(id, titulo); await cargarDatos(true)
  }, [cargarDatos])
  const activarCatalogo = useCallback(
    async (id: string) => {
      await api.activarCatalogo(id)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const desactivarCatalogo = useCallback(
    async (id: string) => {
      await api.desactivarCatalogo(id)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const crearEjemplar = useCallback(
    async (ejemplar: import('./types').NuevoEjemplar) => {
      await api.crearEjemplar(ejemplar)
      await cargarDatos(true)
    },
    [cargarDatos],
  )

  const crearUsuarioCuenta = useCallback(
    async (usuario: NuevoUsuarioCuenta) => {
      await api.registrarCuenta(usuario)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const validarUsuarioCuenta = useCallback(
    async (id: string) => {
      await api.validarUsuario(id, usuarioActual?.id ?? sesion?.id ?? '')
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const suspenderUsuarioCuenta = useCallback(
    async (id: string, motivo: string) => {
      await api.suspenderUsuario(id, usuarioActual?.id ?? sesion?.id ?? '', motivo)
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  const reactivarUsuarioCuenta = useCallback(
    async (id: string) => {
      await api.reactivarUsuario(id, usuarioActual?.id ?? sesion?.id ?? '')
      await cargarDatos(true)
    },
    [cargarDatos],
  )
  function cerrarSesion() {
    ++cargaActual.current
    setCargando(false)
    setSesion(null)
    localStorage.removeItem('biblioteca_sesion')
    localStorage.removeItem('biblioteca_token')
    setDatos((actual) => ({ ...actual, prestamos: [], sanciones: [], reservas: [] }))
    navegar('/')
  }

  if (!sesion) {
    return (
      <Login
        alIngresar={(nuevaSesion) => {
          const usuario = datos.usuarios.find((item) => item.email === nuevaSesion.email)
          const sesionCompleta = {
            ...nuevaSesion,
            id: usuario?.id ?? nuevaSesion.id,
            permisos: usuario?.permisos ?? nuevaSesion.permisos ?? [],
            rolAcceso: usuario?.rolAcceso ?? nuevaSesion.rolAcceso,
          }
          setSesion(sesionCompleta)
          localStorage.setItem('biblioteca_sesion', JSON.stringify(sesionCompleta))
          if (nuevaSesion.token) localStorage.setItem('biblioteca_token', nuevaSesion.token)
          void cargarDatos(true)
          navegar(nuevaSesion.publica ? '/catalogo' : '/')
        }}
      />
    )
  }

  const soloCatalogo = sesion.publica
  const paginaActual = soloCatalogo ? 'catalogo' : pagina
  const opcionesDisponibles = opcionesNavegacion(permisosActuales, usuarioActual?.estado === 'VALIDADO', soloCatalogo)
  const seccionOrigen = (location.state as { seccion?: Pagina } | null)?.seccion
  const seccionPrestamo = seccionOrigen && opcionesDisponibles.includes(seccionOrigen)
    ? seccionOrigen : opcionesDisponibles.includes('prestamos') ? 'prestamos' : 'actividad'

  function renderPagina() {
    const gestionarSanciones = permisosActuales.includes('GESTIONAR_SANCIONES')
    const permitido = paginaActual === 'catalogo'
      || (paginaActual === 'avisos' && !!usuarioActual)
      || (paginaActual === 'mi-cuenta' && !!usuarioActual)
      || (usuarioActual?.estado === 'VALIDADO' && (
        ['mis-prestamos', 'mis-reservas', 'historial', 'actividad', 'prestamo-detalle'].includes(paginaActual)
        || paginaActual === 'resumen'
        || (paginaActual === 'personas' && puedeVerPersonas(permisosActuales))
        || (paginaActual === 'prestamos' && (permisosActuales.includes('REGISTRAR_PRESTAMO') || permisosActuales.includes('REGISTRAR_DEVOLUCION')))
        || (paginaActual === 'prestamo-nuevo' && permisosActuales.includes('REGISTRAR_PRESTAMO'))
        || (['reservas', 'administracion'].includes(paginaActual) && permisosActuales.includes('ADMINISTRAR_SISTEMA'))
         || (paginaActual === 'sanciones' && gestionarSanciones)
        || (['catalogo-gestion', 'catalogo-nuevo', 'catalogo-editar', 'ejemplar-nuevo'].includes(paginaActual) && permisosActuales.includes('GESTIONAR_CATALOGO'))
        || paginaActual === 'reserva-nueva'
      ))
    if (!permitido) return <div className="aviso" role="alert">No tienes permiso para esta pantalla. Usa el menú para continuar.</div>
    switch (paginaActual) {
      case 'avisos':
        return <Avisos permisos={permisosActuales} actualizarContador={() => setVersionAvisos((v) => v+1)} />
      case 'prestamo-detalle':
        return <PrestamoDetalle id={segmentosRuta[1]} puedeGestionar={gestionarSanciones} puedeDevolver={permisosActuales.includes('REGISTRAR_DEVOLUCION')} devolver={devolverPrestamo} />
      case 'historial':
        return <Historial usuarioId={usuarioActual?.id ?? ''} administrador={permisosActuales.includes('ADMINISTRAR_SISTEMA')}
          usuarios={datos.usuarios} ejemplares={datos.ejemplares} catalogo={datos.catalogo} />
      case 'resumen':
        return esPersonal ? <Resumen datos={datos} irA={irA} permisos={permisosActuales} />
          : <section className="panel"><h2>Hola, {usuarioActual?.nombreCompleto}</h2><p>Encuentra un recurso o consulta tus movimientos.</p>
            <div className="acciones-fila"><Link className="boton primario" to="/catalogo">Explorar catálogo</Link><Link className="boton secundario" to="/mi-actividad?tab=reservas">Mis reservas</Link><Link className="boton secundario" to="/mi-actividad?tab=prestamos">Mis préstamos</Link></div></section>
      case 'mi-cuenta':
        return <MiCuenta usuario={usuarioActual} actualizar={actualizarDatosCuenta} />
      case 'sanciones':
        return <Sanciones sanciones={datos.sanciones} usuarios={datos.usuarios} usuarioId={new URLSearchParams(location.search).get('usuario') ?? undefined} puedeGestionar actualizar={() => cargarDatos(true)} />
      case 'personas':
        return <Personas
            usuarios={datos.usuarios}
            permisos={permisosActuales}
            operadorId={usuarioActual?.id ?? null}
            crearUsuario={crearUsuarioCuenta}
            validarUsuario={validarUsuarioCuenta}
            solicitarCorreccion={solicitarCorreccionCuenta}
            actualizarDatos={actualizarDatosCuenta}
            suspenderUsuario={suspenderUsuarioCuenta}
            reactivarUsuario={reactivarUsuarioCuenta}
            otorgarPermiso={async (id, permiso) => { await api.otorgarPermisoUsuario(id, usuarioActual?.id ?? '', permiso); await cargarDatos(true) }}
            revocarPermiso={async (id, permiso) => { await api.revocarPermisoUsuario(id, permiso, usuarioActual?.id ?? ''); await cargarDatos(true) }}
          />
      case 'actividad':
      case 'mis-prestamos':
      case 'mis-reservas':
        return (
          <MiActividad prestamos={
          <MisPrestamos
            prestamos={misPrestamos}
            catalogo={datos.catalogo}
            ejemplares={datos.ejemplares}
          />} reservas={<MisReservas reservas={datos.reservas} catalogo={datos.catalogo}
            usuarioId={usuarioActual?.id ?? null} perfil={usuarioActual?.perfil ?? 'ALUMNO'}
            cancelarReserva={cancelarReserva}
            reprogramarReserva={async (id, inicio, fin) => { await api.reprogramarReserva(id, inicio, fin); await cargarDatos(true) }} />}
          historial={<Historial usuarioId={usuarioActual?.id ?? ''} administrador={false}
            usuarios={datos.usuarios} ejemplares={datos.ejemplares} catalogo={datos.catalogo} />}
            sanciones={<Sanciones sanciones={datos.sanciones} usuarios={datos.usuarios} usuarioId={usuarioActual?.id} />} />
        )
      case 'catalogo':
        return (
          <Catalogo
            catalogo={datos.catalogo}
            ejemplares={datos.ejemplares}
            puedeReservar={!soloCatalogo && usuarioActual?.estado === 'VALIDADO'}
            puedeGestionar={permisosActuales.includes('GESTIONAR_CATALOGO')}
            itemsReservados={datos.reservas
              .filter((r) => r.prestatarioId === usuarioActual?.id && (r.estado === 'SOLICITADA' || r.estado === 'APROBADA'))
              .map((r) => r.catalogoItemId)}
          />
        )
      case 'reserva-nueva':
        return <ReservaNueva itemId={catalogoItemIdRuta} catalogo={datos.catalogo} perfil={usuarioActual?.perfil ?? 'ALUMNO'} reservar={(id, lugar, inicio, fin) => usuarioActual?.id ? solicitarReserva(id, lugar, inicio, fin) : Promise.reject(new Error('Inicia sesión para reservar.'))} />
      case 'catalogo-gestion':
        return <CatalogoGestion catalogo={datos.catalogo} ejemplares={datos.ejemplares} activar={activarCatalogo} desactivar={desactivarCatalogo}
          puedeVerHistorial={permisosActuales.includes('ADMINISTRAR_SISTEMA')} actualizar={() => cargarDatos(true)} />
      case 'catalogo-nuevo':
        return <CatalogoAlta crearLibro={crearLibroCatalogo} crearEquipo={crearEquipoCatalogo} crearOtro={crearOtroCatalogo} />
      case 'catalogo-editar':
        return <CatalogoEditar itemId={catalogoItemIdRuta} catalogo={datos.catalogo} ejemplares={datos.ejemplares} actualizar={actualizarTituloCatalogo} recargar={() => cargarDatos(true)} />
      case 'ejemplar-nuevo':
        return <EjemplarAlta itemId={catalogoItemIdRuta} catalogo={datos.catalogo} crear={crearEjemplar} />
      case 'prestamo-nuevo':
        return <PrestamoNuevo usuarios={datos.usuarios} catalogo={datos.catalogo} ejemplares={datos.ejemplares} operadorId={usuarioActual?.id ?? ''} crear={crearPrestamo} />
      case 'prestamos':
        return (
          <Prestamos
             prestamos={datos.prestamos}
            puedeOperar={permisosActuales.includes('REGISTRAR_PRESTAMO')}
            puedeDevolver={permisosActuales.includes('REGISTRAR_DEVOLUCION')}
            puedeSancionar={gestionarSanciones}
            devolverPrestamo={devolverPrestamo}
          />
        )
      case 'reservas':
        return (
          <Reservas
            ejemplares={datos.ejemplares}
            prestamos={datos.prestamos}
            reservas={datos.reservas}
            usuarios={datos.usuarios}
            catalogo={datos.catalogo}
            operadorId={permisosActuales.includes('ADMINISTRAR_SISTEMA') ? usuarioActual?.id ?? null : null}
            puedeEntregar={permisosActuales.includes('REGISTRAR_PRESTAMO')}
            entregarSolicitud={async (id) => { await api.entregarSolicitud(id); await cargarDatos(true) }}
            aceptarReserva={aceptarReserva}
            denegarReserva={denegarReserva}
          />
        )
      case 'administracion':
        return <Administracion datos={datos} permisos={permisosActuales} />
      default:
        return <Resumen datos={datos} irA={irA} permisos={permisosActuales} />
    }
  }

  return (
    <div className="aplicacion">
      <BarraLateral
        pagina={['catalogo-gestion','catalogo-nuevo','catalogo-editar','ejemplar-nuevo','reserva-nueva'].includes(paginaActual) ? 'catalogo'
          : paginaActual === 'prestamo-detalle' ? seccionPrestamo
          : paginaActual === 'prestamo-nuevo' ? 'prestamos' : ['mis-prestamos', 'mis-reservas'].includes(paginaActual) ? 'actividad'
          : paginaActual}
        cambiarPagina={irA}
        cerrarSesion={cerrarSesion}
        sesion={sesion}
        soloCatalogo={soloCatalogo}
        permisos={permisosActuales}
        rolAcceso={rolActual}
        esPersonal={esPersonal}
        cuentaValidada={usuarioActual?.estado === 'VALIDADO'}
      />
      <main className="contenido">
        {!soloCatalogo && <div className="accesos-cabecera no-imprimir"><Link to="/avisos" className={`acceso-avisos${paginaActual === 'avisos' ? ' activo' : ''}`} aria-label={`Avisos, ${avisosNoLeidos} sin leer`}>
          <Icono nombre="avisos" /><span>Avisos</span>{avisosNoLeidos > 0 && <b className="nav-contador">{avisosNoLeidos}</b>}
        </Link></div>}
        {!['reserva-nueva','catalogo-gestion','catalogo-nuevo','catalogo-editar','ejemplar-nuevo','prestamo-nuevo','prestamo-detalle'].includes(paginaActual) && <Encabezado pagina={['mis-prestamos', 'mis-reservas'].includes(paginaActual) ? 'actividad' : paginaActual} publica={soloCatalogo} />}
        {usuarioActual?.estado === 'PROVISIONAL' && <div className="aviso" role="status">
          {usuarioActual.correccionPendiente ? 'Tu cuenta necesita correcciones antes de validarse.' : 'Tu cuenta está pendiente de validación. Puedes consultar el catálogo.'}
           <button className="enlace" type="button" onClick={() => navegar('/mi-cuenta')}>Revisar mi cuenta</button>
        </div>}
        {errorCarga && (
          <div className="aviso error-aviso">
            ⚠ {errorCarga}
            <button className="enlace" onClick={() => void cargarDatos()} type="button">
              Reintentar
            </button>
          </div>
        )}
        {cargando ? <EstadoCarga mensaje="Preparando tu biblioteca…" tipo={paginaActual === 'resumen' ? 'resumen' : paginaActual === 'catalogo' ? 'catalogo' : 'tabla'} /> : <div key={location.pathname} className="pagina-transicion">{!rutaConocida ? (
          <div className="empty-state pagina-no-encontrada">
            <span aria-hidden="true">404</span>
            <strong>Página no encontrada</strong>
            <p>La dirección no corresponde a una pantalla disponible.</p>
            <button className="boton primario" type="button" onClick={() => navegar('/catalogo', { replace: true })}>Volver al catálogo</button>
          </div>
        ) : renderPagina()}</div>}
      </main>
      {!cargando && !soloCatalogo && rutaConocida && usuarioActual?.estado === 'VALIDADO'
        && <PanelExpediente puedeGestionar={permisosActuales.includes('GESTIONAR_SANCIONES')} />}
    </div>
  )
}
