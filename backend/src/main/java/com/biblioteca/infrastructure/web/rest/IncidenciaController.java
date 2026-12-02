package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.infrastructure.security.AccesoHistorial;
import com.biblioteca.penalties.application.usecase.GestionarSancionUseCase;
import com.biblioteca.penalties.domain.policy.SugerenciaRetraso;
import jakarta.validation.Valid;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;
import java.time.Clock;
import java.sql.Timestamp;

@RestController
@RequestMapping("/api/v1/sanciones/incidencias")
public class IncidenciaController {
    private final JdbcTemplate jdbc;
    private final AccesoHistorial acceso;
    private final GestionarSancionUseCase gestion;
    private final Clock clock;
    public IncidenciaController(JdbcTemplate jdbc, AccesoHistorial acceso, GestionarSancionUseCase gestion, Clock clock,
            com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles) {
        this.jdbc=jdbc; this.acceso=acceso; this.gestion=gestion; this.clock=clock;
        this.detalles=detalles;
    }
    private final com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles;
    public record Incidencia(UUID prestamoId, UUID usuarioId, String persona, String detalle, int diasSugeridos,
            com.biblioteca.circulation.application.usecase.ConsultarHistorialUseCase.Movimiento prestamo) { }
    @GetMapping
    public List<Incidencia> listar(@RequestHeader(value="Authorization", required=false) String token) {
        gestion.exigirAcceso(acceso.actor(token).id());
        return jdbc.query("""
                SELECT i.*,p.prestatario_id,p.fecha_hora_vencimiento,p.fecha_hora_devolucion,u.nombre_completo
                FROM incidencias_devolucion i JOIN prestamos p ON p.id=i.prestamo_id
                JOIN usuarios u ON u.id=p.prestatario_id WHERE i.resuelta=FALSE ORDER BY i.fecha DESC
                """, (r,n) -> new Incidencia(r.getObject("prestamo_id",UUID.class), r.getObject("prestatario_id",UUID.class),
                r.getString("nombre_completo"), r.getString("detalle"), SugerenciaRetraso.dias(
                r.getTimestamp("fecha_hora_vencimiento").toInstant(), r.getTimestamp("fecha_hora_devolucion").toInstant()),
                detalles.consultar(new com.biblioteca.circulation.domain.vo.PrestamoId(r.getObject("prestamo_id",UUID.class)))));
    }
    @PostMapping("/{id}/descartar")
    public void descartar(@PathVariable UUID id, @RequestHeader(value="Authorization", required=false) String token,
                          @Valid @RequestBody SancionController.AccionRequest request) {
        var actor=acceso.actor(token);
        gestion.exigirAcceso(actor.id());
        if (jdbc.update("""
                UPDATE incidencias_devolucion SET resuelta=TRUE,resolucion=?,resuelta_por=?,fecha_resolucion=?
                WHERE prestamo_id=? AND resuelta=FALSE
                """, request.motivo(), actor.id().value(), Timestamp.from(clock.instant()), id)==0)
            throw new com.biblioteca.shared.domain.NotFoundException("Incidencia", id);
    }
}
