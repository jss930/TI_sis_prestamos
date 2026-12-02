import { useEffect, useState } from 'react'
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
  avisosNoLeidos?: number
}

export default function BarraLateral({ pagina, cambiarPagina, cerrarSesion, sesion,
  soloCatalogo = false, permisos = [], rolAcceso, cuentaValidada = true, avisosNoLeidos = 0 }: Props) {
  const enAtencion = pagina === 'reservas' || pagina === 'prestamos'
  const [atencionAbierta, setAtencionAbierta] = useState(enAtencion)
  const [comprimida, setComprimida] = useState(() => localStorage.getItem('biblioteca_menu_compacto') === 'true')
  useEffect(() => {
    document.documentElement.dataset.menu = comprimida ? 'compacto' : 'abierto'
    localStorage.setItem('biblioteca_menu_compacto', String(comprimida))
    return () => { delete document.documentElement.dataset.menu }
  }, [comprimida])
  useEffect(() => { if (enAtencion) setAtencionAbierta(true) }, [enAtencion])
  const opciones = opcionesNavegacion(permisos, cuentaValidada, soloCatalogo)
  const textos: Partial<Record<Pagina, string>> = {
    resumen: 'Resumen', catalogo: 'Catálogo', reservas: 'Reservas', prestamos: 'Préstamos y devoluciones',
    personas: 'Personas', historial: 'Reportes', actividad: 'Mi actividad',
    sanciones: 'Gestión de sanciones', avisos: 'Avisos',
  }
  function opcion(id: Pagina) {
    return <button key={id} aria-label={textos[id]} title={textos[id]} type="button"
      aria-current={pagina === id ? 'page' : undefined} className={pagina === id ? 'activo' : ''}
      onClick={() => cambiarPagina(id)}>
      <span className="nav-icono"><Icono nombre={id === 'actividad' ? 'mis-prestamos' : id} /></span><span className="nav-texto">{textos[id]}</span>{id === 'avisos' && avisosNoLeidos > 0 && <b className="nav-contador" aria-label={`${avisosNoLeidos} no leídos`}>{avisosNoLeidos}</b>}
    </button>
  }
  return <aside className={`barra-lateral${comprimida ? ' comprimida' : ''}`}>
    <div className="cabecera-navegacion">
      <div className="marca marca-escuela" role="img" aria-label="Escuela Profesional de Ciencia de la Computación · UNSA">
        <img className="logo-escuela logo-expandido" src={`${import.meta.env.BASE_URL}logo.png`} alt="" aria-hidden="true" width="481" height="274" />
        <img className="logo-escuela logo-compacto" src={`${import.meta.env.BASE_URL}logo-escuela.png`} alt="" aria-hidden="true" width="1600" height="1543" />
      </div>
      <button className="boton-icono alternar-menu" type="button" title={comprimida ? 'Expandir navegación' : 'Contraer navegación'} aria-label={comprimida ? 'Expandir navegación' : 'Contraer navegación'} aria-expanded={!comprimida} onClick={() => setComprimida(!comprimida)}><Icono nombre={comprimida ? 'menu' : 'contraer'} /></button>
    </div>
    <p className="nav-etiqueta">EXPLORAR</p>
    <nav aria-label="Navegación principal">
      {opciones.filter((id) => ['resumen', 'catalogo'].includes(id)).map(opcion)}
      {opciones.some((id) => ['reservas', 'prestamos'].includes(id)) && <div className="nav-grupo">
        <button type="button" className="nav-grupo-titulo" aria-expanded={atencionAbierta} aria-controls="nav-atencion"
           onClick={() => setAtencionAbierta((v) => !v)} title="Mostrar u ocultar Atención"><span className="nav-icono"><Icono nombre="prestamos" /></span><span className="nav-texto">Atención</span><b className="nav-texto nav-chevron" aria-hidden="true"><Icono nombre="contraer" /></b></button>
        <div id="nav-atencion" className="nav-submenu" hidden={!atencionAbierta}>
          {opciones.filter((id) => ['reservas', 'prestamos'].includes(id)).map(opcion)}
        </div>
      </div>}
      {opciones.filter((id) => ['personas', 'sanciones', 'historial', 'actividad', 'avisos'].includes(id)).map(opcion)}
    </nav>
    <div className="pie-navegacion">
      <SelectorTema />
      {!soloCatalogo && <button className={`usuario-mini acceso-cuenta${pagina === 'mi-cuenta' ? ' cuenta-activa' : ''}`}
        type="button" aria-label="Mi cuenta" title="Ver mi cuenta" aria-current={pagina === 'mi-cuenta' ? 'page' : undefined}
        onClick={() => cambiarPagina('mi-cuenta')}>
        <span className="avatar">{iniciales(sesion.nombre)}</span>
        <span className="usuario-datos"><strong>{sesion.nombre}</strong><small>{rolAcceso ?? 'Cuenta institucional'}</small></span>
      </button>}
      <button aria-label="Cerrar sesión" title="Cerrar sesión" className="cerrar" onClick={cerrarSesion} type="button"><Icono nombre="salir" /><span className="nav-texto">Cerrar sesión</span></button>
    </div>
  </aside>
}
