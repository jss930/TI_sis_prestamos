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
                    "El plazo de tu préstamo venció. Acércate a biblioteca para devolverlo.", "/prestamos/"+p.id().value());
            avisos.administracion("vencido:"+p.id().value(), "PRESTAMO",
                    "Hay un préstamo vencido pendiente de devolución. Consulta el detalle para contactar al prestatario.", "/prestamos/"+p.id().value());
        }
    }
}
