import { useEffect, useState, type FormEvent } from 'react'
import Tabla, { type Columna } from '../components/Tabla'
import EtiquetaEstado from '../components/EtiquetaEstado'
import DetallePrestamo from '../components/DetallePrestamo'
import { api, mensajeDeError } from '../services/api'
import type { CambioSancion, DatosSancion, Incidencia, Sancion, Usuario } from '../types'
import { dinero, etiquetaMotivo, fechaCorta, fechaHoraLima } from '../utils/format'

const VACIA: DatosSancion = { motivo: 'RETRASO', diasSuspension: 0, multa: 0, observaciones: '' }
export default function Sanciones({ sanciones, usuarios, usuarioId, puedeGestionar = false, actualizar }: {
  sanciones: Sancion[]; usuarios: Usuario[]; usuarioId?: string; puedeGestionar?: boolean; actualizar?: () => Promise<void>
}) {
  const [busqueda, setBusqueda] = useState('')
  const [estado, setEstado] = useState('')
  const [limite, setLimite] = useState(10)
  const [form, setForm] = useState<DatosSancion | null>(null)
  const [persona, setPersona] = useState(usuarioId ?? '')
  const [prestamo, setPrestamo] = useState('')
  const [editando, setEditando] = useState<Sancion | null>(null)
  const [justificacion, setJustificacion] = useState('')
  const [accion, setAccion] = useState<{ sancion: Sancion; tipo: 'revocar' | 'pago' | 'cumplir' } | null>(null)
  const [cambios, setCambios] = useState<CambioSancion[] | null>(null)
  const [incidencias, setIncidencias] = useState<Incidencia[]>([])
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [descartando, setDescartando] = useState<Incidencia | null>(null)
  useEffect(() => {
    let activo = true
    if (puedeGestionar) void api.getIncidencias().then((i) => { if (activo) setIncidencias(i) }).catch((e) => { if (activo) setError(mensajeDeError(e)) })
    return () => { activo = false }
  }, [puedeGestionar, sanciones])
  async function ejecutar(trabajo: () => Promise<unknown>) {
    if (ocupado) return
    setOcupado(true); setError(''); setMensaje('')
    try {
      await trabajo(); await actualizar?.()
      if (puedeGestionar) setIncidencias(await api.getIncidencias())
      setForm(null); setAccion(null); setDescartando(null); setMensaje('Operación registrada correctamente.')
    } catch (e) { setError(mensajeDeError(e)) } finally { setOcupado(false) }
  }
  function nueva(i: Incidencia) {
    setEditando(null); setAccion(null); setDescartando(null); setCambios(null); setJustificacion('')
    setPersona(i.usuarioId); setPrestamo(i.prestamoId)
    setForm({ ...VACIA, diasSuspension: i.diasSugeridos, observaciones: i.detalle.slice(0,500) })
  }
  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!form) return
    if (!form.diasSuspension && !form.multa) { setError('Indica días de suspensión o una multa.'); return }
    await ejecutar(() => editando
      ? api.modificarSancion(editando.id, { ...form, justificacion })
      : api.crearSancion({ ...form, usuarioId: persona, ...(prestamo ? { prestamoId: prestamo } : {}) }))
  }
  const filas = sanciones.filter((s) => (!usuarioId || s.usuarioId === usuarioId) && (!estado || s.estado === estado)
    && `${usuarios.find((u) => u.id === s.usuarioId)?.nombreCompleto} ${s.observaciones ?? ''} ${etiquetaMotivo(s.motivo)}`.toLowerCase().includes(busqueda.toLowerCase()))
    .sort((a,b) => b.fechaInicio.localeCompare(a.fechaInicio) || b.id.localeCompare(a.id))
  const columnas: Columna<Sancion>[] = [
    { clave: 'persona', titulo: 'PERSONA', render: (s) => usuarios.find((u) => u.id === s.usuarioId)?.nombreCompleto ?? s.usuarioId },
    { clave: 'motivo', titulo: 'MOTIVO', render: (s) => etiquetaMotivo(s.motivo) },
    { clave: 'prestamo', titulo: 'PRÉSTAMO E INSPECCIÓN', render: (s) => <DetallePrestamo prestamo={s.prestamo} /> },
    { clave: 'suspension', titulo: 'SUSPENSIÓN', render: (s) => `${s.diasSuspension} día(s) · ${fechaCorta(s.fechaInicio)} → ${fechaCorta(s.fechaFin)}` },
    { clave: 'multa', titulo: 'MULTA', render: (s) => `${dinero(s.multa, s.moneda)}${s.multa > 0 ? s.multaPagada ? ' · Pago confirmado' : ' · Pendiente' : ''}` },
    { clave: 'estado', titulo: 'ESTADO', render: (s) => <EtiquetaEstado estado={s.estado} /> },
    { clave: 'observaciones', titulo: 'OBSERVACIONES', render: (s) => s.observaciones ?? '—' },
  ]
  if (puedeGestionar) columnas.push({ clave: 'acciones', titulo: 'ACCIONES', render: (s) => <div className="acciones-fila">
    {s.estado === 'ACTIVA' && <>
      <button className="boton terciario" disabled={ocupado} onClick={() => { setEditando(s); setForm({ motivo:s.motivo,diasSuspension:s.diasSuspension,multa:s.multa,observaciones:s.observaciones ?? '' }); setAccion(null); setDescartando(null); setJustificacion('') }}>Modificar</button>
      <button className="boton terciario" disabled={ocupado} onClick={() => { setForm(null); setAccion({ sancion:s, tipo:'revocar' }); setJustificacion('') }}>Revocar</button>
      {s.multa > 0 && !s.multaPagada && <button className="boton terciario" disabled={ocupado} onClick={() => { setForm(null); setAccion({ sancion:s, tipo:'pago' }); setJustificacion('') }}>Confirmar pago</button>}
      <button className="boton terciario" disabled={ocupado} onClick={() => { setForm(null); setAccion({ sancion:s, tipo:'cumplir' }); setJustificacion('') }}>Marcar cumplida</button>
    </>}
    <button className="boton terciario" disabled={ocupado} onClick={() => void ejecutar(async () => { setCambios(await api.historialSancion(s.id)) })}>Ver cambios</button>
  </div> })
  return <>
    <p className="aviso">Las sanciones son manuales. El retraso de devolución superior a una hora solo genera una sugerencia; no recoger una reserva no se sanciona.</p>
    {error && <div role="alert" className="aviso error-aviso">{error}</div>}
    {mensaje && <div role="status" className="aviso correcto-aviso">{mensaje}</div>}
    {puedeGestionar && <section className="panel"><div className="panel-titulo"><h2>Gestión de sanciones</h2></div>
      <p>Aplica una sanción al recibir e inspeccionar un préstamo, o evalúa una de las incidencias siguientes. No se sanciona a personas sin préstamo.</p>
      <h3>Devoluciones pendientes de evaluación</h3>
      {!incidencias.length && <p>No hay incidencias pendientes.</p>}
      {incidencias.map((i) => <article className="aviso" key={i.prestamoId}><strong>{i.persona}</strong><DetallePrestamo prestamo={i.prestamo} /><p>{i.detalle}</p>
        <p>Sugerencia: {i.diasSugeridos} día(s). La multa se decide manualmente.</p>
        <div className="acciones-fila"><button className="boton secundario" disabled={ocupado} onClick={() => nueva(i)}>Evaluar y sancionar</button>
          <button className="boton terciario" disabled={ocupado} onClick={() => { setDescartando(i); setForm(null); setAccion(null); setJustificacion('') }}>Resolver sin sanción</button></div>
      </article>)}
    </section>}
    {form && <form className="panel formulario" onSubmit={guardar}><fieldset disabled={ocupado}>
      <legend>{editando ? 'Modificar sanción activa' : 'Registrar sanción manual'}</legend>
      {!editando && <><label>Persona<select required disabled={!!prestamo} value={persona} onChange={(e) => setPersona(e.target.value)}><option value="">Selecciona una persona</option>{usuarios.map((u) => <option key={u.id} value={u.id}>{u.nombreCompleto} · {u.email}</option>)}</select></label>
        {prestamo && <DetallePrestamo prestamo={incidencias.find((i) => i.prestamoId === prestamo)?.prestamo ?? null} />}</>}
      {editando && <DetallePrestamo prestamo={editando.prestamo} />}
      <label>Motivo<select value={form.motivo} onChange={(e) => setForm({ ...form, motivo:e.target.value as DatosSancion['motivo'] })}><option value="RETRASO">Retraso</option><option value="DANO">Daño</option><option value="PERDIDA">Pérdida</option></select></label>
      <div className="campos dos"><label>Días de suspensión<input type="number" min="0" step="1" required value={form.diasSuspension} onChange={(e) => setForm({ ...form, diasSuspension:Number(e.target.value) })} /></label>
        <label>Multa manual (S/)<input type="number" min="0" max="9999999999.99" step="0.01" required value={form.multa} onChange={(e) => setForm({ ...form, multa:Number(e.target.value) })} /></label></div>
      <label>Observaciones y fundamento<textarea required maxLength={500} value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones:e.target.value })} /></label>
      {editando && <label>Justificación del cambio<textarea required maxLength={1000} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} /></label>}
      <div className="acciones-fila"><button className="boton primario">Guardar</button><button type="button" className="boton secundario" onClick={() => setForm(null)}>Cancelar</button></div>
    </fieldset></form>}
    {(accion || descartando) && <form className="panel formulario" onSubmit={(e) => { e.preventDefault(); void ejecutar(() => accion
      ? api.accionSancion(accion.sancion.id, accion.tipo, justificacion) : api.descartarIncidencia(descartando!.prestamoId, justificacion)) }}>
      <fieldset disabled={ocupado}><legend>{descartando ? 'Resolver incidencia sin sanción' : accion?.tipo === 'pago' ? 'Confirmar pago' : accion?.tipo === 'revocar' ? 'Revocar sanción' : 'Marcar sanción cumplida'}</legend>
        <label>Motivo / referencia de pago<textarea required maxLength={1000} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} /></label>
        {accion?.tipo === 'revocar' && <p className="aviso">Revocar deja los días y la multa en cero y elimina el bloqueo de esta sanción. Los valores originales y el motivo se conservan en el historial de cambios.</p>}
        <div className="acciones-fila"><button className="boton primario">Confirmar</button><button type="button" className="boton secundario" onClick={() => { setAccion(null); setDescartando(null) }}>Cancelar</button></div>
      </fieldset></form>}
    {cambios && <section className="panel"><h2>Historial de cambios</h2>{!cambios.length && <p>Sin cambios registrados; puede ser una sanción histórica.</p>}
      {cambios.map((c) => <article className="aviso" key={c.id}><strong>{c.accion} · {fechaHoraLima(c.fecha)}</strong>
        <p>Responsable: {usuarios.find((u) => u.id === c.operadorId)?.nombreCompleto ?? c.operadorId}</p><p>{c.motivo}</p>
        <p>Antes: {c.anterior || 'Sin registro'}</p><p>Después: {c.posterior}</p></article>)}
      <button className="boton secundario" onClick={() => setCambios(null)}>Cerrar historial</button></section>}
    <section className="panel"><div className="campos dos"><label>Buscar persona o motivo<input type="search" value={busqueda} onChange={(e) => { setBusqueda(e.target.value); setLimite(10) }} /></label>
      <label>Estado<select value={estado} onChange={(e) => { setEstado(e.target.value); setLimite(10) }}><option value="">Todos</option><option value="ACTIVA">Activa</option><option value="CUMPLIDA">Cumplida</option><option value="ANULADA">Anulada</option></select></label></div>
      <Tabla filas={filas.slice(0,limite)} columnas={columnas} vacio="No hay sanciones registradas" />
      {filas.length > limite && <button className="boton secundario" onClick={() => setLimite((l) => l+10)}>Ver 10 más</button>}
    </section>
  </>
}
