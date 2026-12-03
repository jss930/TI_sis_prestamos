package com.biblioteca.infrastructure.web;

import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.identity.domain.model.Usuario;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.infrastructure.security.TokenService;
import com.biblioteca.inventory.domain.model.Ejemplar;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.support.Fixtures;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.ZoneId;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class GestionInventarioCalendarioTest {
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository usuarios;
    @Autowired CatalogoItemRepository catalogo;
    @Autowired EjemplarRepository ejemplares;
    @Autowired TokenService tokens;
    @Autowired JdbcTemplate jdbc;
    @Autowired EntityManager em;
    @MockBean Clock clock;
    Usuario admin, alumno;
    Ejemplar copia;

    @BeforeEach void preparar() {
        when(clock.instant()).thenReturn(Fixtures.AHORA);
        when(clock.getZone()).thenReturn(ZoneId.of("America/Lima"));
        admin = usuarios.guardar(Fixtures.bibliotecario());
        alumno = usuarios.guardar(Fixtures.alumnoValidado());
        var libro = catalogo.guardar(Fixtures.libro());
        copia = ejemplares.guardar(Fixtures.ejemplarDisponible(libro.id()));
        em.flush();
    }

    String token(Usuario usuario) {
        return "Bearer " + tokens.generar(usuario.id().value(), usuario.email().value());
    }
    String ruta() { return "/api/v1/inventario/ejemplares/" + copia.id().value(); }

    @Test void bajaDesdeLaApiPersisteYPermiteRehabilitarSinBorrarLaCopia() throws Exception {
        mvc.perform(post(ruta() + "/baja").header("Authorization", token(admin))
                .contentType("application/json").content("{\"motivo\":\"Deterioro irreparable\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estadoFisico").value("BAJA"));
        em.flush(); em.clear();
        assertThat(jdbc.queryForObject("SELECT estado_fisico FROM ejemplares WHERE id=?", String.class, copia.id().value()))
                .isEqualTo("BAJA");
        assertThat(jdbc.queryForObject("SELECT notas FROM ejemplares WHERE id=?", String.class, copia.id().value()))
                .isEqualTo("Deterioro irreparable");
        mvc.perform(patch(ruta() + "/estado").header("Authorization", token(admin))
                .contentType("application/json").content("{\"estadoFisico\":\"DISPONIBLE\",\"motivo\":\"Reparacion terminada\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(copia.id().value().toString()))
                .andExpect(jsonPath("$.estadoFisico").value("DISPONIBLE"));
        em.flush(); em.clear();
        assertThat(ejemplares.buscarPorId(copia.id()).orElseThrow().estadoFisico()).isEqualTo(EstadoFisico.DISPONIBLE);
    }

    @Test void noPermiteEstadosAutomaticosNiMotivosVacios() throws Exception {
        for (String estado : new String[]{"PRESTADO", "RESERVADO"}) {
            mvc.perform(patch(ruta() + "/estado").header("Authorization", token(admin))
                    .contentType("application/json").content("{\"estadoFisico\":\"" + estado + "\",\"motivo\":\"Cambio manual\"}"))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(post(ruta() + "/baja").header("Authorization", token(admin))
                .contentType("application/json").content("{\"motivo\":\" \"}")).andExpect(status().isBadRequest());
    }

    @Test void copiasPrestadasNoSeRehabilitanNiSeDanDeBaja() throws Exception {
        copia.prestar(); ejemplares.guardar(copia); em.flush(); em.clear();
        mvc.perform(post(ruta() + "/baja").header("Authorization", token(admin))
                .contentType("application/json").content("{\"motivo\":\"Retiro\"}")).andExpect(status().isConflict());
        mvc.perform(patch(ruta() + "/estado").header("Authorization", token(admin))
                .contentType("application/json").content("{\"estadoFisico\":\"DISPONIBLE\",\"motivo\":\"Cambio\"}"))
                .andExpect(status().isConflict());
    }

    @Test void escriturasDeInventarioExigenPermiso() throws Exception {
        mvc.perform(post(ruta() + "/baja").contentType("application/json").content("{\"motivo\":\"Retiro\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(patch(ruta() + "/estado").header("Authorization", token(alumno))
                .contentType("application/json").content("{\"estadoFisico\":\"DANADO\",\"motivo\":\"Rotura\"}"))
                .andExpect(status().isForbidden());
    }

    @Test void calendarioCreaModificaYEliminaConElOperadorAutenticado() throws Exception {
        String ruta = "/api/v1/calendario/cierres/2027-02-15";
        mvc.perform(post(ruta).header("Authorization", token(admin)).contentType("application/json")
                .content("{\"motivo\":\"Aniversario institucional\"}")).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT operador_id FROM cierres_atencion WHERE fecha='2027-02-15'", java.util.UUID.class))
                .isEqualTo(admin.id().value());
        mvc.perform(post(ruta).header("Authorization", token(admin)).contentType("application/json")
                .content("{\"motivo\":\"Mantenimiento de biblioteca\"}")).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT motivo FROM cierres_atencion WHERE fecha='2027-02-15'", String.class))
                .isEqualTo("Mantenimiento de biblioteca");
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cierres_atencion WHERE fecha='2027-02-15'", Long.class))
                .isEqualTo(1);
        mvc.perform(delete(ruta).header("Authorization", token(admin))).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM cierres_atencion WHERE fecha='2027-02-15'", Long.class)).isZero();
    }

    @Test void calendarioRechazaUsuariosSinPermisoYMotivosVacios() throws Exception {
        String ruta = "/api/v1/calendario/cierres/2027-02-15";
        mvc.perform(post(ruta).header("Authorization", token(alumno)).contentType("application/json")
                .content("{\"motivo\":\"Cierre\"}")).andExpect(status().isForbidden());
        mvc.perform(delete(ruta).header("Authorization", token(alumno))).andExpect(status().isForbidden());
        mvc.perform(post(ruta).header("Authorization", token(admin)).contentType("application/json")
                .content("{\"motivo\":\" \"}")).andExpect(status().isBadRequest());
    }
}
