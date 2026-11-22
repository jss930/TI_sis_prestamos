package com.biblioteca.circulation.application.port;

import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.identity.domain.vo.UsuarioId;

public interface IncidenciasDevolucionPort {
    void registrar(PrestamoId prestamo, UsuarioId operador, String detalle);
}
