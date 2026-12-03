export default function Paginacion({ pagina, total, tamano = 10, cambiar, ocupado = false }: {
  pagina: number; total: number; tamano?: number; cambiar: (pagina: number) => void; ocupado?: boolean
}) {
  const paginas = Math.max(1, Math.ceil(total / tamano))
  const inicio = Math.max(0, Math.min(pagina - 2, paginas - 5))
  return <nav className="paginacion paginacion-prestamos" aria-label="Paginación de préstamos">
    <span>{total ? `Mostrando ${pagina * tamano + 1}–${Math.min((pagina + 1) * tamano, total)} de ${total}` : '0 resultados'}</span>
    <div>
      <button className="boton terciario" aria-label="Página anterior" disabled={ocupado || pagina === 0} onClick={() => cambiar(pagina-1)}>‹</button>
      {Array.from({ length: Math.min(5, paginas) }, (_, i) => inicio+i).map((p) => <button key={p}
        className={`boton ${p === pagina ? 'primario' : 'terciario'}`} aria-label={`Página ${p+1}`}
        aria-current={p === pagina ? 'page' : undefined} disabled={ocupado || p === pagina} onClick={() => cambiar(p)}>{p+1}</button>)}
      <button className="boton terciario" aria-label="Página siguiente" disabled={ocupado || pagina >= paginas-1} onClick={() => cambiar(pagina+1)}>›</button>
    </div>
  </nav>
}
