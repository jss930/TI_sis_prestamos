package com.biblioteca.infrastructure.persistence.jpa.adapter;

import com.biblioteca.shared.application.port.CalendarioAtencionPort;
import com.biblioteca.shared.domain.CalendarioPeru;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;

@Repository
public class CalendarioAtencionJdbcAdapter implements CalendarioAtencionPort {
    private final JdbcTemplate jdbc;
    public CalendarioAtencionJdbcAdapter(JdbcTemplate jdbc) { this.jdbc=jdbc; }
    public boolean esHabil(LocalDate fecha) {
        return CalendarioPeru.esHabil(fecha)
                && jdbc.queryForObject("SELECT COUNT(*) FROM cierres_atencion WHERE fecha=?", Long.class, fecha) == 0;
    }
}
