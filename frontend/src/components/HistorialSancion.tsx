import type { CambioSancion } from '../types'
import { fechaHoraLima } from '../utils/format'
import { camposAuditoria, textoLegible } from '../utils/presentacion'

export default function HistorialSancion({ cambios }: { cambios: CambioSancion[] }) {
  const acciones: Record<string, string> = { REGISTRAR: 'Evaluación registrada', MODIFICAR: 'Registro corregido', REACTIVAR: 'Sanción reactivada', REVOCAR: 'Sanción revocada', PAGO: 'Pago confirmado', CUMPLIR: 'Sanción cumplida' }
  return <section><h3>Decisiones y responsables</h3>
    {!cambios.length && <p>No hay cambios registrados para este expediente histórico.</p>}
    <ol className="linea-tiempo">{cambios.map((c) => <li key={c.id}><strong>{acciones[c.accion] ?? 'Actualización del expediente'}</strong>
      <small>{fechaHoraLima(c.fecha)} · {c.responsable || 'Personal de biblioteca'}</small>
      <p>{textoLegible(c.motivo)}</p>
      <details><summary>Ver qué cambió</summary><div className="comparacion-cambios">
        {[['Antes', c.anterior], ['Después', c.posterior]].map(([titulo, valor]) => <section key={titulo}><h4>{titulo}</h4>
          {camposAuditoria(valor).length ? <dl>{camposAuditoria(valor).map((v) => <div key={v.etiqueta}><dt>{v.etiqueta}</dt><dd>{v.valor}</dd></div>)}</dl> : <p>Sin registro previo</p>}
        </section>)}
      </div></details>
    </li>)}</ol>
  </section>
}
