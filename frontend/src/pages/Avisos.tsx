import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { contextoRetorno } from '../utils/retorno'
import { api, mensajeDeError } from '../services/api'
import type { Aviso } from '../types'
import { fechaHoraLima } from '../utils/format'
import { textoLegible } from '../utils/presentacion'
import Icono from '../components/Icono'
import EstadoCarga from '../components/EstadoCarga'
import { useVistaLista } from '../hooks/useVistaLista'
import type { PermisoOperativo } from '../types'
import { destinoAviso } from '../utils/navegacion'

export default function Avisos({ actualizarContador, permisos }: { actualizarContador: () => void; permisos: PermisoOperativo[] }) {
  const navegar = useNavigate()
  const location = useLocation()
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [{ pagina, categoria, pendientes }, cambiarVista] = useVistaLista({ pagina: 0, categoria: '', pendientes: '' })
  const soloNoLeidos = pendientes === 'si'
  const [total, setTotal] = useState(0)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let activo = true
    setOcupado(true); setError('')
    void api.getAvisos(pagina,categoria,soloNoLeidos).then((r) => {
      if (!activo) return
      setAvisos(r.avisos)
      setTotal(r.total)
    }).catch((e) => { if (activo) setError(mensajeDeError(e)) }).finally(() => { if (activo) setOcupado(false) })
    return () => { activo = false }
  }, [pagina, version, categoria, soloNoLeidos])
  async function leer(a: Aviso) {
    setOcupado(true); setError('')
    try {
      await api.leerAviso(a.id); actualizarContador()
      setVersion((v) => v+1)
    } catch (e) { setError(mensajeDeError(e)) } finally { setOcupado(false) }
  }
  return <section className="panel">
    <div className="panel-titulo"><h2>Mis avisos</h2><div className="acciones-fila">
      <button className="boton secundario" disabled={ocupado} onClick={() => { cambiarVista({ pagina: 0 }); setVersion((v) => v+1); actualizarContador() }}>Actualizar</button>
      <button className="boton secundario" disabled={ocupado} onClick={() => {
        setOcupado(true)
        void api.leerTodosAvisos().then(() => { cambiarVista({ pagina: 0 }); setVersion((v) => v+1); actualizarContador() })
          .catch((e) => setError(mensajeDeError(e))).finally(() => setOcupado(false))
      }}>Marcar todos como leídos</button></div></div>
    <div className="formulario filtros-compactos"><label>Categoría<select value={categoria} onChange={(e) => cambiarVista({ categoria: e.target.value, pagina: 0 })}><option value="">Todas las categorías</option>
      <option value="CUENTA">Mi cuenta</option><option value="RESERVA">Reservas</option><option value="PRESTAMO">Préstamos</option><option value="SANCION">Sanciones</option></select></label>
      <label className="opcion-permiso"><input type="checkbox" checked={soloNoLeidos} onChange={(e) => cambiarVista({ pendientes: e.target.checked ? 'si' : '', pagina: 0 })} /> Solo no leídos</label></div>
    {error && <p className="aviso error-aviso" role="alert">{error}</p>}
    {ocupado && !avisos.length && <EstadoCarga mensaje="Consultando avisos…" />}
    {avisos.map((a) => <article key={a.id} className={`aviso-tarjeta${a.leido ? ' leido' : ''}`}>
      <div className="caso-icono"><Icono nombre={a.categoria === 'SANCION' ? 'sanciones' : a.categoria === 'RESERVA' ? 'reservas' : a.categoria === 'CUENTA' ? 'personas' : 'prestamos'} /></div><div className="aviso-contenido">
      <strong>{!a.leido && <span className="estado-caso pendiente">Nuevo</span>} {({ CUENTA:'Cuenta', RESERVA:'Reserva', PRESTAMO:'Préstamo', SANCION:'Decisión de biblioteca' } as Record<string,string>)[a.categoria]}<small>{fechaHoraLima(a.fecha)}</small></strong><p>{textoLegible(a.mensaje,'Hay una actualización en tu expediente. Consulta el detalle.')}</p>
      <div className="acciones-fila">{!a.leido && <button className="boton secundario" disabled={ocupado} onClick={() => void leer(a)}>Marcar leído</button>}
        {destinoAviso(a.ruta, permisos) && <button className="boton terciario" onClick={() => navegar(destinoAviso(a.ruta, permisos)!, { state: contextoRetorno(location) })}>Ver detalle</button>}</div>
    </div></article>)}
    {!ocupado && !avisos.length && <p>No tienes avisos todavía. Los nuevos movimientos aparecerán aquí.</p>}
    <footer className="paginacion"><span>{total} aviso(s) · Página {pagina+1}</span><div><button className="boton terciario" disabled={ocupado || pagina === 0} onClick={() => cambiarVista({ pagina: pagina-1 })}>Anterior</button>
      <button className="boton secundario" disabled={ocupado || (pagina+1)*20 >= total} onClick={() => cambiarVista({ pagina: pagina+1 })}>Siguiente</button></div></footer>
  </section>
}
