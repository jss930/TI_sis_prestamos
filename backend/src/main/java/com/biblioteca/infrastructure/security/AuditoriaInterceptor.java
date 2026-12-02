package com.biblioteca.infrastructure.security;

import com.biblioteca.infrastructure.events.AuditoriaService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
import java.util.Set;
import java.util.UUID;

/** No registra cuerpos HTTP, contrasenas, tokens ni parametros de consulta. */
@Component
public class AuditoriaInterceptor implements HandlerInterceptor {
    private final TokenService tokens;
    private final AuditoriaService auditoria;
    public AuditoriaInterceptor(TokenService tokens, AuditoriaService auditoria) {
        this.tokens=tokens; this.auditoria=auditoria;
    }
    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        var id=UUID.randomUUID();
        request.setAttribute("auditoria.correlacion", id);
        response.setHeader("X-Operacion-Id", id.toString());
        var token=request.getHeader("Authorization");
        UUID actor=token != null && token.startsWith("Bearer ") ? tokens.validar(token.substring(7)) : null;
        request.setAttribute("auditoria.actor", actor);
        return true;
    }
    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        if (!Set.of("POST","PUT","PATCH","DELETE").contains(request.getMethod())) return;
        try {
            auditoria.registrar((UUID) request.getAttribute("auditoria.correlacion"), "OPERACION",
                    (UUID) request.getAttribute("auditoria.actor"), request.getMethod(),
                    request.getRequestURI().substring(0, Math.min(500, request.getRequestURI().length())),
                    ex == null ? response.getStatus() : 500,
                    ex == null && response.getStatus() < 400 ? "Completada" : "Rechazada o fallida");
        } catch (RuntimeException error) {
            org.slf4j.LoggerFactory.getLogger(getClass()).error("No se pudo registrar operacion {}", request.getAttribute("auditoria.correlacion"), error);
        }
    }
}
