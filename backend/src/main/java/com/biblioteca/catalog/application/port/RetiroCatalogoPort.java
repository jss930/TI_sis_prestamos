package com.biblioteca.catalog.application.port;

import com.biblioteca.catalog.domain.vo.CatalogoItemId;

public interface RetiroCatalogoPort {
    boolean estaRetirado(CatalogoItemId id);
}
