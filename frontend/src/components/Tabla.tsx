import type { ReactNode } from 'react'

export interface Columna<T> {
  clave: string
  titulo: string
  className?: string
  render?: (fila: T) => ReactNode
}

interface Props<T extends { id?: string }> {
  columnas: Columna<T>[]
  filas: T[]
  vacio?: string
  alSeleccionar?: (fila: T) => void
}

export default function Tabla<T extends { id?: string }>({
  columnas,
  filas,
  vacio = 'No hay registros para mostrar',
  alSeleccionar,
}: Props<T>) {
  return (
    <div className="tabla-contenedor">
      <table>
        <thead>
          <tr>
            {columnas.map((columna) => (
              <th key={columna.clave} className={columna.className}>{columna.titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.length ? (
            filas.map((fila, indice) => (
              <tr key={fila.id ?? indice} className={alSeleccionar ? 'fila-seleccionable' : undefined}
                tabIndex={alSeleccionar ? 0 : undefined} onClick={alSeleccionar ? (e) => {
                  if (e.target instanceof Element && e.target.closest('button,a,input,select,textarea,summary')) return
                  alSeleccionar(fila)
                } : undefined}
                onKeyDown={alSeleccionar ? (e) => { if (e.target === e.currentTarget && ['Enter',' '].includes(e.key)) { e.preventDefault(); alSeleccionar(fila) } } : undefined}>
                {columnas.map((columna) => (
                  <td key={columna.clave} className={columna.className}>
                    {columna.render ? columna.render(fila) : String((fila as Record<string, unknown>)[columna.clave] ?? '')}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columnas.length} className="vacio">
                {vacio}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
