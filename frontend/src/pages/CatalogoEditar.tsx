import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { contextoRetorno } from '../utils/retorno'
import PageHeader from '../components/PageHeader'
import type { CatalogoItem, Ejemplar } from '../types'
import GestionEjemplares from '../components/GestionEjemplares'
import Icono from '../components/Icono'

export default function CatalogoEditar({ itemId, catalogo, ejemplares, actualizar, recargar }: { itemId?: string; catalogo: CatalogoItem[]; ejemplares: Ejemplar[]; actualizar: (id: string, titulo: string) => Promise<void>; recargar: () => Promise<void> }) {
  const navegar = useNavigate(); const item = catalogo.find((i) => i.id === itemId)
  const location = useLocation()
  const [titulo, setTitulo] = useState(item?.titulo ?? ''); const [guardando, setGuardando] = useState(false); const [error, setError] = useState<string | null>(null)
  const [editando, setEditando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  async function enviar(e: FormEvent) { e.preventDefault(); if (!itemId || guardando || !titulo.trim()) return; setGuardando(true); setError(null); try { await actualizar(itemId, titulo.trim()); setEditando(false); setMensaje('Título actualizado.') } catch (ex) { setError(ex instanceof Error ? ex.message : 'No se pudo actualizar.') } finally { setGuardando(false) } }
  return <><PageHeader volverA="/admin/catalogo" titulo={item?.titulo ?? 'Ejemplares'} descripcion="Administra las copias físicas de este recurso."
    juntoAlTitulo={<button className="boton-icono editar-titulo" type="button" aria-label="Editar título" title="Editar título" aria-expanded={editando} disabled={guardando} onClick={() => { setEditando((v) => !v); setTitulo(item?.titulo ?? ''); setError(null); setMensaje('') }}><Icono nombre="editar" /></button>} />
    {error && <div className="aviso error-aviso" role="alert">{error}</div>}
    {mensaje && <p className="aviso correcto-aviso" role="status">{mensaje}</p>}
    {editando && <form className="panel formulario tarea-form" onSubmit={enviar}><label>Título<input autoFocus required maxLength={150} disabled={guardando} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label><div className="acciones-finales"><button className="boton secundario" type="button" disabled={guardando} onClick={() => { setEditando(false); setError(null) }}>Cancelar</button><button className="boton primario" disabled={guardando || !titulo.trim()}>{guardando ? 'Guardando…' : 'Guardar título'}</button></div></form>}
    {item && <section className="panel">
      <GestionEjemplares ejemplares={ejemplares.filter((e) => e.catalogoItemId === item.id)} actualizar={recargar} />
      <button className="boton secundario" onClick={() => navegar(`/admin/catalogo/${item.id}/ejemplares/nuevo`, { state: contextoRetorno(location) })}>+ Añadir ejemplar</button>
    </section>}
  </>
}
