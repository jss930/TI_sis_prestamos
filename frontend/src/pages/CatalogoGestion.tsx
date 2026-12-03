import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import type { CatalogoItem, Ejemplar } from '../types'
import { descripcionItem } from '../utils/format'
import PanelLateral from '../components/PanelLateral'
import GestionEjemplares from '../components/GestionEjemplares'
import { useVistaLista } from '../hooks/useVistaLista'
import { contextoRetorno } from '../utils/retorno'

export default function CatalogoGestion({ catalogo, ejemplares, activar, desactivar, puedeVerHistorial, actualizar }: { catalogo: CatalogoItem[]; ejemplares: Ejemplar[]; activar: (id: string) => Promise<void>; desactivar: (id: string) => Promise<void>; puedeVerHistorial: boolean; actualizar: () => Promise<void> }) {
  const navegar = useNavigate(); const location = useLocation(); const [procesando, setProcesando] = useState<string | null>(null)
  const [{ busqueda: q, recurso: seleccionId }, cambiarVista] = useVistaLista({ busqueda: '', recurso: '' })
  const setSeleccionId = (id: string | null) => cambiarVista({ recurso: id ?? '' })
  const abrir = (ruta: string) => navegar(ruta, { state: contextoRetorno(location) })
  const [error, setError] = useState('')
  const seleccionado = catalogo.find((i) => i.id === seleccionId)
  const items = useMemo(() => catalogo.filter((i) => `${i.titulo} ${descripcionItem(i)}`.toLowerCase().includes(q.toLowerCase())), [catalogo, q])
  async function estado(item: CatalogoItem) { setProcesando(item.id); setError(''); try { await (item.activo ? desactivar(item.id) : activar(item.id)) } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cambiar el estado.') } finally { setProcesando(null) } }
  return <><PageHeader volverA="/catalogo" titulo="Gestión del catálogo" descripcion="Administra títulos y copias sin mezclar estas tareas con la consulta pública."
    acciones={<button className="boton primario" onClick={() => abrir('/admin/catalogo/nuevo')}>+ Nuevo título</button>} />
    {error && <p className="aviso error-aviso" role="alert">{error}</p>}
    <section className="panel"><label className="busqueda-catalogo">Buscar en el catálogo<input className="buscador" type="search" value={q} onChange={(e) => cambiarVista({ busqueda: e.target.value })} /></label>
      <div className="tabla-contenedor"><table><thead><tr><th>TÍTULO</th><th>TIPO</th><th>COPIAS</th><th>ESTADO DEL TÍTULO</th><th>ACCIONES</th></tr></thead><tbody>{items.map((item) => <tr key={item.id}><td><button className="enlace titulo-catalogo" onClick={() => setSeleccionId(item.id)} aria-label={`Gestionar ejemplares de ${item.titulo}`}>{item.titulo}</button><small className="tabla-subtexto">{descripcionItem(item)}</small></td><td>{item.tipo}</td><td>{ejemplares.filter((e) => e.catalogoItemId === item.id).length}</td><td><span className={`status-dot ${item.activo ? 'ok' : ''}`}>{item.activo ? 'Activo' : 'Inactivo'}</span></td><td><div className="acciones-fila"><button className="boton terciario" onClick={() => abrir(`/admin/catalogo/${item.id}/editar`)}>Ejemplares</button><button className="boton terciario" onClick={() => abrir(`/admin/catalogo/${item.id}/ejemplares/nuevo`)}>Añadir ejemplar</button><button className="boton terciario" disabled={procesando === item.id} onClick={() => void estado(item)}>{item.activo ? 'Desactivar título' : 'Activar título'}</button></div></td></tr>)}</tbody></table></div>
      {puedeVerHistorial && <details><summary>Historial de ejemplares físicos</summary>
        <ul>{ejemplares.filter((e) => items.some((i) => i.id === e.catalogoItemId)).map((e) => <li key={e.id}>
          <button className="boton terciario" type="button" onClick={() => navegar(`/historial?tipo=ejemplar&id=${e.id}`)}>
            {e.barcode} · {catalogo.find((i) => i.id === e.catalogoItemId)?.titulo} — Ver historial
          </button></li>)}</ul>
      </details>}
    </section>
    {seleccionado && <PanelLateral titulo={seleccionado.titulo} cerrar={() => setSeleccionId(null)}>
      <p>{descripcionItem(seleccionado)}</p>
      <p className="nota-informativa">Título {seleccionado.activo ? 'activo' : 'inactivo'}. La disponibilidad de cada copia se gestiona por separado.</p>
      <GestionEjemplares key={seleccionado.id} ejemplares={ejemplares.filter((e) => e.catalogoItemId === seleccionado.id)} actualizar={actualizar} />
      <button className="boton secundario" onClick={() => abrir(`/admin/catalogo/${seleccionado.id}/editar`)}>Ver ejemplares</button>
    </PanelLateral>}
  </>
}
