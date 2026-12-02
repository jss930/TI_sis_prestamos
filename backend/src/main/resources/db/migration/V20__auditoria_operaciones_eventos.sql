CREATE TABLE auditoria (
    id UUID PRIMARY KEY,
    correlacion UUID,
    tipo VARCHAR(20) NOT NULL,
    operador_id UUID,
    accion VARCHAR(120) NOT NULL,
    ruta VARCHAR(500) NOT NULL,
    resultado INTEGER,
    detalle TEXT NOT NULL,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_auditoria_fecha ON auditoria(fecha,id);
CREATE INDEX idx_auditoria_correlacion ON auditoria(correlacion);
