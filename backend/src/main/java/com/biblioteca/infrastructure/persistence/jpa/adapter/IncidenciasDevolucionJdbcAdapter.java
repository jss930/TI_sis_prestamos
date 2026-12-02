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
    private final com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles;
    public IncidenciasDevolucionJdbcAdapter(JdbcTemplate jdbc, AvisosPort avisos, Clock clock,
            com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles) {
        this.jdbc=jdbc; this.avisos=avisos; this.clock=clock;
        this.detalles=detalles;
    }
    public void registrar(PrestamoId prestamo, UsuarioId operador, String detalle) {
        jdbc.update("INSERT INTO incidencias_devolucion(prestamo_id,operador_id,detalle,fecha) VALUES(?,?,?,?)",
                prestamo.value(), operador.value(), detalle, Timestamp.from(clock.instant()));
        var p=detalles.consultar(prestamo);
        avisos.administracion("incidencia:"+prestamo.value(), "SANCION",
                "Evalúa la devolución de «" + p.titulo() + "» · " + p.barcode() + ". Revisa la inspección antes de decidir.",
                "/sanciones?incidencia="+prestamo.value());
    }
}
