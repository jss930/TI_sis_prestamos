import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { Historial, VistaPrestamos } from '../types'
import { fechaCorta, fechaHoraLima, horaCorta, nombrePresentacion } from '../utils/format'
import { contextoRetorno } from '../utils/retorno'
import Tabla, { type Columna } from './Tabla'
import EtiquetaEstado from './EtiquetaEstado'

type Movimiento = Historial['prestamos'][number]

export function FechaPrestamo({ valor }: { valor: string | null }) {
  return valor ? <time className="fecha-prestamo" dateTime={valor} title={fechaHoraLima(valor)}>
    <span>{fechaCorta(valor)}</span><small>{horaCorta(valor)}</small>
  </time> : <span>—</span>
}

export default function TablaPrestamos({ registros, vista = 'TODOS', registrarDevolucion, registrarInspeccion, ocupado = false }: {
  registros: Movimiento[]; vista?: VistaPrestamos; ocupado?: boolean;
  registrarDevolucion?: (prestamo: Movimiento) => void;
  registrarInspeccion?: (prestamo: Movimiento) => void;
}) {
  const location = useLocation()
  const navegar = useNavigate()
  const columnas: Columna<Movimiento>[] = [
    { clave: 'recurso', titulo: 'Recurso', className: 'columna-recurso', render: (p) => <div className="recurso-prestamo">
      <strong title={p.titulo}>{p.titulo}</strong><small>{p.barcode} · {p.lugarUso === 'DOMICILIO' ? 'Domicilio' : 'Campus'}</small>
    </div> },
    { clave: 'usuario', titulo: 'Usuario', className: 'columna-usuario', render: (p) => <span className="nombre-prestamo" title={p.prestatario}>{nombrePresentacion(p.prestatario)}</span> },
    { clave: 'entrega', titulo: 'Entrega', className: 'columna-fecha', render: (p) => <FechaPrestamo valor={p.entrega} /> },
  ]
  if (vista === 'DEVUELTOS') columnas.push({ clave: 'devolucion', titulo: 'Devolución', className: 'columna-fecha', render: (p) => <FechaPrestamo valor={p.devolucion} /> })
  columnas.push({ clave: 'estado', titulo: 'Estado', className: 'columna-estado', render: (p) => <div className="estado-prestamo">
    <EtiquetaEstado estado={p.estado === 'ACTIVO' && p.vencido ? 'VENCIDO' : p.estado} />
    {p.estado === 'DEVUELTO' && p.devolucion && <small className={p.devolucionTardia ? 'texto-peligro' : ''}>{p.devolucionTardia ? 'Con retraso' : 'A tiempo'}</small>}
  </div> })
  if (vista === 'POR_INSPECCIONAR') columnas.push({ clave: 'inspeccion', titulo: 'Inspección', render: () => <span className="etiqueta espera">Pendiente</span> })
  if (vista === 'ACTIVOS' && registrarDevolucion) columnas.push({
    clave: 'devolucion', titulo: 'Devolución', className: 'no-imprimir',
    render: (p) => p.estado === 'ACTIVO' ? <button className="boton terciario" disabled={ocupado} onClick={() => registrarDevolucion(p)}>Registrar devolución</button> : null,
  })
  columnas.push({ clave: 'accion', titulo: 'Acción', className: 'columna-accion no-imprimir', render: (p) => <div className="acciones-prestamo">
    {vista === 'POR_INSPECCIONAR' && registrarInspeccion && <button className="boton secundario" disabled={ocupado} onClick={() => registrarInspeccion(p)}>Registrar inspección</button>}
    <Link className="boton terciario" to={`/prestamos/${p.id}`} state={contextoRetorno(location)}>Ver detalle</Link>
  </div> })
  return <div className="tabla-prestamos"><Tabla filas={registros} columnas={columnas}
    alSeleccionar={(p) => navegar(`/prestamos/${p.id}`, { state: contextoRetorno(location) })}
    vacio="No hay préstamos que coincidan con esta vista." /></div>
}
