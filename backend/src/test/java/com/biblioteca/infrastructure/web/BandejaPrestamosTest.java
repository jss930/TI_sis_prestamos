package com.biblioteca.infrastructure.web;

import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.circulation.domain.model.*;
import com.biblioteca.circulation.domain.repository.PrestamoRepository;
import com.biblioteca.circulation.domain.vo.PeriodoPrestamo;
import com.biblioteca.identity.domain.model.Usuario;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.infrastructure.security.TokenService;
import com.biblioteca.inventory.domain.model.Ejemplar;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.support.Fixtures;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class BandejaPrestamosTest {
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository usuarios;
    @Autowired CatalogoItemRepository catalogo;
    @Autowired EjemplarRepository ejemplares;
    @Autowired PrestamoRepository prestamos;
    @Autowired TokenService tokens;
    @Autowired EntityManager em;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @MockBean Clock clock;
    final Instant ahora = Instant.parse("2026-11-17T18:00:00Z");
    Usuario admin, alumno, otro;
    Prestamo activo, devuelto, ajeno;
    Ejemplar copiaDevuelta;
    com.biblioteca.catalog.domain.vo.CatalogoItemId itemId;

    @BeforeEach void preparar() {
        when(clock.instant()).thenReturn(ahora);
        when(clock.getZone()).thenReturn(ZoneId.of("America/Lima"));
        admin = usuarios.guardar(Fixtures.bibliotecario());
        alumno = usuarios.guardar(Fixtures.alumnoValidado());
        otro = usuarios.guardar(Fixtures.alumnoValidado());
        itemId = catalogo.guardar(Fixtures.libro()).id();
        activo = nuevo(alumno, LugarUso.EN_CAMPUS, ahora.minusSeconds(3600), false);
        devuelto = nuevo(alumno, LugarUso.DOMICILIO, ahora.plusSeconds(3600), true);
        ajeno = nuevo(otro, LugarUso.DOMICILIO, ahora.plusSeconds(3600), false);
        copiaDevuelta = ejemplares.buscarPorId(devuelto.ejemplarId()).orElseThrow();
        em.flush();
    }
    Prestamo nuevo(Usuario usuario, LugarUso modalidad, Instant vencimiento, boolean devolver) {
        var copia = Fixtures.ejemplarDisponible(itemId); copia.prestar(); ejemplares.guardar(copia);
        var p = Prestamo.registrar(admin.id(), usuario.id(), copia.id(),
                new PeriodoPrestamo(LocalDate.of(2026,11,17), LocalDate.of(2026,11,17)), modalidad,
                ahora.minusSeconds(3*3600), vencimiento);
        if (devolver) {
            p.registrarDevolucion(LocalDate.of(2026,11,17), ahora.minusSeconds(1800), EstadoFisico.DISPONIBLE);
            copia.devolver(EstadoFisico.DISPONIBLE); ejemplares.guardar(copia);
        }
        return prestamos.guardar(p);
    }
    String token(Usuario u) { return "Bearer " + tokens.generar(u.id().value(), u.email().value()); }
    String ruta() { return "/api/v1/prestamos/bandeja"; }

    @Test void buscaFiltraYPaginaEnElServidor() throws Exception {
        var primera = mvc.perform(get(ruta()).header("Authorization",token(admin))
                .param("busqueda",alumno.email().value()).param("tamano","1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.registros",hasSize(1))).andReturn().getResponse().getContentAsString();
        var segunda = mvc.perform(get(ruta()).header("Authorization",token(admin))
                .param("busqueda",alumno.email().value()).param("tamano","1").param("pagina","1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.registros",hasSize(1))).andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(primera).at("/registros/0/id")).isNotEqualTo(json.readTree(segunda).at("/registros/0/id"));
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("busqueda",alumno.email().value())
                .param("modalidad","DOMICILIO")).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.registros[0].id").value(devuelto.id().value().toString()));
    }

    @Test void activoSinInspeccionNoEsUnaInspeccionPendiente() throws Exception {
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("busqueda",alumno.email().value())
                .param("vista","POR_INSPECCIONAR")).andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.registros[0].id").value(devuelto.id().value().toString()));
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("busqueda",alumno.email().value())
                .param("vista","ACTIVOS")).andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.registros[0].vencido").value(true));
    }

    @Test void estadoVisualVencidoSeFiltraPorLaFechaReal() throws Exception {
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("busqueda",alumno.email().value())
                .param("estado","VENCIDO")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("busqueda",alumno.email().value())
                .param("estado","ACTIVO")).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }

    @Test void cuentaPersonalNuncaRecibeRegistrosAjenos() throws Exception {
        mvc.perform(get(ruta())).andExpect(status().isUnauthorized());
        mvc.perform(get(ruta()).header("Authorization",token(alumno))).andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(2));
        mvc.perform(get(ruta()).header("Authorization",token(alumno))
                .param("busqueda",otro.email().value())).andExpect(jsonPath("$.total").value(0));
    }

    @Test void rechazaParametrosInvalidosYNoInterpretaComodinesComoBusquedaGlobal() throws Exception {
        for (String filtro : new String[]{"vista","estado","modalidad"})
            mvc.perform(get(ruta()).header("Authorization",token(admin)).param(filtro,"INVALIDO"))
                    .andExpect(status().isBadRequest());
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("pagina","-1")).andExpect(status().isBadRequest());
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("tamano","51")).andExpect(status().isBadRequest());
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("busqueda","%_"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }

    @Test void inspeccionPendienteNoReescribeLaDevolucionNiUnaCopiaPrestadaDeNuevo() throws Exception {
        var fechaOriginal = devuelto.fechaHoraDevolucion();
        copiaDevuelta.prestar(); ejemplares.guardar(copiaDevuelta); em.flush(); em.clear();
        String endpoint = "/api/v1/prestamos/" + devuelto.id().value() + "/inspeccion-devolucion";
        mvc.perform(post(endpoint).header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DANADO\",\"accesoriosFaltantes\":false,\"observaciones\":\"Evidencia de la devolucion anterior\"}"))
                .andExpect(status().isOk());
        em.flush(); em.clear();
        assertThat(prestamos.buscarPorId(devuelto.id()).orElseThrow().fechaHoraDevolucion()).isEqualTo(fechaOriginal);
        assertThat(ejemplares.buscarPorId(copiaDevuelta.id()).orElseThrow().estadoFisico()).isEqualTo(EstadoFisico.PRESTADO);
        mvc.perform(get(ruta()).header("Authorization",token(admin)).param("vista","POR_INSPECCIONAR")
                .param("busqueda",alumno.email().value())).andExpect(jsonPath("$.total").value(0));
        mvc.perform(post(endpoint).header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false}"))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM inspecciones_devolucion WHERE prestamo_id=?",Long.class,devuelto.id().value())).isEqualTo(1);
    }
}
