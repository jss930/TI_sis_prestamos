import type { ReactNode } from 'react'
import Volver from './Volver'

export default function PageHeader({ titulo, descripcion, volverA, acciones, juntoAlTitulo }: {
  titulo: string; descripcion?: string; volverA?: string; acciones?: ReactNode; juntoAlTitulo?: ReactNode
}) {
  return <header className="page-header">
    <div>{volverA && <Volver a={volverA} />}<div className="titulo-con-accion"><h1>{titulo}</h1>{juntoAlTitulo}</div>{descripcion && <p>{descripcion}</p>}</div>
    {acciones && <div className="page-actions">{acciones}</div>}
  </header>
}
