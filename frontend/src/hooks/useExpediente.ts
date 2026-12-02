import { useSearchParams } from 'react-router-dom'
import { leerExpediente, parametrosExpediente, type TipoExpediente } from '../utils/expedientes'

export function useExpediente() {
  const [parametros, cambiar] = useSearchParams()
  return {
    actual: leerExpediente(parametros),
    abrir: (tipo: TipoExpediente, id: string, reemplazar = false) =>
      cambiar((p) => parametrosExpediente(p, { tipo, id }), { replace: reemplazar }),
    cerrar: () => cambiar((p) => parametrosExpediente(p, null), { replace: true }),
  }
}
