package com.biblioteca.penalties.domain.policy;

import java.time.Duration;
import java.time.Instant;

/** Orientacion, nunca registra una sancion. Una hora de tolerancia y dias de 24h. */
public final class SugerenciaRetraso {
    private SugerenciaRetraso() { }

    public static int dias(Instant vencimiento, Instant devolucion) {
        Duration exceso = Duration.between(vencimiento.plus(Duration.ofHours(1)), devolucion);
        if (exceso.isNegative() || exceso.isZero()) return 0;
        long segundos = exceso.getSeconds();
        long dias = segundos / 86400 + (segundos % 86400 > 0 || exceso.getNano() > 0 ? 1 : 0);
        return (int) Math.min(7, dias);
    }
}
