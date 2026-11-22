package com.biblioteca.infrastructure.persistence.jpa.adapter;

import com.biblioteca.catalog.application.port.RetiroCatalogoPort;
import com.biblioteca.catalog.domain.vo.CatalogoItemId;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class RetiroCatalogoJdbcAdapter implements RetiroCatalogoPort {
    private final JdbcTemplate jdbc;
    public RetiroCatalogoJdbcAdapter(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public boolean estaRetirado(CatalogoItemId id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM catalogo_retiros WHERE catalogo_item_id=?", Long.class, id.value()) > 0;
    }
}
