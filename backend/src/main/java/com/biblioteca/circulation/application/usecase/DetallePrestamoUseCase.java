package com.biblioteca.circulation.application.usecase;

import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.circulation.domain.repository.*;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.shared.domain.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;

/** Se invoca despues de autorizar la lectura del prestamo o de la sancion. */
@Service
@Transactional(readOnly = true)
public class DetallePrestamoUseCase {
    private final PrestamoRepository prestamos;
    private final EjemplarRepository ejemplares;
    private final CatalogoItemRepository catalogo;
    private final UsuarioRepository usuarios;
    private final InspeccionDevolucionRepository inspecciones;
    private final Clock clock;

    public DetallePrestamoUseCase(PrestamoRepository prestamos, EjemplarRepository ejemplares,
            CatalogoItemRepository catalogo, UsuarioRepository usuarios, InspeccionDevolucionRepository inspecciones, Clock clock) {
        this.prestamos=prestamos; this.ejemplares=ejemplares; this.catalogo=catalogo;
        this.usuarios=usuarios; this.inspecciones=inspecciones; this.clock=clock;
    }

    public ConsultarHistorialUseCase.Movimiento consultar(PrestamoId id) {
        if (id == null) return null;
        var p = prestamos.buscarPorId(id).orElseThrow(() -> new NotFoundException("Prestamo", id.value()));
        var e = ejemplares.buscarPorId(p.ejemplarId()).orElseThrow();
        var titulo = catalogo.buscarPorId(e.catalogoItemId()).orElseThrow().titulo().value();
        var inspeccion = inspecciones.buscarPorPrestamo(id)
                .map(i -> new ConsultarHistorialUseCase.Inspeccion(nombre(new UsuarioId(i.recibidoPorId())),
                        i.estadoFisico().name(), i.accesoriosFaltantes(), i.observaciones(), i.fecha())).orElse(null);
        return new ConsultarHistorialUseCase.Movimiento(id.value(), p.prestatarioId().value(), e.id().value(),
                nombre(p.prestatarioId()), nombre(p.operadorId()), titulo, e.barcode().value(), p.lugarUso(), p.estado(),
                p.fechaHoraEntrega(), p.fechaHoraVencimiento(), p.fechaHoraDevolucion(), p.renovaciones(),
                p.estaVencido(clock.instant()), p.fechaHoraDevolucion() != null
                && p.fechaHoraDevolucion().isAfter(p.fechaHoraVencimiento()), inspeccion);
    }

    private String nombre(UsuarioId id) {
        return usuarios.buscarPorId(id).orElseThrow(() -> new NotFoundException("Usuario", id.value())).nombreCompleto().value();
    }
}
