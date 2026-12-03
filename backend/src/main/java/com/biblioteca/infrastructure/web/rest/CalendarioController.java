package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.infrastructure.security.AccesoHistorial;
import com.biblioteca.shared.domain.CalendarioPeru;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/calendario")
public class CalendarioController {
    private final JdbcTemplate jdbc;
    private final AccesoHistorial acceso;
    public CalendarioController(JdbcTemplate jdbc, AccesoHistorial acceso) { this.jdbc=jdbc; this.acceso=acceso; }
    public record Cierre(LocalDate fecha, String motivo) { }
    public record Calendario(List<LocalDate> feriados, List<Cierre> cierres) { }
    public record CierreRequest(@NotBlank @Size(max=250) String motivo) { }
    @GetMapping
    public Calendario consultar(@RequestParam int anio) {
        if (anio < 2020 || anio > 2100) throw new com.biblioteca.shared.domain.DomainException("ANIO_INVALIDO", "Anio fuera de rango");
        var inicio=LocalDate.of(anio,1,1);
        var feriados=inicio.datesUntil(inicio.plusYears(1))
                .filter(f -> f.getDayOfWeek().getValue() < 6 && !CalendarioPeru.esHabil(f)).toList();
        return new Calendario(feriados, jdbc.query("SELECT fecha,motivo FROM cierres_atencion WHERE fecha>=? AND fecha<? ORDER BY fecha",
                (r,n) -> new Cierre(r.getDate(1).toLocalDate(), r.getString(2)), inicio, inicio.plusYears(1)));
    }
    @PostMapping("/cierres/{fecha}")
    @Transactional
    public void guardar(@PathVariable LocalDate fecha,
            @RequestHeader(value="Authorization", required=false) String token, @Valid @RequestBody CierreRequest request) {
        var actor=acceso.actor(token);
        if (!actor.puedeAdministrarSistema()) acceso.prohibido();
        if (fecha.getYear() < 2020 || fecha.getYear() > 2100)
            throw new com.biblioteca.shared.domain.DomainException("ANIO_INVALIDO", "Anio fuera de rango");
        // Evita alterar compromisos existentes sin resolverlos previamente.
        var zona=java.time.ZoneId.of("America/Lima");
        var inicio=fecha.atStartOfDay(zona).toInstant(); var fin=fecha.plusDays(1).atStartOfDay(zona).toInstant();
        Long compromisos=jdbc.queryForObject("""
                SELECT (SELECT COUNT(*) FROM reservas WHERE estado IN ('SOLICITADA','APROBADA')
                  AND ((inicio_reserva>=? AND inicio_reserva<?) OR (fin_reserva>=? AND fin_reserva<?)))
                  + (SELECT COUNT(*) FROM prestamos WHERE estado='ACTIVO'
                  AND fecha_hora_vencimiento>=? AND fecha_hora_vencimiento<?)
                """, Long.class, java.sql.Timestamp.from(inicio), java.sql.Timestamp.from(fin),
                java.sql.Timestamp.from(inicio), java.sql.Timestamp.from(fin), java.sql.Timestamp.from(inicio), java.sql.Timestamp.from(fin));
        if (compromisos > 0) throw new com.biblioteca.shared.domain.BusinessRuleException("CIERRE_CON_COMPROMISOS",
                "Hay reservas o devoluciones previstas; resuelvelas antes de cerrar esta fecha");
        jdbc.update("DELETE FROM cierres_atencion WHERE fecha=?", fecha);
        jdbc.update("INSERT INTO cierres_atencion(fecha,motivo,operador_id) VALUES(?,?,?)", fecha, request.motivo().trim(), actor.id().value());
    }
    @DeleteMapping("/cierres/{fecha}")
    public void eliminar(@PathVariable LocalDate fecha, @RequestHeader(value="Authorization", required=false) String token) {
        if (!acceso.actor(token).puedeAdministrarSistema()) acceso.prohibido();
        jdbc.update("DELETE FROM cierres_atencion WHERE fecha=?", fecha);
    }
}
