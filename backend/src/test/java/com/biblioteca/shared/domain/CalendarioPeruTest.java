package com.biblioteca.shared.domain;

import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import static org.assertj.core.api.Assertions.assertThat;

class CalendarioPeruTest {
    @Test void excluyeFinDeSemanaYFeriadosIncluidaSemanaSanta() {
        for (String fecha : new String[]{"2026-11-21","2026-11-22","2026-07-28","2026-04-02","2026-04-03","2027-03-25","2027-03-26"})
            assertThat(CalendarioPeru.esHabil(LocalDate.parse(fecha))).as(fecha).isFalse();
        assertThat(CalendarioPeru.esHabil(LocalDate.of(2026,11,20))).isTrue();
    }
}
