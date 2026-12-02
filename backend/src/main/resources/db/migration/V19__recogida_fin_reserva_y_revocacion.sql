-- No revive reservas expiradas ni altera prestamos ya entregados.
UPDATE reservas SET fecha_limite_retiro=fin_reserva
WHERE estado='APROBADA' AND fin_reserva IS NOT NULL;

-- Instantanea de migracion; no inventa un operador para registros antiguos sin auditoria.
CREATE TABLE sancion_revocacion_legado (
    sancion_id UUID PRIMARY KEY REFERENCES sanciones(id),
    dias_suspension INTEGER NOT NULL,
    multa NUMERIC(12,2) NOT NULL,
    multa_pagada BOOLEAN NOT NULL,
    fecha_fin DATE NOT NULL,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO sancion_revocacion_legado(sancion_id,dias_suspension,multa,multa_pagada,fecha_fin)
SELECT id,dias_suspension,multa,multa_pagada,fecha_fin FROM sanciones WHERE estado='ANULADA';
UPDATE sanciones SET dias_suspension=0,multa=0,multa_pagada=FALSE,fecha_fin=fecha_inicio WHERE estado='ANULADA';
