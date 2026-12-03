package com.biblioteca.infrastructure.events;

import com.biblioteca.identity.domain.event.UsuarioProvisionalRegistradoEvent;
import com.biblioteca.reservations.domain.event.ReservaSolicitadaEvent;
import com.biblioteca.reservations.domain.model.Reserva;
import com.biblioteca.reservations.domain.repository.ReservaRepository;
import com.biblioteca.reservations.domain.vo.ReservaId;
import com.biblioteca.support.Fixtures;
import org.junit.jupiter.api.Test;
import java.util.Optional;
import java.util.UUID;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AvisosEventosListenerTest {
    @Test void reservaNotificaElRegistroExactoEnCadaContexto() {
        var avisos = mock(AvisosService.class);
        var reservas = mock(ReservaRepository.class);
        var alumno = Fixtures.alumnoValidado();
        var id = new ReservaId(UUID.randomUUID());
        var reserva = mock(Reserva.class);
        when(reservas.buscarPorId(id)).thenReturn(Optional.of(reserva));
        when(reserva.prestatarioId()).thenReturn(alumno.id());
        new AvisosEventosListener(avisos, reservas).recibir(new ReservaSolicitadaEvent(
                id, alumno.id(), Fixtures.libro().id(), Fixtures.AHORA));
        verify(avisos).personal(eq(alumno.id()), anyString(), eq("RESERVA"), anyString(),
                eq("/mi-actividad?tab=reservas&reserva=" + id.value()));
        verify(avisos).administracion(anyString(), eq("RESERVA"), anyString(),
                eq("/reservas?reserva=" + id.value()));
    }

    @Test void cuentaPendienteAbreSuFichaEnUsuarios() {
        var avisos = mock(AvisosService.class);
        var alumno = Fixtures.alumnoProvisional();
        new AvisosEventosListener(avisos, mock(ReservaRepository.class)).recibir(
                new UsuarioProvisionalRegistradoEvent(alumno.id(), alumno.email(), alumno.perfil(), Fixtures.AHORA));
        verify(avisos).administracion(anyString(), eq("CUENTA"), anyString(),
                eq("/personas?usuario=" + alumno.id().value()));
    }
}
