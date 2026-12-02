package com.biblioteca.infrastructure.events;

import com.biblioteca.shared.domain.DomainEvent;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.UUID;

@Service
public class AuditoriaService {
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final Clock clock;
    public AuditoriaService(JdbcTemplate jdbc, ObjectMapper json, Clock clock) {
        this.jdbc=jdbc; this.json=json; this.clock=clock;
    }

    public void registrar(UUID correlacion, String tipo, UUID actor, String accion, String ruta, Integer resultado, String detalle) {
        jdbc.update("INSERT INTO auditoria(id,correlacion,tipo,operador_id,accion,ruta,resultado,detalle,fecha) VALUES(?,?,?,?,?,?,?,?,?)",
                UUID.randomUUID(), correlacion, tipo, actor, accion, ruta, resultado, detalle, Timestamp.from(clock.instant()));
    }

    /** Sincrono: los eventos se confirman o revierten junto con la operacion de negocio. */
    @EventListener
    public void evento(DomainEvent evento) throws JsonProcessingException {
        var attrs = RequestContextHolder.getRequestAttributes();
        var request = attrs instanceof ServletRequestAttributes a ? a.getRequest() : null;
        registrar(request == null ? null : (UUID) request.getAttribute("auditoria.correlacion"), "EVENTO",
                request == null ? null : (UUID) request.getAttribute("auditoria.actor"),
                evento.eventName(), request == null ? "PROCESO_INTERNO" : request.getRequestURI(), null,
                json.writeValueAsString(evento));
    }
}
