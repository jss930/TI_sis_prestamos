package com.biblioteca.inventory.application.usecase;

import com.biblioteca.inventory.domain.model.Ejemplar;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.inventory.domain.vo.EjemplarId;
import com.biblioteca.reservations.domain.model.EstadoReserva;
import com.biblioteca.reservations.domain.repository.ReservaRepository;
import com.biblioteca.shared.domain.BusinessRuleException;
import com.biblioteca.shared.domain.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.Instant;

@Service
@Transactional
public class CambiarEstadoEjemplarUseCase {
    private final EjemplarRepository ejemplares;
    private final ReservaRepository reservas;
    private final Clock clock;

    public CambiarEstadoEjemplarUseCase(EjemplarRepository ejemplares, ReservaRepository reservas, Clock clock) {
        this.ejemplares = ejemplares;
        this.reservas = reservas;
        this.clock = clock;
    }

    public Ejemplar ejecutar(EjemplarId id, EstadoFisico estado, String motivo) {
        Ejemplar ejemplar = ejemplares.buscarPorIdParaActualizar(id)
                .orElseThrow(() -> new NotFoundException("Ejemplar", id.value()));
        Instant ahora = clock.instant();
        if (reservas.listarPorEstado(EstadoReserva.APROBADA).stream().anyMatch(r ->
                id.equals(r.ejemplarId()) && (r.finReserva() == null || r.finReserva().isAfter(ahora)))) {
            throw new BusinessRuleException("EJEMPLAR_CON_RESERVAS",
                    "Resuelve las reservas aprobadas de esta copia antes de cambiar su estado");
        }
        ejemplar.cambiarEstadoManual(estado, motivo);
        return ejemplares.guardar(ejemplar);
    }
}
