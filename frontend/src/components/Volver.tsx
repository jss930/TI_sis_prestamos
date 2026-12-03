import { useLocation, useNavigate } from 'react-router-dom'
import { rutaRetorno } from '../utils/retorno'

export default function Volver({ a, texto = 'Volver' }: { a?: string; texto?: string }) {
  const navegar = useNavigate()
  const location = useLocation()
  return <button className="volver" type="button" onClick={() => a ? navegar(rutaRetorno(location.state, a), { state: (location.state as { origen?: unknown } | null)?.origen ?? null }) : navegar(-1)} aria-label={texto}>
    <span aria-hidden="true">←</span> {texto}
  </button>
}
