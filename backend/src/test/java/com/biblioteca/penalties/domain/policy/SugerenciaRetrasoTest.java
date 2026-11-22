package com.biblioteca.penalties.domain.policy;

import org.junit.jupiter.api.Test;
import java.time.Instant;
import static org.assertj.core.api.Assertions.assertThat;

class SugerenciaRetrasoTest {
    @Test
    void toleranciaYFraccionesDeDiaSonExactas() {
        var fin=Instant.parse("2026-11-17T15:00:00Z");
        assertThat(SugerenciaRetraso.dias(fin,fin.minusSeconds(1))).isZero();
        assertThat(SugerenciaRetraso.dias(fin,fin.plusSeconds(3600))).isZero();
        assertThat(SugerenciaRetraso.dias(fin,fin.plusSeconds(3601))).isEqualTo(1);
        assertThat(SugerenciaRetraso.dias(fin,fin.plusSeconds(3600).plusNanos(1))).isEqualTo(1);
        assertThat(SugerenciaRetraso.dias(fin,fin.plusSeconds(25*3600))).isEqualTo(1);
        assertThat(SugerenciaRetraso.dias(fin,fin.plusSeconds(25*3600+1))).isEqualTo(2);
        assertThat(SugerenciaRetraso.dias(fin,fin.plusSeconds(20*86400))).isEqualTo(7);
    }
}
