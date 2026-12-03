-- Las copias pendientes de revision quedan no disponibles como danadas.
-- Se conservan sus notas e historiales; nunca se eliminan ejemplares.
UPDATE ejemplares SET estado_fisico = 'DANADO' WHERE estado_fisico = 'EN_REVISION';

ALTER TABLE ejemplares ADD CONSTRAINT ck_ejemplar_estado_fisico
    CHECK (estado_fisico IN ('DISPONIBLE', 'RESERVADO', 'PRESTADO', 'DANADO', 'PERDIDO', 'BAJA'));
