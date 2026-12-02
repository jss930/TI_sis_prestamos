import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Tabla, { type Columna } from '../components/Tabla'
import PanelLateral from '../components/PanelLateral'
import EstadoCarga from '../components/EstadoCarga'
import CamposSancion from '../components/CamposSancion'
import HistorialSancion from '../components/HistorialSancion'
import DetallePrestamo from '../components/DetallePrestamo'
import Icono from '../components/Icono'
import { api, mensajeDeError } from '../services/api'
import type { BandejaSanciones, CambioSancion, DatosSancion, Incidencia, Sancion, Usuario } from '../types'
import { dinero, etiquetaMotivo, fechaCorta } from '../utils/format'
import { textoLegible } from '../utils/presentacion'
import AccesoExpediente from '../components/AccesoExpediente'
import { useExpediente } from '../hooks/useExpediente'

type Vista = 'ACTIVAS' | 'INCIDENCIAS' | 'HISTORIAL' | 'TODAS'
export default function Sanciones({ usuarios, usuarioId, puedeGestionar = false, actualizar }: {
  sanciones?: Sancion[]; usuarios: Usuario[]; usuarioId?: string; puedeGestionar?: boolean; actualizar?: () => Promise<void>
}) {
  const [params, setParams] = useSearchParams()
  const { actual: expediente } = useExpediente()
  const vista = (['ACTIVAS', 'INCIDENCIAS', 'HISTORIAL', 'TODAS'].includes(params.get('bandeja') ?? '')
    ? params.get('bandeja') : 'ACTIVAS') as Vista
  const seleccion = params.get('sancion')
  const incidenciaId = puedeGestionar ? params.get('incidencia') : null
  const [busqueda, setBusqueda] = useState('')
  const [filtro, setFiltro] = useState('')
  const [pagina, setPagina] = useState(0)
  const [bandeja, setBandeja] = useState<BandejaSanciones | null>(null)
  const [incidencias, setIncidencias] = useState<Incidencia[]>([])
  const [totalIncidencias, setTotalIncidencias] = useState(0)
  const [sancion, setSancion] = useState<Sancion | null>(null)
  const [incidencia, setIncidencia] = useState<Incidencia | null>(null)
  const [cambios, setCambios] = useState<CambioSancion[]>([])
  const [cargando, setCargando] = useState(false)
  const [cargandoDetalle, setCargandoDetalle] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [version, setVersion] = useState(0)
  const [error, setError] = useState('')
  const [errorDetalle, setErrorDetalle] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [editando, setEditando] = useState(false)
  const [accion, setAccion] = useState<'revocar' | 'pago' | 'cumplir' | 'descartar' | null>(null)
  const [motivo, setMotivo] = useState('')
  useEffect(() => {
    let vigente = true
    setCargando(true); setError('')
    const cargar = async () => {
      const [r, i] = await Promise.all([
        api.getBandejaSanciones(vista === 'INCIDENCIAS' ? 'TODAS' : vista, vista === 'INCIDENCIAS' ? 0 : pagina, filtro, usuarioId),
        vista === 'INCIDENCIAS' && puedeGestionar ? api.getBandejaIncidencias(pagina,filtro,usuarioId) : Promise.resolve(null),
      ])
      if (vigente) {
        setBandeja(r)
        setIncidencias(i?.registros ?? []); setTotalIncidencias(i?.total ?? 0)
      }
    }
    void cargar().catch((e) => { if (vigente) { setBandeja(null); setIncidencias([]); setTotalIncidencias(0); setError(mensajeDeError(e)) } })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [vista, pagina, filtro, usuarioId, puedeGestionar, version])
  useEffect(() => {
    let vigente = true
    setSancion(null); setIncidencia(null); setCambios([]); setErrorDetalle(''); setEditando(false); setAccion(null)
    if (!seleccion && !incidenciaId) return
    setCargandoDetalle(true)
    const cargar = async () => {
      if (seleccion) {
        const [s, historial] = await Promise.all([api.getSancion(seleccion), api.historialSancion(seleccion)])
        if (vigente) { setSancion(s); setCambios(historial) }
      } else if (incidenciaId) {
        const i = await api.getIncidencia(incidenciaId)
        if (vigente) setIncidencia(i)
      }
    }
    void cargar().catch((e) => { if (vigente) setErrorDetalle(mensajeDeError(e)) })
      .finally(() => { if (vigente) setCargandoDetalle(false) })
    return () => { vigente = false }
  }, [seleccion, incidenciaId, version])
  function abrir(id: string, tipo: 'sancion' | 'incidencia' = 'sancion') {
    const nuevos = new URLSearchParams(params); nuevos.delete('sancion'); nuevos.delete('incidencia'); nuevos.set(tipo, id); setParams(nuevos)
  }
  function cerrar() {
    const nuevos = new URLSearchParams(params); nuevos.delete('sancion'); nuevos.delete('incidencia'); setParams(nuevos, { replace: true })
  }
  async function ejecutar(trabajo: () => Promise<unknown>, cerrarTrasGuardar = false) {
    if (ocupado) return
    setOcupado(true); setErrorDetalle(''); setMensaje('')
    try {
      await trabajo(); await actualizar?.(); setVersion((v) => v+1)
      setMensaje('La decisión quedó guardada y registrada en el historial.')
      if (cerrarTrasGuardar) cerrar()
    } catch (e) { setErrorDetalle(mensajeDeError(e)) } finally { setOcupado(false) }
  }
  function cambiarVista(v: Vista) {
    const nuevos = new URLSearchParams(params); nuevos.set('bandeja', v); setParams(nuevos); setPagina(0)
  }
  const persona = (s: Sancion) => usuarios.find((u) => u.id === s.usuarioId)?.nombreCompleto ?? s.prestamo?.prestatario ?? 'Titular del registro'
  const estado = (s: Sancion) => s.estado === 'ANULADA' ? 'Sin efecto' : s.estado === 'CUMPLIDA' ? 'Cumplida'
    : !s.diasSuspension && !s.multa ? 'Advertencia' : s.vigente ? 'Activa' : 'Sin pendientes'
  const columnas: Columna<Sancion>[] = [
    { clave: 'persona', titulo: 'Persona y ejemplar', render: (s) => <div className="celda-principal"><strong>{persona(s)}</strong><small>{s.prestamo ? `${s.prestamo.titulo} · ${s.prestamo.barcode}` : 'Registro histórico'}</small></div> },
    { clave: 'motivo', titulo: 'Motivo', render: (s) => etiquetaMotivo(s.motivo) },
    { clave: 'medida', titulo: 'Medida', render: (s) => <div className="celda-principal"><span>{s.diasSuspension ? `${s.diasSuspension} día(s)` : 'Sin suspensión'}</span><small>{s.multa ? `${dinero(s.multa,s.moneda)} · ${s.estado !== 'ACTIVA' ? 'Histórica' : s.multaPagada ? 'Pagada' : 'Pendiente'}` : 'Sin multa'}</small></div> },
    { clave: 'estado', titulo: 'Estado', render: (s) => <span className={`estado-caso ${s.vigente ? 'pendiente' : 'resuelto'}`}>{estado(s)}</span> },
    { clave: 'detalle', titulo: 'Detalle', render: (s) => <button className="boton terciario" onClick={(e) => { e.stopPropagation(); abrir(s.id) }}><Icono nombre="detalle" />Ver detalle</button> },
  ]
  const total = vista === 'INCIDENCIAS' ? totalIncidencias : bandeja?.total ?? 0
  const prestamo = sancion?.prestamo ?? incidencia?.prestamo ?? null
  return <div className="gestion-sanciones">
    <section className="gestion-hero"><div><span className="sobrelinea">ATENCIÓN RESPONSABLE</span><h2>{puedeGestionar ? 'Cada caso, una decisión clara' : 'Tus sanciones y decisiones'}</h2>
      <p>Consulta el préstamo de origen, revisa la inspección y sigue cada cambio sin perder su historia.</p></div><img src="/gestion-biblioteca.svg" alt="" width="150" height="110" /></section>
    <div className="resumen-casos">
      <button onClick={() => cambiarVista('ACTIVAS')}><Icono nombre="sanciones" /><strong>{bandeja?.activas ?? '—'}</strong><span>Con restricciones</span></button>
      {puedeGestionar && <button onClick={() => cambiarVista('INCIDENCIAS')}><Icono nombre="reservas" /><strong>{bandeja?.incidencias ?? '—'}</strong><span>Por evaluar</span></button>}
      <button onClick={() => cambiarVista('HISTORIAL')}><Icono nombre="historial" /><strong>{bandeja?.historial ?? '—'}</strong><span>Sin pendientes</span></button>
    </div>
    {mensaje && <p className="aviso correcto-aviso" role="status">{mensaje}</p>}
    <section className="panel">
      <nav className="segmentos" aria-label="Filtrar expedientes">{([['ACTIVAS','Activas'], ...(puedeGestionar ? [['INCIDENCIAS','Por evaluar']] : []), ['HISTORIAL','Historial'], ['TODAS','Todas']] as [Vista,string][]).map(([v,t]) =>
        <button key={v} aria-pressed={vista === v} onClick={() => cambiarVista(v)}>{t}</button>)}</nav>
      <form className="filtros-compactos formulario" onSubmit={(e) => { e.preventDefault(); setPagina(0); setFiltro(busqueda) }}>
        <label>Buscar en todos los resultados<input type="search" maxLength={120} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Persona, título o código de ejemplar" /></label>
        <button className="boton secundario" disabled={cargando}>Buscar</button>
      </form>
      {error && <p role="alert" className="aviso error-aviso">{error}</p>}
      {cargando ? <EstadoCarga mensaje="Consultando expedientes…" /> : vista === 'INCIDENCIAS'
        ? <div className="lista-casos">{!incidencias.length && <p>No hay devoluciones pendientes para esta búsqueda.</p>}
          {incidencias.map((i) => <button key={i.prestamoId} className="fila-caso" onClick={() => abrir(i.prestamoId, 'incidencia')}>
            <span className="caso-icono"><Icono nombre="reservas" /></span><span><strong>{i.persona}</strong><small>{i.prestamo?.titulo ?? 'Devolución por evaluar'} · {i.prestamo?.barcode}</small></span>
            <span className="estado-caso pendiente">Por evaluar</span><Icono nombre="flecha" />
          </button>)}</div>
        : <Tabla filas={bandeja?.registros ?? []} columnas={columnas} alSeleccionar={(s) => abrir(s.id)} vacio="No hay sanciones en esta vista." />}
      <footer className="paginacion"><span>{total} resultado(s) · Página {pagina+1}</span><div>
        <button className="boton terciario" disabled={cargando || pagina === 0} onClick={() => setPagina(pagina-1)}>Anterior</button>
        <button className="boton secundario" disabled={cargando || (pagina+1)*20 >= total} onClick={() => setPagina(pagina+1)}>Siguiente</button></div></footer>
    </section>
    {(seleccion || incidenciaId) && !expediente && <PanelLateral titulo={incidenciaId ? 'Evaluar devolución' : 'Detalle de sanción'} cerrar={cerrar} ocupado={ocupado}>
      {cargandoDetalle ? <EstadoCarga mensaje="Abriendo expediente…" tipo="detalle" /> : <>
        {errorDetalle && <p role="alert" className="aviso error-aviso">{errorDetalle}</p>}
        {(sancion || incidencia) && <>
          <div className="expediente-persona"><span className="caso-icono"><Icono nombre="personas" /></span><div><h3>{sancion ? persona(sancion) : incidencia?.persona}</h3>
            <p>{prestamo?.titulo} · {prestamo?.barcode}</p></div>{sancion && <span className="estado-caso resuelto">{estado(sancion)}</span>}</div>
          {prestamo && <div className="acciones-fila"><AccesoExpediente tipo="historial" id={prestamo.id} className="boton secundario">Abrir historial de este préstamo</AccesoExpediente>
            <Link className="boton terciario" to={`/prestamos/${prestamo.id}`}>Página completa →</Link></div>}
          <DetallePrestamo prestamo={prestamo} expandido />
          {sancion && <section className="bloque-expediente"><h3>Decisión actual</h3><div className="resumen-medidas"><div><span>Suspensión</span><strong>{sancion.diasSuspension} día(s)</strong></div><div><span>Multa</span><strong>{dinero(sancion.multa,sancion.moneda)}</strong></div></div>
            <p>{etiquetaMotivo(sancion.motivo)} · {fechaCorta(sancion.fechaInicio)} — {fechaCorta(sancion.fechaFin)}</p><p>{textoLegible(sancion.observaciones)}</p>
            {sancion.estado === 'ANULADA' && <p className="nota-informativa">Sin efecto: cero días y cero deuda. La decisión original se conserva en el historial.</p>}
          </section>}
          {puedeGestionar && !editando && !accion && <div className="acciones-fila acciones-expediente">
            <button className="boton primario" disabled={ocupado} onClick={() => setEditando(true)}>{incidencia ? 'Registrar decisión' : 'Editar registro'}</button>
            {sancion?.estado === 'ACTIVA' && <>
              <button className="boton secundario" onClick={() => { setAccion('revocar'); setMotivo('') }}>Revocar</button>
              {sancion.multa > 0 && !sancion.multaPagada && <button className="boton secundario" onClick={() => { setAccion('pago'); setMotivo('') }}>Confirmar pago</button>}
              <button className="boton terciario" onClick={() => { setAccion('cumplir'); setMotivo('') }}>Marcar cumplida</button>
            </>}
            {incidencia && <button className="boton secundario" onClick={() => { setAccion('descartar'); setMotivo('') }}>Resolver sin sanción</button>}
          </div>}
          {editando && <EditorSancion key={sancion?.id ?? incidencia?.prestamoId} sancion={sancion} incidencia={incidencia} ocupado={ocupado} cancelar={() => setEditando(false)}
            guardar={(datos, justificacion, reactivar) => ejecutar(() => sancion
              ? api.modificarSancion(sancion.id, { ...datos, justificacion, reactivar })
              : api.crearSancion({ ...datos, usuarioId: incidencia!.usuarioId, prestamoId: incidencia!.prestamoId }), !!incidencia)} />}
          {accion && <form className="formulario bloque-expediente" onSubmit={(e) => { e.preventDefault(); void ejecutar(() => accion === 'descartar'
            ? api.descartarIncidencia(incidencia!.prestamoId,motivo) : api.accionSancion(sancion!.id,accion,motivo), accion === 'descartar') }}>
            <fieldset disabled={ocupado} className="formulario-sin-borde"><legend>{accion === 'revocar' ? 'Revocar y dejar sin efecto' : accion === 'pago' ? 'Confirmar pago' : accion === 'cumplir' ? 'Confirmar cumplimiento' : 'Resolver sin sanción'}</legend>
              {accion === 'revocar' && <p className="nota-informativa">Se pondrán en cero días y multa, eliminando el bloqueo de esta sanción. Conservaremos sus valores originales y tu justificación en auditoría.</p>}
              <label>Justificación{accion === 'pago' ? ' y referencia de pago' : ''}<textarea required maxLength={1000} rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
              <div className="acciones-fila"><button className="boton primario">Confirmar</button><button className="boton secundario" type="button" onClick={() => setAccion(null)}>Cancelar</button></div>
            </fieldset>
          </form>}
          {sancion && <HistorialSancion cambios={cambios} />}
          {incidencia && <p className="nota-informativa">La inspección sugiere {incidencia.diasSugeridos} día(s). Puedes ajustar la medida o registrar una advertencia sin bloqueo. No hay sanciones automáticas.</p>}
        </>}
      </>}
    </PanelLateral>}
  </div>
}

function EditorSancion({ sancion, incidencia, ocupado, guardar, cancelar }: {
  sancion: Sancion | null; incidencia: Incidencia | null; ocupado: boolean
  guardar: (datos: DatosSancion, justificacion: string, reactivar: boolean) => Promise<void>; cancelar: () => void
}) {
  const [datos, setDatos] = useState<DatosSancion>({ motivo: sancion?.motivo ?? (incidencia?.prestamo?.inspeccion?.estadoFisico === 'PERDIDO' ? 'PERDIDA' : incidencia?.prestamo?.inspeccion?.estadoFisico === 'DANADO' ? 'DANO' : 'RETRASO'),
    diasSuspension: sancion?.diasSuspension ?? incidencia?.diasSugeridos ?? 0, multa: sancion?.multa ?? 0,
    observaciones: textoLegible(sancion?.observaciones ?? incidencia?.prestamo?.inspeccion?.observaciones, '') })
  const [justificacion, setJustificacion] = useState('')
  const [reactivar, setReactivar] = useState(false)
  function enviar(e: FormEvent) { e.preventDefault(); void guardar(datos,justificacion,reactivar) }
  return <form className="formulario bloque-expediente" onSubmit={enviar}><fieldset disabled={ocupado} className="formulario-sin-borde">
    <legend>{sancion ? 'Corregir decisión' : 'Nueva decisión sobre la devolución'}</legend>
    {sancion && sancion.estado !== 'ACTIVA' && <><label className="opcion-permiso"><input type="checkbox" checked={reactivar} onChange={(e) => {
      setReactivar(e.target.checked); if (!e.target.checked && sancion.estado === 'ANULADA') setDatos({ ...datos, diasSuspension: 0, multa: 0 })
    }} />Reactivar esta sanción explícitamente</label><p className="nota-informativa">{reactivar ? 'Volverá a estar activa. La suspensión se contará desde hoy y la multa quedará pendiente.' : 'Corregir no reactiva la sanción ni vuelve a bloquear al prestatario.'}</p></>}
    <CamposSancion key={String(reactivar)} valor={datos} cambiar={setDatos} sinImportes={sancion?.estado === 'ANULADA' && !reactivar} />
    {sancion && <label>Justificación de la corrección<textarea rows={2} required maxLength={1000} value={justificacion} onChange={(e) => setJustificacion(e.target.value)} /></label>}
    <div className="acciones-fila"><button className="boton primario">{ocupado ? 'Guardando…' : 'Guardar decisión'}</button><button className="boton secundario" type="button" onClick={cancelar}>Cancelar</button></div>
  </fieldset></form>
}
