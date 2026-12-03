import { useEffect, useState, type FormEvent } from 'react'
import { api, mensajeDeError } from '../services/api'
import type { Calendario } from '../types'
import { configurarCierres } from '../utils/plazos'
import EstadoCarga from './EstadoCarga'

const fechaLegible = (fecha: string) => new Date(`${fecha}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })

export default function CalendarioGestion() {
  const [anio, setAnio] = useState(new Date().getFullYear())
  const [calendario, setCalendario] = useState<Calendario | null>(null)
  const [fecha, setFecha] = useState('')
  const [motivo, setMotivo] = useState('')
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [eliminar, setEliminar] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let vigente = true
    setCargando(true); setError(''); setCalendario(null)
    void api.getCalendario(anio).then((datos) => {
      if (!vigente) return
      setCalendario(datos); configurarCierres(anio, datos.cierres.map((c) => c.fecha))
    }).catch((e) => { if (vigente) setError(mensajeDeError(e)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [anio, revision])
  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    if (guardando || cargando || !fecha || !motivo.trim()) return
    setGuardando(true); setError(''); setMensaje('')
    try {
      await api.guardarCierre(fecha, motivo.trim())
      setFecha(''); setMotivo(''); setMensaje('Cierre guardado. La fecha no admitirá nuevas reservas ni devoluciones previstas.')
      setRevision((v) => v + 1)
    } catch (e) { setError(mensajeDeError(e)) }
    finally { setGuardando(false) }
  }
  async function quitar(fechaCierre: string) {
    if (guardando) return
    setGuardando(true); setError(''); setMensaje('')
    try {
      await api.quitarCierre(fechaCierre)
      if (fecha === fechaCierre) { setFecha(''); setMotivo('') }
      setEliminar(null); setMensaje('Cierre eliminado. Siguen aplicándose los fines de semana y feriados.')
      setRevision((v) => v + 1)
    } catch (e) { setError(mensajeDeError(e)) }
    finally { setGuardando(false) }
  }
  const editando = calendario?.cierres.some((c) => c.fecha === fecha)
  return <section className="calendario-gestion">
    <h3>Administrar calendario</h3>
    <p>Registra cierres institucionales de atención. Los fines de semana y feriados se calculan automáticamente; no se eliminan desde esta lista.</p>
    <label className="selector-anio">Año<select aria-label="Año" value={anio} disabled={guardando} onChange={(e) => {
      setAnio(Number(e.target.value)); setFecha(''); setMotivo(''); setMensaje(''); setEliminar(null)
    }}>{Array.from(new Set([anio, ...Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 1 + i)])).sort((a,b) => a-b).map((a) => <option key={a}>{a}</option>)}</select></label>
    {error && <div className="aviso error-aviso" role="alert">{error}<button className="enlace" onClick={() => setRevision((v) => v+1)} disabled={cargando || guardando}>Reintentar consulta</button></div>}
    {mensaje && <p className="aviso correcto-aviso" role="status">{mensaje}</p>}
    {cargando ? <EstadoCarga mensaje="Consultando calendario…" /> : calendario && <>
      <form className="formulario" onSubmit={(e) => void guardar(e)}><fieldset disabled={guardando}>
        <legend>{editando ? 'Modificar cierre' : 'Nuevo cierre'}</legend>
        <div className="campos dos"><label>Fecha<input type="date" required min={`${anio}-01-01`} max={`${anio}-12-31`} value={fecha} onChange={(e) => {
          setFecha(e.target.value); setMotivo(calendario.cierres.find((c) => c.fecha === e.target.value)?.motivo ?? '')
        }} /></label>
          <label>Motivo<input required maxLength={250} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Por ejemplo: aniversario institucional" /></label></div>
        <div className="acciones-fila"><button className="boton primario" disabled={!motivo.trim()}>{guardando ? 'Guardando…' : editando ? 'Guardar modificación' : 'Añadir cierre'}</button>
          {fecha && <button className="boton secundario" type="button" onClick={() => { setFecha(''); setMotivo('') }}>Cancelar</button>}</div>
      </fieldset></form>
      <h4>Cierres de atención ({calendario.cierres.length})</h4>
      {!calendario.cierres.length ? <p>No hay cierres institucionales para este año.</p> : <ul className="lista-configuracion">
        {calendario.cierres.map((c) => <li key={c.fecha}><div><strong>{fechaLegible(c.fecha)}</strong><p>{c.motivo}</p></div>
          <div className="acciones-fila"><button className="boton secundario" disabled={guardando} onClick={() => { setFecha(c.fecha); setMotivo(c.motivo); setEliminar(null) }}>Modificar</button>
            {eliminar === c.fecha ? <><span>¿Eliminar este cierre?</span><button className="boton secundario" disabled={guardando} onClick={() => void quitar(c.fecha)}>Confirmar eliminación</button><button className="enlace" disabled={guardando} onClick={() => setEliminar(null)}>Cancelar</button></>
              : <button className="boton terciario" disabled={guardando} onClick={() => setEliminar(c.fecha)}>Eliminar</button>}</div>
        </li>)}
      </ul>}
      <details><summary>Consultar feriados ({calendario.feriados.length})</summary><ul>{calendario.feriados.map((f) => <li key={f}>{fechaLegible(f)}</li>)}</ul></details>
    </>}
  </section>
}
