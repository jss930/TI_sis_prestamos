ALTER TABLE sanciones ADD COLUMN multa_pagada BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE sancion_cambios (
    id UUID PRIMARY KEY,
    sancion_id UUID NOT NULL REFERENCES sanciones(id),
    operador_id UUID NOT NULL REFERENCES usuarios(id),
    accion VARCHAR(30) NOT NULL,
    motivo VARCHAR(1000) NOT NULL,
    anterior TEXT NOT NULL,
    posterior TEXT NOT NULL,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_sancion_cambios ON sancion_cambios(sancion_id, fecha);

CREATE TABLE avisos (
    id UUID PRIMARY KEY,
    usuario_id UUID NOT NULL REFERENCES usuarios(id),
    clave VARCHAR(250) NOT NULL,
    categoria VARCHAR(30) NOT NULL,
    mensaje VARCHAR(1000) NOT NULL,
    ruta VARCHAR(250) NOT NULL,
    leido BOOLEAN NOT NULL DEFAULT FALSE,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL,
    UNIQUE(usuario_id, clave)
);
CREATE INDEX idx_avisos_usuario_fecha ON avisos(usuario_id, fecha);

CREATE TABLE incidencias_devolucion (
    prestamo_id UUID PRIMARY KEY REFERENCES prestamos(id),
    operador_id UUID NOT NULL REFERENCES usuarios(id),
    detalle VARCHAR(1000) NOT NULL,
    fecha TIMESTAMP WITH TIME ZONE NOT NULL,
    resuelta BOOLEAN NOT NULL DEFAULT FALSE,
    resolucion VARCHAR(1000),
    resuelta_por UUID REFERENCES usuarios(id),
    fecha_resolucion TIMESTAMP WITH TIME ZONE
);

CREATE TABLE cierres_atencion (
    fecha DATE PRIMARY KEY,
    motivo VARCHAR(250) NOT NULL,
    operador_id UUID NOT NULL REFERENCES usuarios(id)
);
