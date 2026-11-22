package com.biblioteca.infrastructure.config;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Completa el retiro cuando ya no queda una entrega previamente aprobada. */
@Component
public class RetiroCatalogoConfig {
    private final JdbcTemplate jdbc;
    public RetiroCatalogoConfig(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    @Scheduled(fixedDelay=60000, initialDelay=60000)
    @Transactional
    public void archivar() {
        jdbc.update("""
                UPDATE catalogo_items SET activo=FALSE WHERE activo=TRUE
                AND id IN (SELECT catalogo_item_id FROM catalogo_retiros)
                AND NOT EXISTS (SELECT 1 FROM reservas r WHERE r.catalogo_item_id=catalogo_items.id AND r.estado='APROBADA')
                """);
    }
}
