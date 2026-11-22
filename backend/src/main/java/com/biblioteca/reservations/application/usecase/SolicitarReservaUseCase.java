package com.biblioteca.reservations.application.usecase;

import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.reservations.application.port.DisponibilidadProgramadaPort;
import com.biblioteca.reservations.domain.model.EstadoReserva;

import com.biblioteca.catalog.domain.model.CatalogoItem;
import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.identity.domain.model.Usuario;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.penalties.domain.repository.SancionRepository;
import com.biblioteca.reservations.application.command.SolicitarReservaCommand;
import com.biblioteca.reservations.domain.model.Reserva;
import com.biblioteca.reservations.domain.policy.PoliticaReserva;
import com.biblioteca.circulation.domain.policy.PoliticaPrestamo;
import com.biblioteca.reservations.application.port.ContarPrestamosActivosPort;
import com.biblioteca.reservations.domain.repository.ReservaRepository;
import com.biblioteca.shared.application.port.DomainEventPublisher;
import com.biblioteca.shared.domain.BusinessRuleException;
import com.biblioteca.shared.domain.NotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Objects;

@Service
@Transactional
public class SolicitarReservaUseCase {

    private final UsuarioRepository usuarios;
    private final CatalogoItemRepository catalogo;
    private final SancionRepository sanciones;
    private final ReservaRepository reservas;
    private final PoliticaReserva politica;
    private final DomainEventPublisher eventos;
    private final Clock clock;
    private final EjemplarRepository ejemplares;
    private final ZoneId zona;
    private final DisponibilidadProgramadaPort disponibilidad;
    private final PoliticaPrestamo politicaPrestamo;
    private final ContarPrestamosActivosPort contarPrestamos;
    private com.biblioteca.shared.application.port.CalendarioAtencionPort calendario;
    private com.biblioteca.catalog.application.port.RetiroCatalogoPort retiros;
    @Autowired
    public void configurarRetiros(com.biblioteca.catalog.application.port.RetiroCatalogoPort retiros) { this.retiros=retiros; }
    @Autowired
    public void configurarCalendario(com.biblioteca.shared.application.port.CalendarioAtencionPort calendario) { this.calendario=calendario; }

    @Autowired
    public SolicitarReservaUseCase(UsuarioRepository usuarios,
                                   CatalogoItemRepository catalogo,
                                   SancionRepository sanciones,
                                   ReservaRepository reservas,
                                   PoliticaReserva politica,
                                   DomainEventPublisher eventos,
                                   Clock clock, EjemplarRepository ejemplares, ZoneId zona,
                                   DisponibilidadProgramadaPort disponibilidad, PoliticaPrestamo politicaPrestamo,
                                   ContarPrestamosActivosPort contarPrestamos) {
        this.usuarios = usuarios;
        this.catalogo = catalogo;
        this.sanciones = sanciones;
        this.reservas = reservas;
        this.politica = politica;
        this.eventos = eventos;
        this.clock = clock;
        this.ejemplares = ejemplares;
        this.zona = zona;
        this.disponibilidad = disponibilidad;
        this.politicaPrestamo = politicaPrestamo;
        this.contarPrestamos = contarPrestamos;
    }

    public Reserva ejecutar(SolicitarReservaCommand command) {
        Objects.requireNonNull(command, "El comando es obligatorio");
        LocalDate hoy = LocalDate.now(clock);

        Usuario prestatario = usuarios.buscarPorIdParaActualizar(command.prestatarioId())
                .orElseThrow(() -> new NotFoundException("Prestatario", command.prestatarioId().value()));
        if (!prestatario.puedeSolicitarPrestamo()) {
            throw new BusinessRuleException("USUARIO_NO_HABILITADO",
                    "La cuenta " + prestatario.estado() + " no puede solicitar reservas");
        }

        CatalogoItem item = catalogo.buscarPorId(command.catalogoItemId())
                .orElseThrow(() -> new NotFoundException("Item de catalogo", command.catalogoItemId().value()));
        if (!item.activo() || (retiros != null && retiros.estaRetirado(item.id()))) {
            throw new BusinessRuleException("ITEM_INACTIVO", "El item esta fuera de circulacion");
        }

        if (command.inicioReserva() == null || command.finReserva() == null) {
            throw new BusinessRuleException("HORARIO_REQUERIDO",
                    "Selecciona la fecha y hora inicial y final de la reserva");
        }
        com.biblioteca.circulation.domain.policy.PoliticaPlazoPrestamo.validar(
                command.inicioReserva(), command.finReserva(), command.lugarUso(),
                prestatario.perfil(), item.tipo(), politicaPrestamo);
        if (calendario != null) calendario.validar(command.inicioReserva(), command.finReserva());
        if (command.lugarUso() == com.biblioteca.circulation.domain.model.LugarUso.DOMICILIO
                && !politicaPrestamo.permiteDomicilio(prestatario.perfil(), item.tipo())) {
            throw new BusinessRuleException("DOMICILIO_NO_PERMITIDO",
                    "Este perfil no puede reservar este tipo de bien para uso a domicilio");
        }

        if (sanciones.existeActivaPara(prestatario.id(), hoy)) {
            throw new BusinessRuleException("SANCION_ACTIVA",
                    "El prestatario tiene una sancion activa");
        }
        if (contarPrestamos.tieneVencido(prestatario.id(), clock.instant())) {
            throw new BusinessRuleException("PRESTAMO_VENCIDO_PENDIENTE",
                    "El prestatario tiene un prestamo vencido sin devolver");
        }

        if (ejemplares.listarPorItem(item.id()).stream().noneMatch(e -> e.puedeProgramarse()
                && disponibilidad.estaLibre(e.id(), command.inicioReserva(), command.finReserva(), null)))
            throw new BusinessRuleException("EJEMPLAR_NO_DISPONIBLE",
                    "No hay ejemplares libres durante el horario seleccionado");
        if (reservas.listarPorPrestatario(prestatario.id()).stream().anyMatch(r -> r.catalogoItemId().equals(item.id())
                && (r.estado() == EstadoReserva.SOLICITADA || r.estado() == EstadoReserva.APROBADA)
                && r.inicioReserva() != null && r.finReserva() != null
                && com.biblioteca.reservations.domain.policy.PoliticaHorarioReserva.seSolapan(
                        command.inicioReserva(), command.finReserva(), r.inicioReserva(), r.finReserva())))
            throw new BusinessRuleException("SOLICITUD_DUPLICADA", "Ya tienes una solicitud activa para este bien");
        long activas = reservas.contarActivasPor(prestatario.id()) + contarPrestamos.contar(prestatario.id());
        if (activas >= politica.maxReservasActivas(prestatario.perfil())) {
            throw new BusinessRuleException("LIMITE_RESERVAS",
                    "El prestatario alcanzo el maximo combinado de prestamos y reservas activas");
        }

        Reserva reserva = Reserva.solicitarProgramada(prestatario.id(), item.id(), command.lugarUso(),
                command.inicioReserva(), command.finReserva(), clock.instant(), zona);
        reservas.guardar(reserva);
        eventos.publicarTodos(reserva.extraerEventos());
        return reserva;
    }
}
