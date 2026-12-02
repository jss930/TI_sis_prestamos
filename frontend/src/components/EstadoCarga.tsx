type TipoCarga = 'resumen' | 'catalogo' | 'tabla' | 'detalle'

export default function EstadoCarga({ mensaje = 'Cargando información…', tipo = 'tabla' }: {
  mensaje?: string
  tipo?: TipoCarga
}) {
  return <div className={`estado-carga estado-carga-${tipo}`} role="status">
    <p className="estado-carga-mensaje">{mensaje}</p>
    <div className="estado-carga-esquema" aria-hidden="true">
      {(tipo === 'resumen' || tipo === 'catalogo') && <div className="carga-tarjetas">
        {Array.from({ length: tipo === 'resumen' ? 4 : 6 }, (_, indice) => <div className="carga-tarjeta" key={indice}>
          {tipo === 'catalogo' && <span className="carga-bloque carga-imagen" />}
          <span className="carga-bloque carga-titulo" />
          <span className={`carga-bloque ${tipo === 'resumen' ? 'carga-cifra' : 'carga-linea'}`} />
          <span className="carga-bloque carga-corta" />
        </div>)}
      </div>}
      {tipo !== 'catalogo' && <div className="carga-listado">
        <span className="carga-bloque carga-titulo" />
        {Array.from({ length: tipo === 'detalle' ? 3 : 5 }, (_, indice) => <div className="carga-fila" key={indice}>
          <span className="carga-bloque carga-linea" />
          <span className="carga-bloque carga-linea" />
          {tipo !== 'detalle' && <span className="carga-bloque carga-corta" />}
        </div>)}
      </div>}
    </div>
  </div>
}
