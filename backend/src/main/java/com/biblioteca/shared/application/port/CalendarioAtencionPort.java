package com.biblioteca.shared.application.port;

import java.time.Instant;
import java.time.LocalDate;
import com.biblioteca.shared.domain.BusinessRuleException;

public interface CalendarioAtencionPort {
    boolean esHabil(LocalDate fecha);
    default void validar(Instant inicio, Instant fin) {
        var zona=java.time.ZoneId.of("America/Lima");
        if (!esHabil(inicio.atZone(zona).toLocalDate()) || !esHabil(fin.atZone(zona).toLocalDate()))
            throw new BusinessRuleException("DIA_NO_HABIL", "Solo se atiende de lunes a viernes, sin feriados ni cierres institucionales");
    }
}
