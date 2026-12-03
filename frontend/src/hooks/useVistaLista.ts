import { useLocation, useSearchParams } from 'react-router-dom'

/** La URL conserva la búsqueda y la página al abrir un registro y volver. */
export function useVistaLista<T extends Record<string, string | number>>(inicial: T) {
  const [parametros, setParametros] = useSearchParams()
  const location = useLocation()
  const vista = Object.fromEntries(Object.entries(inicial).map(([clave, defecto]) => {
    const raw = parametros.get(clave)
    const valor = typeof defecto === 'number'
      ? raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : defecto
      : raw ?? defecto
    return [clave, valor]
  })) as T
  function cambiar(cambios: Partial<T>) {
    setParametros((actuales) => {
      const nuevos = new URLSearchParams(actuales)
      for (const [clave, valor] of Object.entries(cambios)) {
        if (valor === inicial[clave] || valor === '') nuevos.delete(clave)
        else if (valor !== undefined) nuevos.set(clave, String(valor))
      }
      return nuevos
    }, { replace: true, state: location.state })
  }
  return [vista, cambiar] as const
}
