package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.penalties.application.command.RegistrarSancionManualCommand;
import com.biblioteca.penalties.application.usecase.ListarSancionesUseCase;
import com.biblioteca.penalties.domain.model.EstadoSancion;
import com.biblioteca.penalties.domain.model.MotivoSancion;
import com.biblioteca.penalties.domain.model.Sancion;
import com.biblioteca.penalties.domain.vo.MontoMulta;
import com.biblioteca.penalties.domain.vo.SancionId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/sanciones")
public class SancionController {

    private final ListarSancionesUseCase listar;
    private final com.biblioteca.infrastructure.security.AccesoHistorial acceso;
    private final com.biblioteca.penalties.application.usecase.GestionarSancionUseCase gestion;
    private final com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles;
    private final com.biblioteca.penalties.domain.repository.SancionRepository repositorio;
    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final java.time.Clock clock;

    public SancionController(ListarSancionesUseCase listar,
                                com.biblioteca.infrastructure.security.AccesoHistorial acceso,
                               com.biblioteca.penalties.application.usecase.GestionarSancionUseCase gestion,
                               com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles,
                               com.biblioteca.penalties.domain.repository.SancionRepository repositorio,
                               org.springframework.jdbc.core.JdbcTemplate jdbc, java.time.Clock clock) {
        this.listar = listar;
        this.acceso = acceso;
        this.gestion = gestion;
        this.detalles = detalles;
        this.repositorio=repositorio; this.jdbc=jdbc; this.clock=clock;
    }

    @GetMapping
    public List<SancionResponse> listar(@org.springframework.web.bind.annotation.RequestHeader(
                                        value = "Authorization", required = false) String token,
                                        @RequestParam(required = false) UUID usuarioId,
                                        @RequestParam(required = false) EstadoSancion estado) {
        var actor = acceso.actor(token);
        UsuarioId id = usuarioId == null ? null : new UsuarioId(usuarioId);
        if (!actor.puedeGestionarSanciones() && !actor.puedeAdministrarSistema()) {
            if (id != null && !id.equals(actor.id())) acceso.prohibido();
            id = actor.id();
        }
        return listar.ejecutar(id, estado).stream()
                .map(this::aResponse).toList();
    }

    @PostMapping("/{id}/cumplir")
    public SancionResponse cumplir(@PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestHeader(value = "Authorization", required = false) String token,
            @Valid @RequestBody AccionRequest request) {
        var actor = acceso.actor(token);
        if (!actor.puedeGestionarSanciones()) acceso.prohibido();
        return aResponse(gestion.accion(actor.id(), new SancionId(id), "CUMPLIR", request.motivo()));
    }

    @GetMapping("/{id}")
    public SancionResponse obtener(@PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestHeader(value="Authorization",required=false) String token) {
        var actor=acceso.actor(token);
        var s=repositorio.buscarPorId(new SancionId(id)).orElseThrow(() -> new com.biblioteca.shared.domain.NotFoundException("Sanción",id));
        if (!actor.puedeGestionarSanciones() && !actor.puedeAdministrarSistema() && !actor.id().equals(s.usuarioId())) acceso.prohibido();
        return aResponse(s);
    }

