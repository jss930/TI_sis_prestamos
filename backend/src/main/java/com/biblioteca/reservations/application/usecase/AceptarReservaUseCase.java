package com.biblioteca.reservations.application.usecase;

import com.biblioteca.shared.application.port.DomainEventPublisher;

import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.circulation.domain.repository.PrestamoRepository;
import com.biblioteca.circulation.domain.policy.PoliticaPrestamo;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.penalties.domain.repository.SancionRepository;
import com.biblioteca.reservations.application.command.AceptarReservaCommand;
import com.biblioteca.reservations.domain.model.*;
import com.biblioteca.reservations.domain.policy.PoliticaElegibilidadSolicitud;
import com.biblioteca.reservations.domain.repository.ReservaRepository;
import com.biblioteca.reservations.application.port.DisponibilidadProgramadaPort;
import com.biblioteca.shared.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;

@Service
@Transactional
public class AceptarReservaUseCase {
    private final UsuarioRepository usuarios;
    private final ReservaRepository reservas;
    private final EjemplarRepository ejemplares;
    private final PrestamoRepository prestamos;
    private final SancionRepository sanciones;
    private final PoliticaPrestamo politica;
    private final AccesoSolicitudes acceso;
    private final Clock clock;
    private final DomainEventPublisher eventos;
    private final DisponibilidadProgramadaPort disponibilidad;
    private com.biblioteca.shared.application.port.CalendarioAtencionPort calendario;
    private com.biblioteca.catalog.application.port.RetiroCatalogoPort retiros;
    @org.springframework.beans.factory.annotation.Autowired
    public void configurarRetiros(com.biblioteca.catalog.application.port.RetiroCatalogoPort retiros) { this.retiros=retiros; }
    @org.springframework.beans.factory.annotation.Autowired
    public void configurarCalendario(com.biblioteca.shared.application.port.CalendarioAtencionPort calendario) { this.calendario=calendario; }
    public AceptarReservaUseCase(UsuarioRepository usuarios, ReservaRepository reservas, EjemplarRepository ejemplares,
            PrestamoRepository prestamos, SancionRepository sanciones, PoliticaPrestamo politica,
            AccesoSolicitudes acceso, Clock clock, DomainEventPublisher eventos,
            DisponibilidadProgramadaPort disponibilidad) {
        this.usuarios=usuarios; this.reservas=reservas; this.ejemplares=ejemplares; this.prestamos=prestamos;
        this.sanciones=sanciones; this.politica=politica; this.acceso=acceso; this.clock=clock; this.eventos=eventos;
        this.disponibilidad=disponibilidad;
    }
    public Reserva ejecutar(AceptarReservaCommand command) {
        var reserva = reservas.buscarPorIdParaActualizar(command.reservaId()).orElseThrow(() -> new NotFoundException("Reserva", command.reservaId().value()));
        acceso.exigirAdministrador(command.operadorId(), reserva);
        if (reserva.estado() != EstadoReserva.SOLICITADA) throw new BusinessRuleException("TRANSICION_INVALIDA", "Solo se aprueban solicitudes pendientes");
        var alumno = usuarios.buscarPorIdParaActualizar(reserva.prestatarioId()).orElseThrow(() -> new NotFoundException("Usuario", reserva.prestatarioId().value()));
        var item = acceso.item(reserva);
        if (retiros != null && retiros.estaRetirado(item.id()))
            throw new BusinessRuleException("ITEM_INACTIVO", "El titulo esta retirado del catalogo");
        var hoy = LocalDate.now(clock);
        long apartados = reservas.contarActivasPor(alumno.id()) - 1;
        PoliticaElegibilidadSolicitud.validar(acceso.usuario(command.operadorId()), alumno, item, reserva.lugarUso(),
                sanciones.existeActivaPara(alumno.id(), hoy), prestamos.tieneVencido(alumno.id(), clock.instant()), prestamos.contarActivosPor(alumno.id())+apartados, politica);
        if (reserva.inicioReserva() == null || reserva.finReserva() == null)
            throw new BusinessRuleException("HORARIO_REQUERIDO", "La solicitud no tiene un horario valido");
        if (calendario != null) calendario.validar(reserva.inicioReserva(), reserva.finReserva());
        com.biblioteca.circulation.domain.policy.PoliticaPlazoPrestamo.validar(
                reserva.inicioReserva(), reserva.finReserva(), reserva.lugarUso(), alumno.perfil(), item.tipo(), politica);
        if (clock.instant().isAfter(reserva.inicioReserva()))
            throw new BusinessRuleException("HORARIO_INVALIDO", "No se puede aprobar una reserva cuyo inicio ya paso");
        var candidato = ejemplares.listarPorItem(item.id()).stream()
                .filter(e -> e.puedeProgramarse())
                .filter(e -> disponibilidad.estaLibre(e.id(), reserva.inicioReserva(), reserva.finReserva(), reserva.id()))
                .map(e -> e.id()).findFirst()
                .orElseThrow(() -> new BusinessRuleException("EJEMPLAR_NO_DISPONIBLE",
                        "No hay ejemplares libres durante el horario solicitado"));
        // El bloqueo de la unidad serializa dos aprobaciones que compiten por la última copia.
        var ejemplar = ejemplares.buscarPorIdParaActualizar(candidato)
                .orElseThrow(() -> new BusinessRuleException("EJEMPLAR_NO_DISPONIBLE", "El ejemplar no existe"));
        if (!ejemplar.puedeProgramarse()
                || !disponibilidad.estaLibre(ejemplar.id(), reserva.inicioReserva(), reserva.finReserva(), reserva.id()))
            throw new BusinessRuleException("EJEMPLAR_NO_DISPONIBLE",
                    "El ultimo ejemplar disponible acaba de ser asignado");
        reserva.aprobarProgramada(command.operadorId(), ejemplar.id(), clock.instant());
        reservas.guardar(reserva);
        eventos.publicarTodos(reserva.extraerEventos());
        return reserva;
    }
}
