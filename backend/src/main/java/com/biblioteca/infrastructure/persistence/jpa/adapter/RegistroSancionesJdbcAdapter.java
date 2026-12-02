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
    private final com.fasterxml.jackson.databind.ObjectMapper json;
    public RegistroSancionesJdbcAdapter(JdbcTemplate jdbc, Clock clock, jakarta.persistence.EntityManager em,
            com.fasterxml.jackson.databind.ObjectMapper json) {
        this.jdbc = jdbc; this.clock = clock; this.em = em;
        this.json=json;
    }

    public void registrar(SancionId id, UsuarioId actor, String accion, String motivo, Estado anterior, Estado posterior) {
        em.flush();
        var attrs=org.springframework.web.context.request.RequestContextHolder.getRequestAttributes();
        var correlacion=attrs instanceof org.springframework.web.context.request.ServletRequestAttributes a
                ? (UUID) a.getRequest().getAttribute("auditoria.correlacion") : null;
        jdbc.update("INSERT INTO sancion_cambios(id,sancion_id,operador_id,accion,motivo,anterior,posterior,fecha,correlacion) VALUES (?,?,?,?,?,?,?,?,?)",
                UUID.randomUUID(), id.value(), actor.value(), accion, motivo, serializar(anterior), serializar(posterior), Timestamp.from(clock.instant()),correlacion);
    }
    private String serializar(Estado estado) {
        if (estado == null) return "";
        try { return json.writeValueAsString(estado); }
        catch (com.fasterxml.jackson.core.JsonProcessingException e) { throw new IllegalStateException("No se pudo registrar el historial de sanción",e); }
    }
    public List<Cambio> historial(SancionId id) {
        return jdbc.query("SELECT c.*,u.nombre_completo FROM sancion_cambios c JOIN usuarios u ON u.id=c.operador_id WHERE sancion_id=? ORDER BY fecha DESC,secuencia DESC",
                (r, n) -> new Cambio(r.getObject("id", UUID.class), r.getObject("operador_id", UUID.class),
                        r.getString("accion"), r.getString("motivo"), r.getString("anterior"),
                        r.getString("posterior"), r.getTimestamp("fecha").toInstant(), r.getString("nombre_completo"),
                        r.getObject("correlacion",UUID.class)), id.value());
    }
    public void resolverIncidencia(UUID prestamo, UsuarioId actor) {
        jdbc.update("UPDATE incidencias_devolucion SET resuelta=TRUE,resolucion='Sancion manual registrada',resuelta_por=?,fecha_resolucion=? WHERE prestamo_id=? AND resuelta=FALSE",
                actor.value(), Timestamp.from(clock.instant()), prestamo);
    }
}
