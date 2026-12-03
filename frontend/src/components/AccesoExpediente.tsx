import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { contextoRetorno } from '../utils/retorno'
import { useExpediente } from '../hooks/useExpediente'
import type { TipoExpediente } from '../utils/expedientes'
import Icono from './Icono'

export default function AccesoExpediente({ tipo, id, children, className = 'boton terciario' }: {
  tipo: TipoExpediente; id: string; children: ReactNode; className?: string
}) {
  const { abrir } = useExpediente()
  const location = useLocation()
  if (tipo === 'historial') return <Link className={`${className} no-imprimir`} to={`/prestamos/${id}`} state={contextoRetorno(location)} onClick={(e) => e.stopPropagation()}>
    <Icono nombre="historial" />{children}
  </Link>
  return <button type="button" className={`${className} no-imprimir`} onClick={(e) => { e.stopPropagation(); abrir(tipo,id) }}>
    <Icono nombre="detalle" />{children}
  </button>
}
