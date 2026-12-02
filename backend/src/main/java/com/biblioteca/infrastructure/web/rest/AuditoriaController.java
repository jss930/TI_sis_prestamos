package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.infrastructure.security.AccesoHistorial;
import com.biblioteca.shared.domain.DomainException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auditoria")
public class AuditoriaController {
    private final JdbcTemplate jdbc;
    private final AccesoHistorial acceso;
    public AuditoriaController(JdbcTemplate jdbc, AccesoHistorial acceso) { this.jdbc=jdbc; this.acceso=acceso; }
    public record Registro(UUID id, UUID correlacion, String tipo, UUID operadorId, String accion,
                           String ruta, Integer resultado, String detalle, Instant fecha) { }
    @GetMapping
    public List<Registro> listar(@RequestHeader(value="Authorization", required=false) String token,
            @RequestParam(defaultValue="0") int pagina, @RequestParam(defaultValue="") String referencia,
            @RequestParam(defaultValue="") String tipo) {
        acceso.exigirAdministrador(acceso.actor(token));
        if (pagina < 0 || pagina > 100000 || referencia.length() > 120 || !java.util.Set.of("","OPERACION","EVENTO").contains(tipo))
            throw new DomainException("FILTRO_INVALIDO", "Pagina o referencia invalida");
        String filtro="%"+referencia.toLowerCase(java.util.Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
        return jdbc.query("""
                SELECT a.* FROM auditoria a LEFT JOIN usuarios u ON u.id=a.operador_id
                WHERE (LOWER(a.ruta) LIKE ? ESCAPE '\\' OR LOWER(a.detalle) LIKE ? ESCAPE '\\'
                OR CAST(a.operador_id AS VARCHAR(36)) LIKE ? ESCAPE '\\' OR CAST(a.correlacion AS VARCHAR(36)) LIKE ? ESCAPE '\\'
                OR LOWER(COALESCE(u.nombre_completo,'')) LIKE ? ESCAPE '\\')
                AND (?='' OR a.tipo=?) ORDER BY a.fecha DESC,a.id DESC LIMIT 20 OFFSET ?
                """, (r,n) -> new Registro(r.getObject("id",UUID.class),r.getObject("correlacion",UUID.class),
                r.getString("tipo"),r.getObject("operador_id",UUID.class),r.getString("accion"),r.getString("ruta"),
                (Integer) r.getObject("resultado"),r.getString("detalle"),r.getTimestamp("fecha").toInstant()),
                filtro,filtro,filtro,filtro,filtro,tipo,tipo,pagina*20);
    }
}
