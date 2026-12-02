package com.biblioteca.penalties.application.usecase;

import com.biblioteca.circulation.domain.repository.PrestamoRepository;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.penalties.application.command.RegistrarSancionManualCommand;
import com.biblioteca.penalties.application.port.RegistroSancionesPort;
import com.biblioteca.penalties.domain.model.*;
import com.biblioteca.penalties.domain.repository.SancionRepository;
import com.biblioteca.penalties.domain.vo.*;
import com.biblioteca.shared.application.port.AvisosPort;
import com.biblioteca.shared.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

@Service
@Transactional
public class GestionarSancionUseCase {
    private final UsuarioRepository usuarios;
    private final PrestamoRepository prestamos;
    private final SancionRepository sanciones;
    private final RegistrarSancionManualUseCase registrar;
    private final RegistroSancionesPort registro;
    private final AvisosPort avisos;
    private final Clock clock;
    private final com.biblioteca.circulation.domain.repository.InspeccionDevolucionRepository inspecciones;

    public GestionarSancionUseCase(UsuarioRepository usuarios, PrestamoRepository prestamos, SancionRepository sanciones,
            RegistrarSancionManualUseCase registrar, RegistroSancionesPort registro, AvisosPort avisos, Clock clock,
            com.biblioteca.circulation.domain.repository.InspeccionDevolucionRepository inspecciones) {
        this.usuarios=usuarios; this.prestamos=prestamos; this.sanciones=sanciones;
        this.registrar=registrar; this.registro=registro; this.avisos=avisos; this.clock=clock;
        this.inspecciones=inspecciones;
    }
    public void exigirAcceso(UsuarioId actor) {
        var usuario = usuarios.buscarPorId(actor).orElseThrow(() -> new NotFoundException("Usuario", actor.value()));
        if (!usuario.puedeGestionarSanciones())
            throw new BusinessRuleException("ACCESO_DENEGADO", "Se requiere una cuenta validada con permiso para gestionar sanciones");
    }
    public Sancion crear(RegistrarSancionManualCommand command) {
        exigirAcceso(command.operadorId());
        justificar(command.observaciones());
        if (command.prestamoId() == null)
            throw new DomainException("PRESTAMO_REQUERIDO", "Aplica la sancion desde una devolucion inspeccionada");
        // Mismo orden que la devolucion: prestamo antes de prestatario.
        if (command.prestamoId() != null) {
            var prestamo = prestamos.buscarPorIdParaActualizar(command.prestamoId())
                    .orElseThrow(() -> new NotFoundException("Prestamo", command.prestamoId().value()));
            if (!prestamo.prestatarioId().equals(command.usuarioId()))
                throw new DomainException("PRESTAMO_AJENO", "El prestamo no pertenece a la persona");
            if (prestamo.estado() == com.biblioteca.circulation.domain.model.EstadoPrestamo.ACTIVO
                    || inspecciones.buscarPorPrestamo(prestamo.id()).isEmpty())
                throw new BusinessRuleException("INSPECCION_REQUERIDA", "Primero registra la devolucion y su inspeccion");
            if (command.motivo() == MotivoSancion.RETRASO
                    && !prestamo.fechaHoraDevolucion().isAfter(prestamo.fechaHoraVencimiento().plusSeconds(3600)))
                throw new BusinessRuleException("RETRASO_INSUFICIENTE", "El retraso no supera la hora de tolerancia");
            if (sanciones.existePorPrestamo(command.prestamoId()))
                throw new BusinessRuleException("SANCION_DUPLICADA", "El prestamo ya tiene una sancion; modifica la existente");
        }
        usuarios.buscarPorIdParaActualizar(command.usuarioId())
                .orElseThrow(() -> new NotFoundException("Usuario", command.usuarioId().value()));
        var sancion = registrar.ejecutar(command);
        // Normaliza la fecha final incluso para multas sin suspension.
        sancion.modificar(command.motivo(), command.diasSuspension(), command.multa(), command.observaciones());
        sanciones.guardar(sancion);
        registrarCambio(sancion, command.operadorId(), "REGISTRAR", command.observaciones(), null);
        if (command.prestamoId() != null) registro.resolverIncidencia(command.prestamoId().value(), command.operadorId());
        return sancion;
    }
    public Sancion modificar(UsuarioId actor, SancionId id, MotivoSancion motivo, int dias, MontoMulta multa,
                             String observaciones, String justificacion) {
        return modificar(actor, id, motivo, dias, multa, observaciones, justificacion, false);
    }

