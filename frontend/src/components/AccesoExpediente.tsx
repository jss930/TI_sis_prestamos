import type { ReactNode } from 'react'
import { useExpediente } from '../hooks/useExpediente'
import type { TipoExpediente } from '../utils/expedientes'
import Icono from './Icono'

export default function AccesoExpediente({ tipo, id, children, className = 'boton terciario' }: {
  tipo: TipoExpediente; id: string; children: ReactNode; className?: string
}) {
  const { abrir } = useExpediente()
  return <button type="button" className={`${className} no-imprimir`} onClick={(e) => { e.stopPropagation(); abrir(tipo,id) }}>
    <Icono nombre={tipo === 'historial' ? 'historial' : 'detalle'} />{children}
  </button>
}
