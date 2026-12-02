package com.biblioteca.penalties.application.port;

import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.penalties.domain.vo.SancionId;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface RegistroSancionesPort {
    record Cambio(UUID id, UUID operadorId, String accion, String motivo, String anterior, String posterior, Instant fecha) { }
    void registrar(SancionId sancion, UsuarioId actor, String accion, String motivo, String anterior, String posterior);
    List<Cambio> historial(SancionId id);
    void resolverIncidencia(UUID prestamo, UsuarioId actor);
}
