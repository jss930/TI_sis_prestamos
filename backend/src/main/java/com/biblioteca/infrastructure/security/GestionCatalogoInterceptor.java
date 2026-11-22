package com.biblioteca.infrastructure.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import java.util.Set;

/** Las lecturas del catalogo siguen siendo publicas; las escrituras requieren permiso. */
@Component
public class GestionCatalogoInterceptor implements HandlerInterceptor {
    private final AccesoHistorial acceso;
    public GestionCatalogoInterceptor(AccesoHistorial acceso) { this.acceso=acceso; }
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!Set.of("GET","HEAD","OPTIONS").contains(request.getMethod())) {
            var actor=acceso.actor(request.getHeader("Authorization"));
            if (!actor.puedeGestionarCatalogo()) acceso.prohibido();
        }
        return true;
    }
}
