import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import Icono from './Icono'

export default function PanelLateral({ titulo, cerrar, ocupado = false, children }: {
  titulo: string; cerrar: () => void; ocupado?: boolean; children: ReactNode
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const tituloId = useId()
  useEffect(() => {
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogo.current?.showModal()
    return () => { document.body.style.overflow = anterior; dialogo.current?.close() }
  }, [])
  return createPortal(<dialog ref={dialogo} className="panel-lateral" aria-labelledby={tituloId}
    onCancel={(e) => { e.preventDefault(); if (!ocupado) cerrar() }}
    onClick={(e) => { if (e.target === e.currentTarget && !ocupado) cerrar() }}>
    <div className="panel-lateral-interior">
      <header className="panel-lateral-cabecera"><div><span className="sobrelinea">BIBLIOTECA · EXPEDIENTE</span><h2 id={tituloId}>{titulo}</h2></div>
        <button className="boton-icono" aria-label="Cerrar detalle" disabled={ocupado} onClick={cerrar}><Icono nombre="cerrar" /></button></header>
      <div className="panel-lateral-cuerpo">{children}</div>
    </div>
  </dialog>, document.body)
}
