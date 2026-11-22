import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, mensajeDeError } from '../services/api'
import type { Aviso } from '../types'
import { fechaHoraLima } from '../utils/format'

export default function Avisos({ actualizarContador }: { actualizarContador: () => void }) {
  const navegar = useNavigate()
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [pagina, setPagina] = useState(0)
  const [soloNoLeidos, setSoloNoLeidos] = useState(false)
  const [categoria, setCategoria] = useState('')
  const [hayMas, setHayMas] = useState(false)
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let activo = true
    setOcupado(true); setError('')
    void api.getAvisos(pagina).then((r) => {
      if (!activo) return
      setAvisos((anteriores) => pagina === 0 ? r.avisos : [...anteriores.filter((a) => !r.avisos.some((b) => b.id === a.id)), ...r.avisos])
      setHayMas(r.avisos.length === 20)
    }).catch((e) => { if (activo) setError(mensajeDeError(e)) }).finally(() => { if (activo) setOcupado(false) })
    return () => { activo = false }
  }, [pagina, version])
  async function leer(a: Aviso) {
    setOcupado(true); setError('')
    try {
      await api.leerAviso(a.id); actualizarContador()
      setAvisos((actuales) => actuales.map((v) => v.id === a.id ? { ...v, leido:true } : v))
    } catch (e) { setError(mensajeDeError(e)) } finally { setOcupado(false) }
  }
  return <section className="panel">
    <div className="panel-titulo"><h2>Mis avisos</h2><div className="acciones-fila">
      <button className="boton secundario" disabled={ocupado} onClick={() => { setPagina(0); setVersion((v) => v+1); actualizarContador() }}>Actualizar</button>
      <button className="boton secundario" disabled={ocupado} onClick={() => {
        setOcupado(true)
        void api.leerTodosAvisos().then(() => { setAvisos((a) => a.map((v) => ({ ...v, leido:true }))); actualizarContador() })
          .catch((e) => setError(mensajeDeError(e))).finally(() => setOcupado(false))
      }}>Marcar todos como leídos</button></div></div>
    <div className="campos dos"><label>Categoría<select value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Todas</option>
      <option value="CUENTA">Cuenta</option><option value="RESERVA">Reserva</option><option value="PRESTAMO">Préstamo</option><option value="SANCION">Sanción</option></select></label>
      <label><input type="checkbox" checked={soloNoLeidos} onChange={(e) => setSoloNoLeidos(e.target.checked)} /> Solo no leídos</label></div>
    {error && <p className="aviso error-aviso" role="alert">{error}</p>}
    {avisos.filter((a) => (!soloNoLeidos || !a.leido) && (!categoria || a.categoria === categoria)).map((a) => <article key={a.id} className="aviso">
      <strong>{!a.leido && '● '}{a.categoria} · {fechaHoraLima(a.fecha)}</strong><p>{a.mensaje}</p>
      <div className="acciones-fila">{!a.leido && <button className="boton secundario" disabled={ocupado} onClick={() => void leer(a)}>Marcar leído</button>}
        <button className="boton terciario" onClick={() => navegar(a.ruta)}>Ver detalle</button></div>
    </article>)}
    {!ocupado && !avisos.length && <p>No tienes avisos todavía. Los nuevos movimientos aparecerán aquí.</p>}
    {hayMas && <button className="boton secundario" disabled={ocupado} onClick={() => setPagina((p) => p+1)}>Ver 20 más</button>}
    <p className="texto-suave">Los filtros se aplican a los avisos cargados. Usa «Ver 20 más» para consultar anteriores.</p>
  </section>
}
