package com.biblioteca.catalog.application.usecase;

import com.biblioteca.catalog.domain.model.CatalogoItem;
import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.catalog.domain.vo.CatalogoItemId;
import com.biblioteca.shared.domain.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class DesactivarCatalogoItemUseCase {

    private final CatalogoItemRepository repositorio;
    private com.biblioteca.reservations.domain.repository.ReservaRepository reservas;
    @org.springframework.beans.factory.annotation.Autowired
    public void configurarReservas(com.biblioteca.reservations.domain.repository.ReservaRepository reservas) { this.reservas=reservas; }

    public DesactivarCatalogoItemUseCase(CatalogoItemRepository repositorio) {
        this.repositorio = repositorio;
    }

    public CatalogoItem ejecutar(CatalogoItemId id) {
        if (reservas != null && reservas.listarTodos().stream().anyMatch(r -> r.catalogoItemId().equals(id)
                && r.estado()==com.biblioteca.reservations.domain.model.EstadoReserva.APROBADA))
            throw new com.biblioteca.shared.domain.BusinessRuleException("CATALOGO_CON_RESERVAS",
                    "Resuelve las reservas aprobadas antes de retirar este titulo");
        CatalogoItem item = repositorio.buscarPorId(id)
                .orElseThrow(() -> new NotFoundException("Item de catalogo", id.value()));
        item.desactivar();
        return repositorio.guardar(item);
    }
}
