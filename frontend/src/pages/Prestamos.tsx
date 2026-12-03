import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import FormularioInspeccion from '../components/FormularioInspeccion'
import PanelLateral from '../components/PanelLateral'
import EstadoCarga from '../components/EstadoCarga'
import TablaPrestamos from '../components/TablaPrestamos'
import Paginacion from '../components/Paginacion'
import { api, mensajeDeError } from '../services/api'
import { useVistaLista } from '../hooks/useVistaLista'
import { contextoRetorno } from '../utils/retorno'
import type { BandejaPrestamos, Historial, NuevaInspeccionDevolucion, InspeccionDevolucion, Prestamo, VistaPrestamos } from '../types'

const VISTAS: Array<[VistaPrestamos, string]> = [
  ['TODOS', 'Todos'], ['ACTIVOS', 'Activos'], ['DEVUELTOS', 'Devueltos'], ['POR_INSPECCIONAR', 'Por inspeccionar'],
]
type Movimiento = Historial['prestamos'][number]

export default function Prestamos({ prestamos, puedeOperar, puedeDevolver, puedeSancionar, devolverPrestamo }: {
  prestamos: Prestamo[]; puedeOperar: boolean; puedeDevolver: boolean; puedeSancionar: boolean;
  devolverPrestamo: (id: string, inspeccion: NuevaInspeccionDevolucion) => Promise<InspeccionDevolucion>
}) {
  const navegar = useNavigate()
  const location = useLocation()
  const [seleccionado, setSeleccionado] = useState<Movimiento | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState((location.state as { mensaje?: string } | null)?.mensaje ?? '')
  const [error, setError] = useState('')
  const [errorRecepcion, setErrorRecepcion] = useState('')
  const [cargando, setCargando] = useState(true)
  const [revision, setRevision] = useState(0)
  const [resultado, setResultado] = useState<{ clave: string; datos: BandejaPrestamos } | null>(null)
  const [filtros, cambiarVista] = useVistaLista({ busqueda: '', pagina: 0, vista: 'TODOS', estado: '', modalidad: '' })
  // Mantiene compatibles los enlaces guardados de la bandeja anterior.
  const vista = (filtros.vista.toLowerCase() === 'devoluciones' ? 'DEVUELTOS' : filtros.vista.toUpperCase()) as VistaPrestamos
  const consulta = { ...filtros, vista }
  const clave = `${JSON.stringify(consulta)}|${revision}`
  const listado = resultado?.clave === clave ? resultado.datos : null
  useEffect(() => {
    let vigente = true
    setCargando(true); setError('')
    void api.getBandejaPrestamos(consulta).then((datos) => {
      if (!vigente) return
      const ultimaPagina = Math.max(0, Math.ceil(datos.total / datos.tamano)-1)
      if (filtros.pagina > ultimaPagina) {
        cambiarVista({ pagina: ultimaPagina }); return
      }
      setResultado({ clave, datos })
    }).catch((e) => { if (vigente) setError(mensajeDeError(e)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [clave, prestamos])
  async function guardar(inspeccion: NuevaInspeccionDevolucion) {
    if (!seleccionado || enviando) return
    setEnviando(true); setErrorRecepcion('')
    try {
      await devolverPrestamo(seleccionado.id, inspeccion)
      setMensaje(seleccionado.estado === 'ACTIVO' ? 'Devolución registrada.' : 'Inspección registrada.')
      setSeleccionado(null); setRevision((v) => v+1)
    } catch (e) { setErrorRecepcion(mensajeDeError(e)) }
    finally { setEnviando(false) }
  }
  function seleccionar(p: Movimiento) { setSeleccionado(p); setErrorRecepcion('') }
  return <>
    <nav className="pestanas pestanas-prestamos" aria-label="Bandeja de préstamos">{VISTAS.map(([id, texto]) => <button
      key={id} type="button" className={`boton ${vista === id ? 'primario' : 'secundario'}`} aria-pressed={vista === id}
      onClick={() => { setSeleccionado(null); cambiarVista({ vista: id, estado: '', pagina: 0 }) }}>{texto}</button>)}</nav>
    <section className="panel panel-prestamos">
      <div className="panel-titulo"><div><h2>Préstamos</h2><p>{listado ? `${listado.total} resultados` : cargando ? 'Consultando préstamos…' : 'Bandeja no disponible'}</p></div>
        {puedeOperar && <button className="boton primario" disabled={enviando} onClick={() => navegar('/prestamos/nuevo', { state: contextoRetorno(location) })}>+ Registrar préstamo</button>}
      </div>
      <div className="filtros-bandeja-prestamos formulario">
        <label>Buscar préstamo<input className="buscador" type="search" maxLength={120} value={filtros.busqueda}
          placeholder="Recurso, código o usuario…" onChange={(e) => cambiarVista({ busqueda: e.target.value, pagina: 0 })} /></label>
        <label>Estado<select aria-label="Estado" value={filtros.estado} onChange={(e) => cambiarVista({ estado: e.target.value, pagina: 0 })}>
          <option value="">Todos</option><option value="ACTIVO">Activo</option><option value="VENCIDO">Vencido</option><option value="DEVUELTO">Devuelto</option><option value="PERDIDO">Perdido</option>
        </select></label>
        <label>Modalidad<select aria-label="Modalidad" value={filtros.modalidad} onChange={(e) => cambiarVista({ modalidad: e.target.value, pagina: 0 })}>
          <option value="">Todas</option><option value="EN_CAMPUS">Campus</option><option value="DOMICILIO">Domicilio</option>
        </select></label>
      </div>
      {mensaje && <p className="aviso correcto-aviso" role="status">{mensaje}</p>}
      {error && <p className="aviso error-aviso" role="alert">{error}<button className="enlace" onClick={() => setRevision((v) => v+1)}>Reintentar</button></p>}
      {cargando || !listado && !error ? <EstadoCarga mensaje="Consultando préstamos…" /> : listado && <>
        <TablaPrestamos registros={listado.registros} vista={vista} ocupado={enviando}
          registrarDevolucion={puedeDevolver ? seleccionar : undefined} registrarInspeccion={puedeDevolver ? seleccionar : undefined} />
        <Paginacion pagina={filtros.pagina} total={listado.total} tamano={listado.tamano}
          cambiar={(pagina) => cambiarVista({ pagina })} ocupado={cargando || enviando} />
      </>}
    </section>
    {seleccionado && <PanelLateral titulo={seleccionado.estado === 'ACTIVO' ? 'Registrar devolución' : 'Registrar inspección'} cerrar={() => setSeleccionado(null)} ocupado={enviando}>
      {errorRecepcion && <p className="aviso error-aviso" role="alert">{errorRecepcion}</p>}
      <FormularioInspeccion key={seleccionado.id} bien={`${seleccionado.titulo} · ${seleccionado.barcode}`} persona={seleccionado.prestatario}
        vencimiento={seleccionado.vencimiento} fechaDevolucion={seleccionado.devolucion} soloInspeccion={seleccionado.estado !== 'ACTIVO'}
        puedeSancionar={puedeSancionar} enviando={enviando} confirmar={guardar} cancelar={() => setSeleccionado(null)} />
    </PanelLateral>}
  </>
}
