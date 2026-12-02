export type Tema = 'claro' | 'oscuro'

export function preferenciaTema(valor: unknown): Tema | null {
  return valor === 'claro' || valor === 'oscuro' ? valor : null
}

export function resolverTema(preferencia: unknown, sistemaOscuro: boolean): Tema {
  return preferenciaTema(preferencia) ?? (sistemaOscuro ? 'oscuro' : 'claro')
}
