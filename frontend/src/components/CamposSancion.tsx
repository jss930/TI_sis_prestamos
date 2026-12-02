import { useId, useState } from 'react'
import type { DatosSancion } from '../types'

export default function CamposSancion({ valor, cambiar, sinImportes = false }: {
  valor: DatosSancion; cambiar: (valor: DatosSancion) => void; sinImportes?: boolean
}) {
  const id = useId()
  const [suspender, setSuspender] = useState(valor.diasSuspension > 0)
  const [multar, setMultar] = useState(valor.multa > 0)
  return <>
    <label>Motivo de evaluación<select value={valor.motivo} onChange={(e) => cambiar({ ...valor, motivo: e.target.value as DatosSancion['motivo'] })}>
      <option value="RETRASO">Retraso de devolución</option><option value="DANO">Daño del bien</option><option value="PERDIDA">Pérdida del bien</option>
    </select></label>
    {!sinImportes && <div className="opciones-consecuencia">
      <label className="opcion-permiso"><input type="checkbox" checked={suspender} aria-controls={`${id}-dias`}
        onChange={(e) => { setSuspender(e.target.checked); if (!e.target.checked) cambiar({ ...valor, diasSuspension: 0 }) }} /> Aplicar suspensión</label>
      <label className="opcion-permiso"><input type="checkbox" checked={multar} aria-controls={`${id}-multa`}
        onChange={(e) => { setMultar(e.target.checked); if (!e.target.checked) cambiar({ ...valor, multa: 0 }) }} /> Aplicar multa</label>
    </div>}
    {!sinImportes && (suspender || multar) && <div className="campos dos">
      {suspender && <label id={`${id}-dias`}>Días de suspensión<input type="number" min="0" max="3650" step="1" required value={valor.diasSuspension}
        onChange={(e) => cambiar({ ...valor, diasSuspension: Number(e.target.value) })} /></label>}
      {multar && <label id={`${id}-multa`}>Importe de la multa (S/)<input type="number" min="0" max="9999999999.99" step="0.01" required value={valor.multa}
        onChange={(e) => cambiar({ ...valor, multa: Number(e.target.value) })} /></label>}
    </div>}
    {!sinImportes && !valor.diasSuspension && !valor.multa && <p className="nota-informativa">Advertencia documentada: no bloquea reservas ni genera deuda.</p>}
    <label>Observaciones y fundamento<textarea required rows={3} maxLength={500} value={valor.observaciones}
      onChange={(e) => cambiar({ ...valor, observaciones: e.target.value })} placeholder="Explica qué ocurrió y el fundamento de tu decisión." /></label>
  </>
}
