package com.biblioteca.infrastructure.persistence.jpa.adapter;

import com.biblioteca.circulation.application.port.IncidenciasDevolucionPort;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.shared.application.port.AvisosPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.Clock;
import java.sql.Timestamp;

@Repository
public class IncidenciasDevolucionJdbcAdapter implements IncidenciasDevolucionPort {
    private final JdbcTemplate jdbc;
    private final AvisosPort avisos;
    private final Clock clock;
    public IncidenciasDevolucionJdbcAdapter(JdbcTemplate jdbc, AvisosPort avisos, Clock clock) {
        this.jdbc=jdbc; this.avisos=avisos; this.clock=clock;
    }
    public void registrar(PrestamoId prestamo, UsuarioId operador, String detalle) {
        jdbc.update("INSERT INTO incidencias_devolucion(prestamo_id,operador_id,detalle,fecha) VALUES(?,?,?,?)",
                prestamo.value(), operador.value(), detalle, Timestamp.from(clock.instant()));
        avisos.administracion("incidencia:"+prestamo.value(), "SANCION",
                "Devolucion pendiente de evaluacion: " + detalle, "/sanciones");
    }
}
