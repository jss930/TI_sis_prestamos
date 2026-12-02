package com.biblioteca.circulation.domain.repository;

import com.biblioteca.circulation.domain.model.InspeccionDevolucion;
import java.util.List;

public interface InspeccionDevolucionRepository {
    void guardar(InspeccionDevolucion inspeccion);
    List<InspeccionDevolucion> listar();
    default java.util.Optional<InspeccionDevolucion> buscarPorPrestamo(com.biblioteca.circulation.domain.vo.PrestamoId id) {
        return listar().stream().filter(i -> i.prestamoId().equals(id.value())).findFirst();
    }
}
