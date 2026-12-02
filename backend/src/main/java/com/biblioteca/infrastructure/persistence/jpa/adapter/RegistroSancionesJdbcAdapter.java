package com.biblioteca.infrastructure.persistence.jpa.adapter;

import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.penalties.domain.vo.SancionId;
import com.biblioteca.penalties.application.port.RegistroSancionesPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.List;
import java.util.UUID;

@Repository
public class RegistroSancionesJdbcAdapter implements RegistroSancionesPort {
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final jakarta.persistence.EntityManager em;
    public RegistroSancionesJdbcAdapter(JdbcTemplate jdbc, Clock clock, jakarta.persistence.EntityManager em) {
        this.jdbc = jdbc; this.clock = clock; this.em = em;
    }

    public void registrar(SancionId id, UsuarioId actor, String accion, String motivo, String anterior, String posterior) {
        em.flush();
        jdbc.update("INSERT INTO sancion_cambios(id,sancion_id,operador_id,accion,motivo,anterior,posterior,fecha) VALUES (?,?,?,?,?,?,?,?)",
                UUID.randomUUID(), id.value(), actor.value(), accion, motivo, anterior, posterior, Timestamp.from(clock.instant()));
    }
    public List<Cambio> historial(SancionId id) {
        return jdbc.query("SELECT * FROM sancion_cambios WHERE sancion_id=? ORDER BY fecha DESC, id",
                (r, n) -> new Cambio(r.getObject("id", UUID.class), r.getObject("operador_id", UUID.class),
                        r.getString("accion"), r.getString("motivo"), r.getString("anterior"),
                        r.getString("posterior"), r.getTimestamp("fecha").toInstant()), id.value());
    }
    public void resolverIncidencia(UUID prestamo, UsuarioId actor) {
        jdbc.update("UPDATE incidencias_devolucion SET resuelta=TRUE,resolucion='Sancion manual registrada',resuelta_por=?,fecha_resolucion=? WHERE prestamo_id=? AND resuelta=FALSE",
                actor.value(), Timestamp.from(clock.instant()), prestamo);
    }
}
