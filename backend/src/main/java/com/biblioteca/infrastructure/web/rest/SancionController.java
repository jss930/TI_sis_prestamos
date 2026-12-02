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

    public SancionController(ListarSancionesUseCase listar,
                                com.biblioteca.infrastructure.security.AccesoHistorial acceso,
                               com.biblioteca.penalties.application.usecase.GestionarSancionUseCase gestion,
                               com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles) {
        this.listar = listar;
        this.acceso = acceso;
        this.gestion = gestion;
        this.detalles = detalles;
    }

    @GetMapping
    public List<SancionResponse> listar(@org.springframework.web.bind.annotation.RequestHeader(
                                        value = "Authorization", required = false) String token,
                                        @RequestParam(required = false) UUID usuarioId,
                                        @RequestParam(required = false) EstadoSancion estado) {
        var actor = acceso.actor(token);
        UsuarioId id = usuarioId == null ? null : new UsuarioId(usuarioId);
        if (!actor.puedeGestionarSanciones()) {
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
                request.diasSuspension(), MontoMulta.deSoles(request.multa()), request.observaciones(), request.justificacion()));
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
            @jakarta.validation.constraints.NotBlank @jakarta.validation.constraints.Size(max=1000) String justificacion) { }

    private SancionResponse aResponse(Sancion sancion) {
        return new SancionResponse(sancion.id().value(), sancion.usuarioId().value(),
                sancion.prestamoId() == null ? null : sancion.prestamoId().value(),
                sancion.motivo(), sancion.diasSuspension(), sancion.multa().monto(),
                sancion.multa().moneda(), sancion.fechaInicio(), sancion.fechaFin(),
                sancion.estado(), sancion.observaciones(), sancion.multaPagada(), detalles.consultar(sancion.prestamoId()));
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
            com.biblioteca.circulation.application.usecase.ConsultarHistorialUseCase.Movimiento prestamo) {
    }
}
