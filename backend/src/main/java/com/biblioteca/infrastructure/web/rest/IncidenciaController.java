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
        return bandeja(token,0,"",null).registros();
    }
    public record Bandeja(List<Incidencia> registros,long total,int pagina) { }
    @GetMapping("/{id}")
    public Incidencia obtener(@PathVariable UUID id,@RequestHeader(value="Authorization",required=false) String token) {
        gestion.exigirAcceso(acceso.actor(token).id());
        var p=detalles.consultar(new com.biblioteca.circulation.domain.vo.PrestamoId(id));
        var filas=jdbc.query("SELECT detalle FROM incidencias_devolucion WHERE prestamo_id=? AND resuelta=FALSE",
                (r,n) -> r.getString("detalle"),id);
        if (filas.isEmpty()) throw new com.biblioteca.shared.domain.NotFoundException("Incidencia pendiente",id);
        return new Incidencia(id,p.prestatarioId(),p.prestatario(),filas.get(0),
                SugerenciaRetraso.dias(p.vencimiento(),p.devolucion()),p);
    }
    @GetMapping("/bandeja")
    public Bandeja bandeja(@RequestHeader(value="Authorization", required=false) String token,
            @RequestParam(defaultValue="0") int pagina,@RequestParam(defaultValue="") String busqueda,
            @RequestParam(required=false) UUID usuarioId) {
        gestion.exigirAcceso(acceso.actor(token).id());
        if (pagina<0 || pagina>100000 || busqueda.length()>120)
            throw new com.biblioteca.shared.domain.DomainException("FILTRO_INVALIDO","Revisa los filtros de incidencias");
        String base="""
                FROM incidencias_devolucion i JOIN prestamos p ON p.id=i.prestamo_id
                JOIN usuarios u ON u.id=p.prestatario_id JOIN ejemplares e ON e.id=p.ejemplar_id
                JOIN catalogo_items c ON c.id=e.catalogo_item_id WHERE i.resuelta=FALSE
                """;
        var args=new java.util.ArrayList<Object>();
        if (usuarioId!=null) { base+=" AND p.prestatario_id=?"; args.add(usuarioId); }
        if (!busqueda.isBlank()) {
            base+=" AND (LOWER(u.nombre_completo) LIKE ? ESCAPE '\\' OR LOWER(c.titulo) LIKE ? ESCAPE '\\' OR LOWER(e.barcode) LIKE ? ESCAPE '\\')";
            String q="%"+busqueda.trim().toLowerCase(java.util.Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
            args.add(q);args.add(q);args.add(q);
        }
        long total=jdbc.queryForObject("SELECT COUNT(*) "+base,Long.class,args.toArray());
        args.add(pagina*20);
        var registros=jdbc.query("SELECT i.*,p.prestatario_id,p.fecha_hora_vencimiento,p.fecha_hora_devolucion,u.nombre_completo "+base
                +" ORDER BY i.fecha DESC,i.prestamo_id LIMIT 20 OFFSET ?",
                (r,n) -> new Incidencia(r.getObject("prestamo_id",UUID.class), r.getObject("prestatario_id",UUID.class),
                r.getString("nombre_completo"), r.getString("detalle"), SugerenciaRetraso.dias(
                r.getTimestamp("fecha_hora_vencimiento").toInstant(), r.getTimestamp("fecha_hora_devolucion").toInstant()),
                detalles.consultar(new com.biblioteca.circulation.domain.vo.PrestamoId(r.getObject("prestamo_id",UUID.class)))),args.toArray());
        return new Bandeja(registros,total,pagina);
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
