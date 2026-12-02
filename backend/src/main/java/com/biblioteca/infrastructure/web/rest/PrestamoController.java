package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.circulation.application.command.RegistrarDevolucionCommand;
import com.biblioteca.circulation.application.command.RegistrarPrestamoCommand;
import com.biblioteca.circulation.application.usecase.ListarPrestamosUseCase;
import com.biblioteca.circulation.application.usecase.ObtenerPrestamoUseCase;
import com.biblioteca.circulation.application.usecase.RegistrarDevolucionUseCase;
import com.biblioteca.circulation.application.usecase.RegistrarPrestamoUseCase;
import com.biblioteca.circulation.domain.model.EstadoPrestamo;
import com.biblioteca.circulation.domain.model.LugarUso;
import com.biblioteca.circulation.domain.model.Prestamo;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.infrastructure.security.UsuarioAutenticado;
import org.springframework.web.bind.annotation.RequestHeader;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.inventory.domain.vo.EjemplarId;
import jakarta.validation.Valid;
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

import java.time.LocalDate;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/prestamos")
public class PrestamoController {
    private final com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles;

    private final RegistrarPrestamoUseCase registrar;
    private final RegistrarDevolucionUseCase devolver;
    private final ListarPrestamosUseCase listar;
    private final ObtenerPrestamoUseCase obtener;
    private final UsuarioAutenticado autenticado;
    private final com.biblioteca.identity.domain.repository.UsuarioRepository usuarios;
    private final com.biblioteca.infrastructure.security.AccesoHistorial acceso;
    private final java.time.Clock clock;
    private final com.biblioteca.circulation.application.usecase.InspeccionarDevolucionUseCase inspeccionar;

    public PrestamoController(RegistrarPrestamoUseCase registrar,
                              RegistrarDevolucionUseCase devolver,
                              ListarPrestamosUseCase listar,
                              ObtenerPrestamoUseCase obtener, UsuarioAutenticado autenticado,
                              com.biblioteca.identity.domain.repository.UsuarioRepository usuarios,
                              com.biblioteca.infrastructure.security.AccesoHistorial acceso,
                              java.time.Clock clock,
                              com.biblioteca.circulation.application.usecase.InspeccionarDevolucionUseCase inspeccionar,
                              com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase detalles) {
        this.registrar = registrar;
        this.devolver = devolver;
        this.listar = listar;
        this.obtener = obtener;
        this.autenticado = autenticado;
        this.usuarios = usuarios;
        this.acceso = acceso;
        this.clock = clock;
        this.inspeccionar = inspeccionar;
        this.detalles = detalles;
    }

    @GetMapping
    public List<PrestamoResponse> listar(@RequestHeader(value = "Authorization", required = false) String token,
                                          @RequestParam(required = false) UUID prestatarioId,
                                          @RequestParam(required = false) EstadoPrestamo estado) {
        var actor = acceso.actor(token);
        UsuarioId usuarioId = prestatarioId == null ? null : new UsuarioId(prestatarioId);
        if (!acceso.puedeVerPrestamos(actor)) {
            if (usuarioId != null) acceso.exigirPropietarioOPersonal(actor, usuarioId);
            usuarioId = actor.id();
        }
        return listar.ejecutar(usuarioId, estado).stream()
                .map(this::aResponse).toList();
    }

    @GetMapping("/{id}")
    public PrestamoResponse obtener(@PathVariable UUID id,
            @RequestHeader(value = "Authorization", required = false) String token) {
        var actor = acceso.actor(token);
        var prestamo = obtener.ejecutar(new PrestamoId(id));
        acceso.exigirPropietarioOPersonal(actor, prestamo.prestatarioId());
        return aResponse(prestamo);
    }

    @GetMapping("/{id}/detalle")
    public com.biblioteca.circulation.application.usecase.ConsultarHistorialUseCase.Movimiento detalle(
            @PathVariable UUID id, @RequestHeader(value="Authorization",required=false) String token) {
        var actor=acceso.actor(token);
        var prestamo=obtener.ejecutar(new PrestamoId(id));
        acceso.exigirPropietarioOPersonal(actor,prestamo.prestatarioId());
        return detalles.consultar(prestamo.id());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PrestamoResponse registrar(@RequestHeader(value = "Authorization", required = false) String token, @Valid @RequestBody RegistrarPrestamoRequest request) {
        Prestamo prestamo = registrar.ejecutar(new RegistrarPrestamoCommand(
                autenticado.exigir(token), new UsuarioId(request.prestatarioId()),
                new EjemplarId(request.ejemplarId()), request.lugarUso(),
                request.fechaHoraEntrega(), request.fechaHoraVencimiento()));
        return aResponse(prestamo);
    }

    @PostMapping("/{id}/devolucion")
    public PrestamoResponse devolver(@PathVariable UUID id,
                                     @RequestHeader(value = "Authorization", required = false) String token,
                                     @Valid @RequestBody DevolucionRequest request) {
        var actor = usuarios.buscarPorId(autenticado.exigir(token)).orElseThrow();
        if (!actor.puedeRegistrarDevolucion()) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN, "No tienes permiso para registrar devoluciones");
        inspeccionar.registrar(actor.id(), new PrestamoId(id), request.estadoFisico(), false,
                "Devolucion registrada por la ruta compatible; sin observaciones adicionales");
        return aResponse(obtener.ejecutar(new PrestamoId(id)));
    }


    private PrestamoResponse aResponse(Prestamo prestamo) {
        Instant ahora = clock.instant();
        return new PrestamoResponse(prestamo.id().value(), prestamo.operadorId().value(),
                prestamo.prestatarioId().value(), prestamo.ejemplarId().value(),
                prestamo.periodo().inicio(), prestamo.periodo().vencimiento(),
                prestamo.fechaDevolucion(), prestamo.lugarUso(), prestamo.estado(),
                prestamo.renovaciones(), prestamo.estaVencido(ahora), prestamo.diasRetraso(ahora),
                prestamo.fechaHoraEntrega(), prestamo.fechaHoraVencimiento(), prestamo.fechaHoraDevolucion());
    }

    public record RegistrarPrestamoRequest(
            @NotNull UUID operadorId,
            @NotNull UUID prestatarioId,
            @NotNull UUID ejemplarId,
            @NotNull LugarUso lugarUso,
            Instant fechaHoraEntrega,
            Instant fechaHoraVencimiento) {
    }

    public record DevolucionRequest(@NotNull EstadoFisico estadoFisico) {
    }


    public record PrestamoResponse(
            UUID id,
            UUID operadorId,
            UUID prestatarioId,
            UUID ejemplarId,
            LocalDate fechaInicio,
            LocalDate fechaVencimiento,
            LocalDate fechaDevolucion,
            LugarUso lugarUso,
            EstadoPrestamo estado,
            int renovaciones,
            boolean vencido,
            int diasRetraso,
            Instant fechaHoraEntrega,
            Instant fechaHoraVencimiento,
            Instant fechaHoraDevolucion) {
    }
}
