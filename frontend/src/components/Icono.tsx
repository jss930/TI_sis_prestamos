interface Props { nombre: string }
const trazos: Record<string, string> = {
  sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
  luna: 'M20.8 13A9 9 0 0 1 11 3.2 9 9 0 1 0 20.8 13Z',
  cerrar: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 6h16M4 12h16M4 18h16',
  detalle: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  editar: 'm16 3 5 5M3 21l5-1L21 7a2 2 0 0 0-5-5L3 15v6Z',
  reportes: 'M4 3h16v18H4zM8 16v-4M12 16V8M16 16v-6',
  desplegar: 'm6 9 6 6 6-6',
  historial: 'M12 8v5l3 2M3 12a9 9 0 1 0 3-7M3 3v5h5',
  flecha: 'M5 12h14m-6-6 6 6-6 6',
  contraer: 'M14 5 7 12l7 7',
  avisos: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
  calendario: 'M3 5h18v16H3zM3 10h18M7 2v6M17 2v6',
  'mi-cuenta': 'M20 21v-2a7 7 0 0 0-14 0v2M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  resumen: 'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  personas: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  catalogo: 'M12 5v16M12 5C9 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 1',
  prestamos: 'M4 7h16m-5-5 5 5-5 5M20 17H4m5-5-5 5 5 5',
  reservas: 'M8 3H5v18h14V3h-3M8 2h8v4H8zM8 11h8M8 15h5',
  sanciones: 'm12 3 10 18H2L12 3Zm0 6v5m0 3v1',
  administracion: 'M4 6h16M4 12h16M4 18h16M8 3v6M16 9v6M9 15v6',
  atencion: 'M4 21v-7h16v7M7 14V9a5 5 0 0 1 10 0v5M2 21h20M9 5V2h6v3',
  actividad: 'M4 5h16v16H4zM8 2v6M16 2v6M8 12h8M8 16h5',
  salir: 'M9 4H3v16h6M9 12h12m-5-5 5 5-5 5',
}
export default function Icono({ nombre }: Props) {
  const clave = nombre.replace('mis-', '')
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={trazos[clave] ?? trazos.catalogo} /></svg>
}
