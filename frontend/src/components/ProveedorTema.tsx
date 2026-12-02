import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { preferenciaTema, resolverTema, type Tema } from '../utils/tema'

const ContextoTema = createContext<{ tema: Tema; alternarTema: () => void } | null>(null)

export default function ProveedorTema({ children }: { children: ReactNode }) {
  const [preferencia, setPreferencia] = useState(() => {
    try { return preferenciaTema(localStorage.getItem('biblioteca_tema')) }
    catch { return null }
  })
  const [sistemaOscuro, setSistemaOscuro] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const tema = resolverTema(preferencia, sistemaOscuro)

  useEffect(() => {
    const consulta = window.matchMedia('(prefers-color-scheme: dark)')
    const actualizar = () => setSistemaOscuro(consulta.matches)
    actualizar()
    consulta.addEventListener('change', actualizar)
    const sincronizar = (evento: StorageEvent) => {
      if (evento.key === 'biblioteca_tema' || evento.key === null) setPreferencia(preferenciaTema(evento.newValue))
    }
    window.addEventListener('storage', sincronizar)
    return () => {
      consulta.removeEventListener('change', actualizar)
      window.removeEventListener('storage', sincronizar)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.tema = tema
    document.documentElement.style.colorScheme = tema === 'oscuro' ? 'dark' : 'light'
  }, [tema])

  function alternarTema() {
    const siguiente = tema === 'oscuro' ? 'claro' : 'oscuro'
    setPreferencia(siguiente)
    try { localStorage.setItem('biblioteca_tema', siguiente) }
    catch { /* El selector sigue funcionando cuando el almacenamiento esta bloqueado. */ }
  }

  return <ContextoTema.Provider value={{ tema, alternarTema }}>{children}</ContextoTema.Provider>
}

export function useTema() {
  const contexto = useContext(ContextoTema)
  if (!contexto) throw new Error('El selector de tema requiere ProveedorTema')
  return contexto
}
