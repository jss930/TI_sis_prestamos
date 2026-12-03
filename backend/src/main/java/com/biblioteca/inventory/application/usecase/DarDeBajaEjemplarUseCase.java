package com.biblioteca.inventory.application.usecase;

import com.biblioteca.inventory.domain.model.Ejemplar;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.inventory.domain.vo.EjemplarId;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class DarDeBajaEjemplarUseCase {

    private final CambiarEstadoEjemplarUseCase cambiarEstado;

    public DarDeBajaEjemplarUseCase(CambiarEstadoEjemplarUseCase cambiarEstado) {
        this.cambiarEstado = cambiarEstado;
    }

    public Ejemplar ejecutar(EjemplarId id, String motivo) {
        return cambiarEstado.ejecutar(id, EstadoFisico.BAJA, motivo);
    }
}
