import { useState } from 'react'
import { Link } from 'react-router-dom'
import CalendarioGestion from '../components/CalendarioGestion'
import DatosCuentaForm from '../components/DatosCuentaForm'
import EtiquetaEstado from '../components/EtiquetaEstado'
import type { DatosCuentaPendiente, Usuario } from '../types'
import { etiquetaPerfil } from '../utils/format'

export default function MiCuenta({ usuario, actualizar }: {
  usuario: Usuario | null; actualizar: (id: string, datos: DatosCuentaPendiente) => Promise<void>
}) {
  const [calendarioAbierto, setCalendarioAbierto] = useState(false)
  if (!usuario) return <section className="panel"><p>No se pudieron cargar los datos de tu cuenta.</p></section>
  return <><section className="panel formulario">
    <h2>Mi cuenta</h2>
    <EtiquetaEstado estado={usuario.estado} />
    <p>{usuario.nombreCompleto} · {etiquetaPerfil(usuario.perfil)}</p>
    {usuario.estado === 'PROVISIONAL' && <p>Podrás solicitar préstamos cuando se valide.</p>}
    {usuario.observacionesRevision && <div className="aviso" role="status">
      <strong>{usuario.correccionPendiente ? 'Datos por corregir' : 'Observaciones'}</strong>
      <p>{usuario.observacionesRevision}</p>
      {!usuario.correccionPendiente && usuario.estado === 'PROVISIONAL' && <p>Datos enviados.</p>}
    </div>}
    <dl className="detalle-solicitud">
      <div><dt>Correo</dt><dd>{usuario.email}</dd></div><div><dt>Código institucional</dt><dd>{usuario.codigoInstitucional ?? 'No registrado'}</dd></div>
      {usuario.fechaValidacion && <div><dt>Validada</dt><dd>{new Date(usuario.fechaValidacion).toLocaleString('es-PE')}</dd></div>}
      {usuario.motivoSuspension && <div><dt>Motivo de suspensión</dt><dd>{usuario.motivoSuspension}</dd></div>}
    </dl>
    {usuario.estado === 'PROVISIONAL' && <details key={usuario.id} className="persona-historial">
      <summary>Editar datos</summary>
      <DatosCuentaForm usuario={usuario} guardar={(datos) => actualizar(usuario.id, datos)} />
    </details>}
  </section>
    {usuario.estado === 'VALIDADO' && usuario.permisos.includes('ADMINISTRAR_SISTEMA') && <section className="panel configuracion-avanzada">
      <h2>Configuración avanzada</h2><p>Herramientas administrativas del sistema.</p>
      <ul className="lista-configuracion">
        <li><div><strong>Calendario</strong><p>Gestiona fechas sin atención y consulta los feriados.</p></div>
          <button className="boton secundario" aria-expanded={calendarioAbierto} onClick={() => setCalendarioAbierto((v) => !v)}>{calendarioAbierto ? 'Cerrar calendario' : 'Administrar calendario'}</button></li>
        <li><div><strong>Usuarios</strong><p>Valida cuentas y administra los accesos.</p></div><Link className="boton secundario" to="/personas">Administrar usuarios</Link></li>
        <li><div><strong>Reportes históricos</strong><p>Consulta préstamos, reservas y sanciones por persona o ejemplar.</p></div><Link className="boton secundario" to="/historial">Consultar reportes</Link></li>
        <li><div><strong>Sistema</strong><p>Revisa el resumen administrativo y las reglas de préstamo.</p></div><Link className="boton secundario" to="/administracion">Consultar sistema</Link></li>
      </ul>
      {calendarioAbierto && <CalendarioGestion />}
    </section>}
  </>
}
