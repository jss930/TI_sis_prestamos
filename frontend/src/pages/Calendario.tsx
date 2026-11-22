import { useEffect, useState } from 'react'
import { api, mensajeDeError } from '../services/api'
import type { Calendario as DatosCalendario } from '../types'
import { configurarCierres } from '../utils/plazos'

export default function Calendario() {
  const [anio,setAnio] = useState(new Date().getFullYear())
  const [datos,setDatos] = useState<DatosCalendario | null>(null)
  const [fecha,setFecha] = useState('')
  const [motivo,setMotivo] = useState('')
  const [error,setError] = useState('')
  const [ocupado,setOcupado] = useState(false)
  const [version,setVersion] = useState(0)
  useEffect(() => {
    let activo=true
    setDatos(null); setError(''); setOcupado(true)
    void api.getCalendario(anio).then((r) => { if (activo) { setDatos(r); configurarCierres(anio,r.cierres.map((c) => c.fecha)) } })
      .catch((e) => { if (activo) setError(mensajeDeError(e)) }).finally(() => { if (activo) setOcupado(false) })
    return () => { activo=false }
  },[anio,version])
  async function cambiar(trabajo: () => Promise<void>) {
    setOcupado(true); setError('')
    try { await trabajo(); setVersion((v) => v+1); setMotivo(''); setFecha('') }
    catch(e) { setError(mensajeDeError(e)); setOcupado(false) }
  }
  return <section className="panel formulario"><h2>Calendario de atención</h2>
    <p>Lunes a viernes, 07:00–20:00 (Lima), excepto feriados nacionales y cierres institucionales.</p>
    <label>Año<input type="number" min="2020" max="2100" value={anio} onChange={(e) => { const n=Number(e.target.value); if (n>=2020 && n<=2100) setAnio(n) }} /></label>
    {error && <p role="alert" className="aviso error-aviso">{error}</p>}
    <details><summary>Feriados nacionales en días de semana</summary><ul>{datos?.feriados.map((f) => <li key={f}>{f}</li>)}</ul></details>
    <h3>Cierres institucionales</h3>
    {datos?.cierres.map((c) => <p key={c.fecha}>{c.fecha} · {c.motivo} <button className="boton terciario" disabled={ocupado} onClick={() => void cambiar(() => api.quitarCierre(c.fecha))}>Quitar cierre</button></p>)}
    <form onSubmit={(e) => { e.preventDefault(); void cambiar(() => api.guardarCierre(fecha,motivo)) }}><fieldset disabled={ocupado}>
      <legend>Registrar cierre</legend><label>Fecha<input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
      <label>Motivo<input required maxLength={250} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
      <button className="boton primario">Guardar cierre</button>
    </fieldset></form>
    <p>No se permite cerrar una fecha con reservas o devoluciones pendientes. Primero deben resolverse esos compromisos.</p>
  </section>
}
