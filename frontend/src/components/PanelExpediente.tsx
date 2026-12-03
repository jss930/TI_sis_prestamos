import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { contextoRetorno } from '../utils/retorno'
import { useExpediente } from '../hooks/useExpediente'
import { api, mensajeDeError } from '../services/api'
import type { CambioSancion, Historial, Sancion } from '../types'
import { dinero, etiquetaMotivo, fechaCorta } from '../utils/format'
import { textoLegible } from '../utils/presentacion'
import PanelLateral from './PanelLateral'
import EstadoCarga from './EstadoCarga'
import DetallePrestamo from './DetallePrestamo'
import ResultadoInspeccion from './ResultadoInspeccion'
import RecorridoPrestamo from './RecorridoPrestamo'
import HistorialSancion from './HistorialSancion'
import Icono from './Icono'

type Movimiento = Historial['prestamos'][number]
interface Contenido { prestamo: Movimiento | null; sanciones: Sancion[]; sancion: Sancion | null; cambios: CambioSancion[] }
const VACIO: Contenido = { prestamo: null, sanciones: [], sancion: null, cambios: [] }

/** Un unico panel contextual: cambiar de seccion no apila dialogos. */
export default function PanelExpediente({ puedeGestionar }: { puedeGestionar: boolean }) {
  const { actual, abrir, cerrar } = useExpediente()
  const location = useLocation()
  const tipo = actual?.tipo
  const id = actual?.id
  const [contenido, setContenido] = useState<Contenido>(VACIO)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let vigente = true
    setContenido(VACIO); setError('')
    if (!tipo || !id) return
    setCargando(true)
    const cargar = async (): Promise<Contenido> => {
      if (tipo === 'sancion') {
        const [s, cambios] = await Promise.all([api.getSancion(id), api.historialSancion(id)])
        return { prestamo: s.prestamo, sancion: s, sanciones: [s], cambios }
      }
      const p = await api.getDetallePrestamo(id)
      const sanciones = tipo === 'historial' ? (await api.getBandejaSanciones('TODAS',0,'',undefined,id)).registros : []
      return { prestamo: p, sancion: null, sanciones, cambios: [] }
    }
    void cargar().then((r) => { if (vigente) setContenido(r) })
      .catch((e) => { if (vigente) setError(mensajeDeError(e)) })
      .finally(() => { if (vigente) setCargando(false) })
    return () => { vigente = false }
  }, [tipo,id,revision])
  if (!actual) return null
  const { prestamo: p, sancion: s } = contenido
  const titulos = { prestamo: 'Detalle del préstamo', inspeccion: 'Detalle de inspección', historial: 'Historial del préstamo', sancion: 'Decisión' }
  return <PanelLateral titulo={titulos[actual.tipo]} cerrar={cerrar}>
    {cargando ? <EstadoCarga mensaje="Consultando expediente…" tipo="detalle" /> : error ? <div role="alert" className="aviso error-aviso">{error}
      <button className="boton secundario" onClick={() => setRevision(revision+1)}>Reintentar</button></div> : <>
      <div className="contexto-expediente"><span className="caso-icono"><Icono nombre={s ? 'sanciones' : 'prestamos'} /></span><div>
        <strong>{p?.titulo ?? 'Registro histórico de sanción'}</strong><small>{p ? `${p.barcode} · ${p.prestatario}` : 'Sin préstamo de origen vinculado'}</small>
      </div></div>
      {p && <nav className="segmentos secciones-expediente" aria-label="Secciones del préstamo">
        {([['prestamo','Préstamo'], ['inspeccion','Inspección'], ['historial','Recorrido']] as const).map(([vista,texto]) =>
          <button key={vista} aria-pressed={tipo === vista} onClick={() => abrir(vista,p.id,true)}>{texto}</button>)}
      </nav>}
      {tipo === 'prestamo' && p && <DetallePrestamo prestamo={p} expandido mostrarInspeccion={false} />}
      {tipo === 'inspeccion' && p && <ResultadoInspeccion prestamo={p} acceso={false} />}
      {tipo === 'historial' && p && <RecorridoPrestamo prestamo={p} sanciones={contenido.sanciones} />}
      {s && <><section className="bloque-expediente"><h3>{etiquetaMotivo(s.motivo)}</h3>
        <span className={`estado-caso ${s.vigente ? 'pendiente' : 'resuelto'}`}>{s.estado === 'ANULADA' ? 'Sin efecto' : s.estado === 'CUMPLIDA' ? 'Cumplida' : s.vigente ? 'Activa' : 'Sin pendientes'}</span>
        <div className="resumen-medidas"><div><span>Suspensión</span><strong>{s.diasSuspension} día(s)</strong></div><div><span>Multa</span><strong>{dinero(s.multa,s.moneda)}</strong></div></div>
        <p>{fechaCorta(s.fechaInicio)} — {fechaCorta(s.fechaFin)}</p><p>{textoLegible(s.observaciones)}</p>
        {s.estado === 'ANULADA' && <p className="nota-informativa">Esta decisión no genera días ni deuda. Sus valores originales y cambios se conservan abajo.</p>}
      </section><HistorialSancion cambios={contenido.cambios} />
        {puedeGestionar && <Link className="boton secundario" to={`/sanciones?sancion=${s.id}`}>Gestionar esta sanción →</Link>}
      </>}
      {p && <footer className="pie-expediente"><Link className="boton secundario" to={`/prestamos/${p.id}`} state={contextoRetorno(location)}><Icono nombre="historial" />Ver préstamo</Link>
      </footer>}
    </>}
  </PanelLateral>
}
