package com.biblioteca.infrastructure.config;

import com.biblioteca.infrastructure.events.AvisosService;
import com.biblioteca.circulation.domain.repository.PrestamoRepository;
import com.biblioteca.circulation.domain.model.EstadoPrestamo;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;

@Component
public class AvisosVencimientosConfig {
    private final PrestamoRepository prestamos;
    private final AvisosService avisos;
    private final Clock clock;
    public AvisosVencimientosConfig(PrestamoRepository prestamos, AvisosService avisos, Clock clock) {
        this.prestamos=prestamos; this.avisos=avisos; this.clock=clock;
    }
    @Scheduled(fixedDelay=60000, initialDelay=60000)
    @Transactional
    public void notificar() {
        for (var p : prestamos.listarTodos()) if (p.estado()==EstadoPrestamo.ACTIVO && p.estaVencido(clock.instant())) {
            avisos.personal(p.prestatarioId(), "vencido:"+p.id().value(), "PRESTAMO",
                    "El plazo de tu prestamo vencio. Registra su devolucion en ventanilla.", "/mi-actividad");
            avisos.administracion("vencido:"+p.id().value(), "PRESTAMO",
                    "Hay un prestamo vencido pendiente de devolucion: "+p.id().value(), "/prestamos");
        }
    }
}
