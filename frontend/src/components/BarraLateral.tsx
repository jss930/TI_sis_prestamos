import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { Pagina, PermisoOperativo, RolAcceso, Sesion } from '../types'
import Icono from './Icono'
import SelectorTema from './SelectorTema'
import { iniciales } from '../utils/format'
import { opcionesNavegacion } from '../utils/navegacion'

interface Props {
  pagina: Pagina
  cambiarPagina: (pagina: Pagina) => void
  cerrarSesion: () => void
  sesion: Sesion
  soloCatalogo?: boolean
  permisos?: PermisoOperativo[]
  rolAcceso?: RolAcceso
  esPersonal?: boolean
  cuentaValidada?: boolean
}

export default function BarraLateral({ pagina, cambiarPagina, cerrarSesion, sesion,
  soloCatalogo = false, permisos = [], rolAcceso, cuentaValidada = true }: Props) {
  const [comprimida, setComprimida] = useState(() => localStorage.getItem('biblioteca_menu_compacto') === 'true')
  const location = useLocation()
  const navegar = useNavigate()
  const [actividadAbierta, setActividadAbierta] = useState(pagina === 'actividad')
  useEffect(() => { if (pagina === 'actividad') setActividadAbierta(true) }, [pagina])
  useEffect(() => {
    document.documentElement.dataset.menu = comprimida ? 'compacto' : 'abierto'
    localStorage.setItem('biblioteca_menu_compacto', String(comprimida))
    return () => { delete document.documentElement.dataset.menu }
  }, [comprimida])
  const opciones = opcionesNavegacion(permisos, cuentaValidada, soloCatalogo)
  const textos: Partial<Record<Pagina, string>> = {
    resumen: 'Inicio', catalogo: 'Catálogo', reservas: 'Reservas', prestamos: 'Préstamos',
    personas: 'Usuarios', historial: 'Reportes', actividad: 'Mi actividad',
    sanciones: 'Sanciones', avisos: 'Avisos',
  }
  function opcion(id: Pagina) {
    const activo = pagina === id
    const texto = textos[id]
    const icono = id === 'historial' ? 'reportes' : id
    return <button key={id} aria-label={texto} title={texto} type="button"
      aria-current={activo ? 'page' : undefined} className={activo ? 'activo' : ''}
      onClick={() => cambiarPagina(id)}>
      <span className="nav-icono"><Icono nombre={icono} /></span><span className="nav-texto">{texto}</span>
    </button>
  }
  function actividad() {
    const tab = location.pathname === '/mis-reservas' ? 'reservas' : location.pathname === '/mis-prestamos' ? 'prestamos' : new URLSearchParams(location.search).get('tab') ?? 'prestamos'
    return <div className="nav-grupo">
      <button type="button" className={pagina === 'actividad' ? 'activo' : ''} title="Mi actividad" aria-label="Mi actividad"
        aria-expanded={actividadAbierta && !comprimida} aria-controls="nav-actividad" onClick={() => {
          if (comprimida) { setComprimida(false); setActividadAbierta(true) }
          else setActividadAbierta((v) => !v)
        }}><span className="nav-icono"><Icono nombre="actividad" /></span><span className="nav-texto">Mi actividad</span><span className="nav-texto nav-chevron"><Icono nombre="desplegar" /></span></button>
      <div id="nav-actividad" className="nav-submenu nav-actividad" hidden={!actividadAbierta || comprimida}>
        {[['reservas', 'Reservas'], ['prestamos', 'Préstamos'], ['historial', 'Historial']].map(([id, texto]) => <button key={id} type="button"
          className={pagina === 'actividad' && tab === id ? 'activo' : ''} aria-current={pagina === 'actividad' && tab === id ? 'page' : undefined}
          title={`Mi actividad: ${texto}`} onClick={() => navegar(`/mi-actividad?tab=${id}`)}><span className="nav-texto">{texto}</span></button>)}
      </div>
    </div>
  }
  const gestion = (['reservas', 'prestamos', 'sanciones', 'personas'] as Pagina[]).filter((id) => opciones.includes(id))
  return <aside className={`barra-lateral${comprimida ? ' comprimida' : ''}`}>
    <div className="cabecera-navegacion">
      <div className="marca marca-escuela" role="img" aria-label="Escuela Profesional de Ciencia de la Computación · UNSA">
        <img className="logo-escuela logo-expandido" src={`${import.meta.env.BASE_URL}logo.png`} alt="" aria-hidden="true" width="481" height="274" />
        <img className="logo-escuela logo-compacto" src={`${import.meta.env.BASE_URL}logo-escuela.png`} alt="" aria-hidden="true" width="1600" height="1543" />
      </div>
      <button className="boton-icono alternar-menu" type="button" title={comprimida ? 'Expandir navegación' : 'Contraer navegación'} aria-label={comprimida ? 'Expandir navegación' : 'Contraer navegación'} aria-expanded={!comprimida} onClick={() => setComprimida(!comprimida)}><Icono nombre={comprimida ? 'menu' : 'contraer'} /></button>
    </div>
    <nav aria-label="Navegación principal">
      <div className="nav-seccion"><p className="nav-etiqueta">EXPLORAR</p>
        {opciones.filter((id) => ['resumen', 'catalogo'].includes(id)).map(opcion)}
      </div>
      {gestion.length > 0 && <div className="nav-seccion"><p className="nav-etiqueta">GESTIONAR</p>{gestion.map(opcion)}</div>}
      {(opciones.includes('historial') || opciones.includes('actividad')) && <div className="nav-seccion">
        {gestion.length > 0 && <p className="nav-etiqueta">CONSULTAR</p>}
        {opciones.includes('historial') && opcion('historial')}
        {opciones.includes('actividad') && actividad()}
      </div>}
    </nav>
    <div className="pie-navegacion">
      <SelectorTema />
      {!soloCatalogo && <button className={`usuario-mini acceso-cuenta${pagina === 'mi-cuenta' ? ' cuenta-activa' : ''}`}
        type="button" aria-label="Mi cuenta" title={`Mi cuenta · ${rolAcceso ?? 'Cuenta institucional'}`} aria-current={pagina === 'mi-cuenta' ? 'page' : undefined}
        onClick={() => cambiarPagina('mi-cuenta')}>
        <span className="avatar">{iniciales(sesion.nombre)}</span>
        <span className="usuario-datos"><strong>Mi cuenta</strong><small>{sesion.nombre}</small></span>
      </button>}
      <button aria-label="Cerrar sesión" title="Cerrar sesión" className="cerrar" onClick={cerrarSesion} type="button"><Icono nombre="salir" /><span className="nav-texto">Cerrar sesión</span></button>
    </div>
  </aside>
}
