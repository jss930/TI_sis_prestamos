package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.circulation.application.usecase.InspeccionarDevolucionUseCase;
import com.biblioteca.circulation.domain.model.InspeccionDevolucion;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class InspeccionDevolucionController {
    private final InspeccionarDevolucionUseCase inspeccionar;
    private final UsuarioAutenticado autenticado;
    private final com.biblioteca.penalties.application.usecase.GestionarSancionUseCase sanciones;
    private final com.biblioteca.circulation.domain.repository.PrestamoRepository prestamos;
    public InspeccionDevolucionController(InspeccionarDevolucionUseCase inspeccionar, UsuarioAutenticado autenticado,
            com.biblioteca.penalties.application.usecase.GestionarSancionUseCase sanciones,
            com.biblioteca.circulation.domain.repository.PrestamoRepository prestamos) {
        this.inspeccionar = inspeccionar;
        this.autenticado = autenticado;
        this.sanciones=sanciones; this.prestamos=prestamos;
    }
    @GetMapping("/inspecciones-devolucion")
    public List<InspeccionResponse> listar(@RequestHeader(value = "Authorization", required = false) String token) {
        return inspeccionar.listar(autenticado.exigir(token)).stream().map(this::respuesta).toList();
    }
    @PostMapping("/prestamos/{id}/inspeccion-devolucion")
    @org.springframework.transaction.annotation.Transactional
    public InspeccionResponse registrar(@PathVariable UUID id,
            @RequestHeader(value = "Authorization", required = false) String token,
            @Valid @RequestBody InspeccionRequest request) {
        var actor = autenticado.exigir(token);
        if (request.sancion() != null) sanciones.exigirAcceso(actor);
        var inspeccion = inspeccionar.registrar(actor, new PrestamoId(id),
                request.estadoFisico(), request.accesoriosFaltantes(), request.observaciones());
        if (request.sancion() != null) {
            var s = request.sancion();
            var prestamo = prestamos.buscarPorId(new PrestamoId(id)).orElseThrow();
            sanciones.crear(new com.biblioteca.penalties.application.command.RegistrarSancionManualCommand(
                    actor, prestamo.prestatarioId(), prestamo.id(), s.motivo(), s.diasSuspension(),
                    com.biblioteca.penalties.domain.vo.MontoMulta.deSoles(s.multa()), s.observaciones()));
        }
        return respuesta(inspeccion);
    }
    private InspeccionResponse respuesta(InspeccionDevolucion i) {
        return new InspeccionResponse(i.prestamoId(), i.recibidoPorId(), i.estadoFisico(),
                i.accesoriosFaltantes(), i.observaciones(), i.fecha(), i.estadoResultante());
    }
    public record InspeccionRequest(@NotNull EstadoFisico estadoFisico,
            @NotNull Boolean accesoriosFaltantes, @Size(max = 1000) String observaciones,
            @Valid SancionDevolucion sancion) { }
    public record SancionDevolucion(@NotNull com.biblioteca.penalties.domain.model.MotivoSancion motivo,
            @jakarta.validation.constraints.Min(0) int diasSuspension,
            @NotNull @jakarta.validation.constraints.DecimalMin("0.00")
            @jakarta.validation.constraints.Digits(integer=10, fraction=2) java.math.BigDecimal multa,
            @jakarta.validation.constraints.NotBlank @Size(max=500) String observaciones) { }
    public record InspeccionResponse(UUID prestamoId, UUID recibidoPorId, EstadoFisico estadoFisico,
            boolean accesoriosFaltantes, String observaciones, Instant fecha, EstadoFisico estadoResultante) { }
}
