package com.biblioteca.shared.application.port;

import com.biblioteca.identity.domain.vo.UsuarioId;

public interface AvisosPort {
    void personal(UsuarioId usuario, String clave, String categoria, String mensaje, String ruta);
    void administracion(String clave, String categoria, String mensaje, String ruta);
}
