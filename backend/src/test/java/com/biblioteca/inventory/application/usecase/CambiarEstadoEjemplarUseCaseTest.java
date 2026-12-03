package com.biblioteca.inventory.application.usecase;

import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.reservations.domain.model.EstadoReserva;
import com.biblioteca.reservations.domain.model.Reserva;
import com.biblioteca.reservations.domain.repository.ReservaRepository;
import com.biblioteca.shared.domain.BusinessRuleException;
import com.biblioteca.support.Fixtures;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class CambiarEstadoEjemplarUseCaseTest {
    @Test void reservaAprobadaFuturaBloqueaLaBajaAunqueLaCopiaEsteDisponible() {
        var copia = Fixtures.ejemplarDisponible(Fixtures.libro().id());
        var ejemplares = mock(EjemplarRepository.class);
        var reservas = mock(ReservaRepository.class);
        var reserva = mock(Reserva.class);
        when(ejemplares.buscarPorIdParaActualizar(copia.id())).thenReturn(java.util.Optional.of(copia));
        when(reservas.listarPorEstado(EstadoReserva.APROBADA)).thenReturn(List.of(reserva));
        when(reserva.ejemplarId()).thenReturn(copia.id());
        when(reserva.finReserva()).thenReturn(Fixtures.AHORA.plusSeconds(86400));
        var caso = new CambiarEstadoEjemplarUseCase(ejemplares, reservas, Fixtures.clock());
        assertThatThrownBy(() -> caso.ejecutar(copia.id(), EstadoFisico.BAJA, "Retirar"))
                .isInstanceOfSatisfying(BusinessRuleException.class,
                        ex -> assertThat(ex.codigo()).isEqualTo("EJEMPLAR_CON_RESERVAS"));
        verify(ejemplares, never()).guardar(any());
        assertThat(copia.estadoFisico()).isEqualTo(EstadoFisico.DISPONIBLE);
    }

    @Test void reservasFinalizadasNoImpidenLaRehabilitacion() {
        var copia = Fixtures.ejemplarDisponible(Fixtures.libro().id());
        copia.darDeBaja("Retirada");
        var ejemplares = mock(EjemplarRepository.class);
        var reservas = mock(ReservaRepository.class);
        var reserva = mock(Reserva.class);
        when(ejemplares.buscarPorIdParaActualizar(copia.id())).thenReturn(java.util.Optional.of(copia));
        when(ejemplares.guardar(copia)).thenReturn(copia);
        when(reservas.listarPorEstado(EstadoReserva.APROBADA)).thenReturn(List.of(reserva));
        when(reserva.ejemplarId()).thenReturn(copia.id());
        when(reserva.finReserva()).thenReturn(Fixtures.AHORA.minusSeconds(1));
        var caso = new CambiarEstadoEjemplarUseCase(ejemplares, reservas, Fixtures.clock());
        assertThat(caso.ejecutar(copia.id(), EstadoFisico.DISPONIBLE, "Reparada").estaDisponible()).isTrue();
        verify(ejemplares).guardar(copia);
    }
}
