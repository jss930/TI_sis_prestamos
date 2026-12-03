package com.biblioteca.inventory.domain.model;

import com.biblioteca.catalog.domain.vo.CatalogoItemId;
import com.biblioteca.inventory.domain.vo.Barcode;
import com.biblioteca.inventory.domain.vo.EjemplarId;
import com.biblioteca.shared.domain.BusinessRuleException;
import com.biblioteca.shared.domain.DomainException;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EjemplarTest {

    private static final CatalogoItemId ITEM_ID = new CatalogoItemId(UUID.randomUUID());

    @Test
    void registraUnaUnidadDisponible() {
        var ejemplar = Ejemplar.registrar(ITEM_ID, new Barcode("LIB-001"),
                new Ubicacion("Sala", "A-1"));

        assertThat(ejemplar.estaDisponible()).isTrue();
        assertThat(ejemplar.estadoFisico()).isEqualTo(EstadoFisico.DISPONIBLE);
        assertThat(ejemplar.eventosDeDominio()).hasSize(1);
    }

    @Test
    void prestarYDevolverCambianElEstado() {
        var ejemplar = disponible();

        ejemplar.prestar();
        assertThat(ejemplar.estadoFisico()).isEqualTo(EstadoFisico.PRESTADO);

        ejemplar.devolver(EstadoFisico.DISPONIBLE);
        assertThat(ejemplar.estadoFisico()).isEqualTo(EstadoFisico.DISPONIBLE);
    }

    @Test
    void noSePrestaDosVeces() {
        var ejemplar = disponible();
        ejemplar.prestar();

        assertThatThrownBy(ejemplar::prestar)
                .isInstanceOfSatisfying(BusinessRuleException.class,
                        ex -> assertThat(ex.codigo()).isEqualTo("EJEMPLAR_NO_DISPONIBLE"));
    }

    @Test
    void noSeDevuelveSiNoEstaPrestado() {
        var ejemplar = disponible();

        assertThatThrownBy(() -> ejemplar.devolver(EstadoFisico.DISPONIBLE))
                .isInstanceOfSatisfying(BusinessRuleException.class,
                        ex -> assertThat(ex.codigo()).isEqualTo("EJEMPLAR_NO_PRESTADO"));
    }

    @Test
    void devolucionDanadaRegistraElDano() {
        var ejemplar = disponible();
        ejemplar.prestar();

        ejemplar.devolver(EstadoFisico.DANADO);

        assertThat(ejemplar.estadoFisico()).isEqualTo(EstadoFisico.DANADO);
    }

    @Test
    void noSeDaDeBajaUnEjemplarPrestado() {
        var ejemplar = disponible();
        ejemplar.prestar();

        assertThatThrownBy(() -> ejemplar.darDeBaja("Perdido"))
                .isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void bajaConMotivoYRehabilitacionConservanLaIdentidad() {
        var ejemplar = disponible();
        var id = ejemplar.id();
        ejemplar.darDeBaja("  Deterioro irreparable  ");
        assertThat(ejemplar.estadoFisico()).isEqualTo(EstadoFisico.BAJA);
        assertThat(ejemplar.notas()).isEqualTo("Deterioro irreparable");
        assertThat(ejemplar.estaDisponible()).isFalse();
        ejemplar.cambiarEstadoManual(EstadoFisico.DISPONIBLE, "Reparacion completada");
        assertThat(ejemplar.id()).isEqualTo(id);
        assertThat(ejemplar.estaDisponible()).isTrue();
    }

    @Test
    void estadosDeAtencionNoSeAsignanManualmente() {
        var ejemplar = disponible();
        for (var estado : new EstadoFisico[]{EstadoFisico.PRESTADO, EstadoFisico.RESERVADO}) {
            assertThatThrownBy(() -> ejemplar.cambiarEstadoManual(estado, "Cambio"))
                    .isInstanceOf(DomainException.class);
        }
        assertThat(ejemplar.estaDisponible()).isTrue();
    }

    @Test
    void reservaBloqueaLosCambiosManuales() {
        var ejemplar = disponible();
        ejemplar.reservar();
        assertThatThrownBy(() -> ejemplar.darDeBaja("Retiro"))
                .isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> ejemplar.cambiarEstadoManual(EstadoFisico.DISPONIBLE, "Rehabilitar"))
                .isInstanceOf(BusinessRuleException.class);
        assertThat(ejemplar.estadoFisico()).isEqualTo(EstadoFisico.RESERVADO);
    }

    @Test
    void todoCambioManualExigeUnMotivoValido() {
        var ejemplar = disponible();
        for (String motivo : new String[]{null, "", "  ", "x".repeat(501)}) {
            assertThatThrownBy(() -> ejemplar.cambiarEstadoManual(EstadoFisico.DANADO, motivo))
                    .isInstanceOf(DomainException.class);
        }
        assertThat(ejemplar.estaDisponible()).isTrue();
    }

    @Test
    void accesoriosFaltantesDejanLaCopiaDanadaNoDisponible() {
        var inspeccion = new com.biblioteca.circulation.domain.model.InspeccionDevolucion(
                UUID.randomUUID(), UUID.randomUUID(), EstadoFisico.DISPONIBLE, true,
                "Falta el cargador", Instant.now());
        assertThat(inspeccion.estadoResultante()).isEqualTo(EstadoFisico.DANADO);
    }

    @Test
    void barcodeSeNormalizaAMayusculas() {
        assertThat(new Barcode(" lib-001 ").value()).isEqualTo("LIB-001");
    }

    @Test
    void barcodeRechazaCaracteresInvalidos() {
        assertThatThrownBy(() -> new Barcode("LIB 001!"))
                .isInstanceOf(DomainException.class);
    }

    private static Ejemplar disponible() {
        return Ejemplar.reconstruir(
                new EjemplarId(UUID.randomUUID()),
                ITEM_ID,
                new Barcode("LIB-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase()),
                new Ubicacion("Sala", "A-1"),
                EstadoFisico.DISPONIBLE,
                null,
                Instant.now());
    }
}
