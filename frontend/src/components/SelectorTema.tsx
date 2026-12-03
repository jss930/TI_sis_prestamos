import Icono from './Icono'
import { useTema } from './ProveedorTema'

export default function SelectorTema() {
  const { tema, alternarTema } = useTema()
  const etiqueta = tema === 'oscuro' ? 'Modo claro' : 'Modo oscuro'
  return <button className="selector-tema" type="button" onClick={alternarTema}
    aria-label={`Cambiar a ${etiqueta.toLowerCase()}`} title={`Cambiar a ${etiqueta.toLowerCase()}`}>
    <Icono nombre={tema === 'oscuro' ? 'sol' : 'luna'} />
    <span className="nav-texto">Apariencia</span>
  </button>
}