    public record Bandeja(List<SancionResponse> registros, long total, long activas, long historial, long incidencias, int pagina) { }
    @GetMapping("/bandeja")
    public Bandeja bandeja(@org.springframework.web.bind.annotation.RequestHeader(value="Authorization",required=false) String token,
            @RequestParam(defaultValue="0") int pagina, @RequestParam(defaultValue="ACTIVAS") String vista,
            @RequestParam(defaultValue="") String busqueda, @RequestParam(required=false) UUID usuarioId,
            @RequestParam(required=false) UUID prestamoId) {
        var actor=acceso.actor(token);
        if (pagina<0 || pagina>100000 || busqueda.length()>120 || !java.util.Set.of("ACTIVAS","HISTORIAL","TODAS").contains(vista))
            throw new com.biblioteca.shared.domain.DomainException("FILTRO_INVALIDO","Revisa los filtros de sanciones");
        boolean consultarTodas=actor.puedeGestionarSanciones() || actor.puedeAdministrarSistema();
        UUID propietario=consultarTodas ? usuarioId : actor.id().value();
        if (!consultarTodas && usuarioId!=null && !usuarioId.equals(propietario)) acceso.prohibido();
        String base=" FROM sanciones s JOIN usuarios u ON u.id=s.usuario_id LEFT JOIN prestamos p ON p.id=s.prestamo_id"
                +" LEFT JOIN ejemplares e ON e.id=p.ejemplar_id LEFT JOIN catalogo_items c ON c.id=e.catalogo_item_id WHERE 1=1";
        var args=new java.util.ArrayList<Object>();
        if (propietario!=null) { base+=" AND s.usuario_id=?"; args.add(propietario); }
        if (prestamoId!=null) { base+=" AND s.prestamo_id=?"; args.add(prestamoId); }
        String vigente="s.estado='ACTIVA' AND s.fecha_inicio<=? AND (s.fecha_fin>? OR (s.multa>0 AND s.multa_pagada=FALSE))";
        var hoy=LocalDate.ofInstant(clock.instant(),java.time.ZoneId.of("America/Lima"));
        var estadoArgs=new java.util.ArrayList<>(args); estadoArgs.add(hoy); estadoArgs.add(hoy);
        long activas=jdbc.queryForObject("SELECT COUNT(*)"+base+" AND ("+vigente+")",Long.class,estadoArgs.toArray());
        long todos=jdbc.queryForObject("SELECT COUNT(*)"+base,Long.class,args.toArray());
        if (!vista.equals("TODAS")) { base+=" AND "+(vista.equals("HISTORIAL") ? "NOT (" : "(")+vigente+")"; args.add(hoy); args.add(hoy); }
        if (!busqueda.isBlank()) {
            base+=" AND (LOWER(u.nombre_completo) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(c.titulo,'')) LIKE ? ESCAPE '\\' OR LOWER(COALESCE(e.barcode,'')) LIKE ? ESCAPE '\\')";
            String q="%"+busqueda.trim().toLowerCase(java.util.Locale.ROOT).replace("\\","\\\\").replace("%","\\%").replace("_","\\_")+"%";
            args.add(q); args.add(q); args.add(q);
        }
        long total=jdbc.queryForObject("SELECT COUNT(*)"+base,Long.class,args.toArray());
        var paginados=new java.util.ArrayList<>(args); paginados.add(pagina*20);
        var registros=jdbc.query("SELECT s.id"+base+" ORDER BY s.fecha_inicio DESC,s.id DESC LIMIT 20 OFFSET ?",
                (r,n) -> r.getObject("id",UUID.class),paginados.toArray()).stream()
                .map(id -> aResponse(repositorio.buscarPorId(new SancionId(id)).orElseThrow())).toList();
        long incidencias=actor.puedeGestionarSanciones() ? jdbc.queryForObject(
                "SELECT COUNT(*) FROM incidencias_devolucion i JOIN prestamos p ON p.id=i.prestamo_id WHERE i.resuelta=FALSE"
                +(propietario==null ? "" : " AND p.prestatario_id=?"),Long.class,
                propietario==null ? new Object[0] : new Object[]{propietario}) : 0;
        return new Bandeja(registros,total,activas,todos-activas,incidencias,pagina);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SancionResponse registrarManual(
            @org.springframework.web.bind.annotation.RequestHeader(value = "Authorization", required = false) String token,
            @Valid @RequestBody SancionManualRequest request) {
        var actor = acceso.actor(token);
        if (!actor.puedeGestionarSanciones()) acceso.prohibido();
        Sancion sancion = gestion.crear(new RegistrarSancionManualCommand(
                actor.id(),
                new UsuarioId(request.usuarioId()),
                request.prestamoId() == null ? null : new PrestamoId(request.prestamoId()),
                request.motivo(),
                request.diasSuspension(),
                MontoMulta.deSoles(request.multa()),
                request.observaciones()));
        return aResponse(sancion);
    }

    @org.springframework.web.bind.annotation.PatchMapping("/{id}")
    public SancionResponse modificar(@PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestHeader(value="Authorization", required=false) String token,
            @Valid @RequestBody ModificarRequest request) {
        return aResponse(gestion.modificar(acceso.actor(token).id(), new SancionId(id), request.motivo(),
                request.diasSuspension(), MontoMulta.deSoles(request.multa()), request.observaciones(), request.justificacion(),request.reactivar()));
    }
    @PostMapping("/{id}/revocar")
    public SancionResponse revocar(@PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestHeader(value="Authorization", required=false) String token,
            @Valid @RequestBody AccionRequest request) {
        return aResponse(gestion.accion(acceso.actor(token).id(), new SancionId(id), "REVOCAR", request.motivo()));
    }
    @PostMapping("/{id}/pago")
    public SancionResponse pagar(@PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestHeader(value="Authorization", required=false) String token,
            @Valid @RequestBody AccionRequest request) {
        return aResponse(gestion.accion(acceso.actor(token).id(), new SancionId(id), "PAGO", request.motivo()));
    }
    @GetMapping("/{id}/historial")
    public java.util.List<com.biblioteca.penalties.application.port.RegistroSancionesPort.Cambio> historial(
            @PathVariable UUID id,
            @org.springframework.web.bind.annotation.RequestHeader(value="Authorization", required=false) String token) {
        return gestion.historial(acceso.actor(token).id(), new SancionId(id));
    }
    public record AccionRequest(@jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=1000) String motivo) { }
    public record ModificarRequest(@NotNull MotivoSancion motivo, @Min(0) int diasSuspension,
            @NotNull @DecimalMin("0.00") @jakarta.validation.constraints.Digits(integer=10, fraction=2) BigDecimal multa,
            @jakarta.validation.constraints.Size(max=500) String observaciones,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=1000) String justificacion,
            boolean reactivar) { }

    private SancionResponse aResponse(Sancion sancion) {
        return new SancionResponse(sancion.id().value(), sancion.usuarioId().value(),
                sancion.prestamoId() == null ? null : sancion.prestamoId().value(),
                sancion.motivo(), sancion.diasSuspension(), sancion.multa().monto(),
                sancion.multa().moneda(), sancion.fechaInicio(), sancion.fechaFin(),
                sancion.estado(), sancion.observaciones(), sancion.multaPagada(), detalles.consultar(sancion.prestamoId()),
                sancion.estaVigente(LocalDate.ofInstant(clock.instant(),java.time.ZoneId.of("America/Lima"))));
    }

    public record SancionManualRequest(
            @NotNull UUID usuarioId,
            UUID prestamoId,
            @NotNull MotivoSancion motivo,
            @Min(0) int diasSuspension,
            @NotNull @DecimalMin("0.00") @jakarta.validation.constraints.Digits(integer=10, fraction=2) BigDecimal multa,
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=500) String observaciones) {
    }

    public record SancionResponse(
            UUID id,
            UUID usuarioId,
            UUID prestamoId,
            MotivoSancion motivo,
            int diasSuspension,
            BigDecimal multa,
            String moneda,
            LocalDate fechaInicio,
            LocalDate fechaFin,
            EstadoSancion estado,
            String observaciones, boolean multaPagada,
            com.biblioteca.circulation.application.usecase.ConsultarHistorialUseCase.Movimiento prestamo, boolean vigente) {
    }
}