    public Sancion modificar(UsuarioId actor, SancionId id, MotivoSancion motivo, int dias, MontoMulta multa,
                             String observaciones, String justificacion, boolean reactivar) {
        var s = bloquear(actor, id);
        justificar(justificacion);
        justificar(observaciones);
        var anterior = resumen(s);
        if (reactivar) {
            if (s.prestamoId() == null || inspecciones.buscarPorPrestamo(s.prestamoId()).isEmpty())
                throw new BusinessRuleException("INSPECCION_REQUERIDA", "No se puede reactivar sin un préstamo y una inspección de origen");
            s.reactivar(LocalDate.now(clock));
        }
        s.modificar(motivo, dias, multa, observaciones);
        return guardar(s, actor, reactivar ? "REACTIVAR" : "MODIFICAR", justificacion, anterior);
    }
    public Sancion accion(UsuarioId actor, SancionId id, String accion, String motivo) {
        var s = bloquear(actor, id);
        justificar(motivo);
        var anterior = resumen(s);
        switch (accion) {
            case "REVOCAR" -> s.anular(motivo);
            case "PAGO" -> s.confirmarPago();
            case "CUMPLIR" -> { s.exigirCumplimiento(LocalDate.now(clock)); s.cumplir(); }
            default -> throw new DomainException("ACCION_INVALIDA", "Accion de sancion no valida");
        }
        return guardar(s, actor, accion, motivo, anterior);
    }
    @Transactional(readOnly = true)
    public List<RegistroSancionesPort.Cambio> historial(UsuarioId actor, SancionId id) {
        var usuario=usuarios.buscarPorId(actor).orElseThrow(() -> new NotFoundException("Usuario", actor.value()));
        var sancion=sanciones.buscarPorId(id).orElseThrow(() -> new NotFoundException("Sanción",id.value()));
        if (!usuario.puedeGestionarSanciones() && !usuario.puedeAdministrarSistema() && !sancion.usuarioId().equals(actor))
            throw new BusinessRuleException("ACCESO_DENEGADO", "Solo puedes consultar tus propias sanciones");
        return registro.historial(id);
    }
    private Sancion bloquear(UsuarioId actor, SancionId id) {
        exigirAcceso(actor);
        return sanciones.buscarPorIdParaActualizar(id).orElseThrow(() -> new NotFoundException("Sancion", id.value()));
    }
    private Sancion guardar(Sancion s, UsuarioId actor, String accion, String motivo, RegistroSancionesPort.Estado anterior) {
        sanciones.guardar(s);
        registrarCambio(s, actor, accion, motivo, anterior);
        return s;
    }
    private void registrarCambio(Sancion s, UsuarioId actor, String accion, String motivo, RegistroSancionesPort.Estado anterior) {
        registro.registrar(s.id(), actor, accion, motivo, anterior, resumen(s));
        String descripcion = switch (accion) {
            case "REGISTRAR" -> "registrada";
            case "MODIFICAR" -> "modificada";
            case "REACTIVAR" -> "reactivada";
            case "REVOCAR" -> "revocada";
            case "PAGO" -> "pago confirmado";
            case "CUMPLIR" -> "cumplida";
            default -> accion;
        };
        avisos.personal(s.usuarioId(), "sancion:" + s.id().value() + ":" + java.util.UUID.randomUUID(), "SANCION",
                s.estado() == EstadoSancion.ANULADA ? "Sanción revocada o corregida sin efecto. No tienes días ni multa pendientes por este registro."
                : s.estado() == EstadoSancion.CUMPLIDA ? "Se corrigió un registro histórico. La sanción sigue cumplida; no se reactivó."
                : s.diasSuspension()==0 && s.multa().monto().signum()==0 ? "Se registró una advertencia informativa. No genera suspensión ni deuda. Consulta la observación de biblioteca."
                : "Tu sanción fue " + descripcion + ". " + s.diasSuspension() + " día(s) de suspensión"
                  + (s.multa().monto().signum()>0 ? " y una multa de S/ " + s.multa().monto() : ", sin multa") + ". Consulta el detalle.",
                "/mi-actividad?tab=sanciones&sancion="+s.id().value());
    }
    private static void justificar(String motivo) {
        if (motivo == null || motivo.isBlank() || motivo.length() > 1000)
            throw new DomainException("MOTIVO_REQUERIDO", "Indica una justificacion de hasta 1000 caracteres");
    }
    private static RegistroSancionesPort.Estado resumen(Sancion s) {
        return new RegistroSancionesPort.Estado(s.estado().name(),s.motivo().name(),s.diasSuspension(),s.multa().monto(),
                s.multaPagada(),s.fechaInicio(),s.fechaFin(),s.observaciones());
    }
}
