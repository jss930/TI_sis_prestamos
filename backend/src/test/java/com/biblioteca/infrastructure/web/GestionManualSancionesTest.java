package com.biblioteca.infrastructure.web;

import com.biblioteca.catalog.domain.repository.CatalogoItemRepository;
import com.biblioteca.circulation.domain.model.*;
import com.biblioteca.circulation.domain.repository.PrestamoRepository;
import com.biblioteca.circulation.domain.vo.PeriodoPrestamo;
import com.biblioteca.identity.domain.model.*;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.infrastructure.security.TokenService;
import com.biblioteca.inventory.domain.repository.EjemplarRepository;
import com.biblioteca.penalties.domain.repository.SancionRepository;
import com.biblioteca.penalties.domain.vo.SancionId;
import com.biblioteca.shared.application.port.AvisosPort;
import com.biblioteca.support.Fixtures;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class GestionManualSancionesTest {
    @Autowired MockMvc mvc;
    @Autowired UsuarioRepository usuarios;
    @Autowired CatalogoItemRepository catalogo;
    @Autowired EjemplarRepository ejemplares;
    @Autowired PrestamoRepository prestamos;
    @Autowired SancionRepository sanciones;
    @Autowired TokenService tokens;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired AvisosPort avisos;
    @Autowired com.biblioteca.shared.application.port.CalendarioAtencionPort calendario;
    @Autowired com.biblioteca.reservations.application.usecase.SolicitarReservaUseCase solicitarReserva;
    @Autowired com.biblioteca.reservations.application.usecase.AceptarReservaUseCase aprobarReserva;
    @Autowired com.biblioteca.shared.application.port.DomainEventPublisher eventos;
    @Autowired org.springframework.transaction.PlatformTransactionManager transacciones;
    @Autowired jakarta.persistence.EntityManager em;
    @MockBean Clock clock;
    Usuario admin, alumno;
    Instant ahora=Instant.parse("2026-11-17T18:00:00Z");

    @BeforeEach void preparar() {
        when(clock.instant()).thenReturn(ahora);
        when(clock.getZone()).thenReturn(ZoneId.of("America/Lima"));
        admin=usuarios.guardar(Fixtures.bibliotecario());
        alumno=usuarios.guardar(Fixtures.alumnoValidado());
        // Los controladores de calendario usan JDBC; hacer visibles las filas JPA del fixture.
        em.flush();
    }
    String token(Usuario u) { return "Bearer "+tokens.generar(u.id().value(),u.email().value()); }
    String alta() { return """
            {"usuarioId":"%s","motivo":"RETRASO","diasSuspension":1,"multa":15.50,"observaciones":"Devolucion tardia evaluada manualmente"}
            """.formatted(alumno.id().value()); }
    String crear() throws Exception {
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false,\"observaciones\":\"Devolucion evaluada\"}"))
                .andExpect(status().isOk());
        String cuerpo=mvc.perform(post("/api/v1/sanciones").header("Authorization",token(admin))
                .contentType("application/json").content(alta().replace("\"motivo\"", "\"prestamoId\":\""+p.id().value()+"\",\"motivo\"")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return json.readTree(cuerpo).get("id").asText();
    }
    Prestamo prestamo() {
        var libro=catalogo.guardar(Fixtures.libro());
        var copia=Fixtures.ejemplarDisponible(libro.id()); copia.prestar(); ejemplares.guardar(copia);
        return prestamos.guardar(Prestamo.registrar(admin.id(),alumno.id(),copia.id(),
                new PeriodoPrestamo(LocalDate.of(2026,11,17),LocalDate.of(2026,11,17)), LugarUso.EN_CAMPUS,
                ahora.minusSeconds(4*3600),ahora.minusSeconds(2*3600)));
    }
    @Test void bibliotecaYAdministracionPuedenSancionarConPermisoExplicito() throws Exception {
        var personal=usuarios.guardar(Fixtures.docenteValidado());
        mvc.perform(get("/api/v1/sanciones/incidencias").header("Authorization",token(personal))).andExpect(status().isForbidden());
        personal.otorgarPermiso(PermisoOperativo.GESTIONAR_SANCIONES); usuarios.guardar(personal);
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false}")).andExpect(status().isOk());
        mvc.perform(post("/api/v1/sanciones").header("Authorization",token(personal))
                .contentType("application/json").content(alta().replace("\"motivo\"", "\"prestamoId\":\""+p.id().value()+"\",\"motivo\"")))
                .andExpect(status().isCreated());
        admin.revocarPermiso(PermisoOperativo.GESTIONAR_SANCIONES); usuarios.guardar(admin);
        mvc.perform(post("/api/v1/sanciones").header("Authorization",token(admin))
                .contentType("application/json").content(alta())).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/sanciones/incidencias").header("Authorization",token(admin)))
                .andExpect(status().isForbidden());
    }
    @Test void administracionSinGestionPuedeConsultarDetallesPeroNoModificar() throws Exception {
        String id=crear();
        var lector=Fixtures.docenteValidado();
        lector.otorgarPermiso(PermisoOperativo.ADMINISTRAR_SISTEMA);
        usuarios.guardar(lector);
        em.flush();
        mvc.perform(get("/api/v1/sanciones/"+id).header("Authorization",token(lector)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));
        mvc.perform(get("/api/v1/sanciones/"+id+"/historial").header("Authorization",token(lector)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/v1/sanciones/bandeja").param("vista","TODAS").header("Authorization",token(lector)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        mvc.perform(patch("/api/v1/sanciones/"+id).header("Authorization",token(lector))
                .contentType("application/json").content("""
                {"motivo":"DANO","diasSuspension":0,"multa":0,"observaciones":"Solo lectura","justificacion":"No autorizado"}
                """)).andExpect(status().isForbidden());
    }
    @Test void registrarModificarRevocarConservaHistorialYAviso() throws Exception {
        String id=crear();
        mvc.perform(patch("/api/v1/sanciones/"+id).header("Authorization",token(admin))
                .contentType("application/json").content("""
                {"motivo":"DANO","diasSuspension":2,"multa":20,"observaciones":"Dano documentado","justificacion":"Correccion tras inspeccion"}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.multa").value(20));
        mvc.perform(post("/api/v1/sanciones/"+id+"/revocar").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Error administrativo comprobado\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("ANULADA"))
                .andExpect(jsonPath("$.diasSuspension").value(0)).andExpect(jsonPath("$.multa").value(0));
        mvc.perform(get("/api/v1/sanciones/"+id+"/historial").header("Authorization",token(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
        assertThat(sanciones.existeActivaPara(alumno.id(),LocalDate.of(2026,11,17))).isFalse();
        mvc.perform(get("/api/v1/avisos").header("Authorization",token(alumno)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.noLeidos").value(4));
    }
    @Test void multaPendienteBloqueaAunqueTermineLaSuspension() throws Exception {
        String id=crear();
        assertThat(sanciones.existeActivaPara(alumno.id(),LocalDate.of(2026,12,1))).isTrue();
        mvc.perform(post("/api/v1/sanciones/"+id+"/cumplir").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Intento antes de tiempo\"}")).andExpect(status().isConflict());
        mvc.perform(post("/api/v1/sanciones/"+id+"/pago").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Recibo interno 123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.multaPagada").value(true));
        assertThat(sanciones.existeActivaPara(alumno.id(),LocalDate.of(2026,11,17))).isTrue();
        when(clock.instant()).thenReturn(ahora.plusSeconds(2*86400));
        mvc.perform(post("/api/v1/sanciones/"+id+"/cumplir").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Suspension cumplida y pago verificado\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("CUMPLIDA"));
    }
    @Test void devolucionTardiaNoSancionaAutomaticamenteYGeneraIncidencia() throws Exception {
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false}"))
                .andExpect(status().isOk());
        assertThat(sanciones.listarPorUsuario(alumno.id())).isEmpty();
        mvc.perform(get("/api/v1/sanciones/incidencias").header("Authorization",token(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].diasSugeridos").value(1));
        mvc.perform(post("/api/v1/sanciones/incidencias/"+p.id().value()+"/descartar")
                .header("Authorization",token(admin)).contentType("application/json").content("{\"motivo\":\"Incidente justificado\"}"))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject("SELECT resuelta FROM incidencias_devolucion WHERE prestamo_id=?",Boolean.class,p.id().value())).isTrue();
    }
    @Test void devolucionYMultaSeGuardanJuntasSinSancionDuplicada() throws Exception {
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json").content("""
                {"estadoFisico":"DANADO","accesoriosFaltantes":false,"observaciones":"Pantalla rota",
                 "sancion":{"motivo":"DANO","diasSuspension":1,"multa":50,"observaciones":"Reparacion segun inspeccion"}}
                """)).andExpect(status().isOk());
        assertThat(sanciones.listarPorUsuario(alumno.id())).hasSize(1);
        mvc.perform(get("/api/v1/sanciones/incidencias").header("Authorization",token(admin)))
                .andExpect(jsonPath("$.length()").value(0));
    }
    @Test void recibirSinPermisoDeSancionesNoImpideDevolver() throws Exception {
        var p=prestamo();
        admin.revocarPermiso(PermisoOperativo.GESTIONAR_SANCIONES); usuarios.guardar(admin);
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false}")).andExpect(status().isOk());
        assertThat(prestamos.buscarPorId(p.id()).orElseThrow().estado()).isEqualTo(EstadoPrestamo.DEVUELTO);
    }
    @Test void multaSinPermisoNoPuedeCerrarElPrestamo() throws Exception {
        var p=prestamo();
        admin.revocarPermiso(PermisoOperativo.GESTIONAR_SANCIONES); usuarios.guardar(admin);
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json").content("""
                {"estadoFisico":"DISPONIBLE","accesoriosFaltantes":false,
                 "sancion":{"motivo":"RETRASO","diasSuspension":1,"multa":0,"observaciones":"No autorizado"}}
                """)).andExpect(status().isForbidden());
        assertThat(prestamos.buscarPorId(p.id()).orElseThrow().estado()).isEqualTo(EstadoPrestamo.ACTIVO);
    }
    @Test void avisosSonPrivadosYSeDeduplican() throws Exception {
        avisos.personal(alumno.id(),"unico","CUENTA","Cuenta validada","/mi-cuenta");
        avisos.personal(alumno.id(),"unico","CUENTA","Cuenta validada","/mi-cuenta");
        var respuesta=mvc.perform(get("/api/v1/avisos").header("Authorization",token(alumno)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.noLeidos").value(1)).andReturn().getResponse().getContentAsString();
        String id=json.readTree(respuesta).get("avisos").get(0).get("id").asText();
        mvc.perform(post("/api/v1/avisos/"+id+"/leer").header("Authorization",token(admin))).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/avisos/"+id+"/leer").header("Authorization",token(alumno))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/avisos").header("Authorization",token(alumno))).andExpect(jsonPath("$.noLeidos").value(0));
        mvc.perform(get("/api/v1/avisos")).andExpect(status().isUnauthorized());
    }
    @Test void escrituraDeCatalogoRequierePermiso() throws Exception {
        mvc.perform(post("/api/v1/catalogo/equipos").contentType("application/json")
                .content("{\"titulo\":\"Equipo\",\"marca\":\"Marca\",\"modelo\":\"Modelo\"}")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/catalogo/equipos").header("Authorization",token(alumno)).contentType("application/json")
                .content("{\"titulo\":\"Equipo\",\"marca\":\"Marca\",\"modelo\":\"Modelo\"}")).andExpect(status().isForbidden());
    }
    @Test void calendarioPermiteCierresSoloAlAdministrador() throws Exception {
        mvc.perform(get("/api/v1/calendario").param("anio","2026")).andExpect(status().isOk())
                .andExpect(jsonPath("$.feriados").isArray());
        mvc.perform(post("/api/v1/calendario/cierres/2099-11-19").header("Authorization",token(alumno))
                .contentType("application/json").content("{\"motivo\":\"Cierre local\"}")).andExpect(status().isForbidden());
        mvc.perform(post("/api/v1/calendario/cierres/2099-11-19").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Cierre local\"}")).andExpect(status().isOk());
        assertThat(calendario.esHabil(LocalDate.of(2099,11,19))).isFalse();
        mvc.perform(delete("/api/v1/calendario/cierres/2099-11-19").header("Authorization",token(admin))).andExpect(status().isOk());
        assertThat(calendario.esHabil(LocalDate.of(2099,11,19))).isTrue();
    }
    @Test void noSeCierraUnDiaConDevolucionPendiente() throws Exception {
        prestamo(); em.flush();
        mvc.perform(post("/api/v1/calendario/cierres/2026-11-17").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Cierre local\"}")).andExpect(status().isConflict());
    }
    @Test void retiroOcultaCatalogoSinBorrarHistorial() throws Exception {
        var p=prestamo(); em.flush();
        UUID item=ejemplares.buscarPorId(p.ejemplarId()).orElseThrow().catalogoItemId().value();
        jdbc.update("INSERT INTO catalogo_retiros(catalogo_item_id) VALUES(?)",item);
        mvc.perform(get("/api/v1/catalogo/"+item)).andExpect(status().isOk()).andExpect(jsonPath("$.activo").value(false));
        mvc.perform(post("/api/v1/catalogo/"+item+"/activar").header("Authorization",token(admin))).andExpect(status().isConflict());
        assertThat(prestamos.buscarPorId(p.id())).isPresent();
    }

    @Test void noSePuedeSancionarSinPrestamoNiInspeccion() throws Exception {
        mvc.perform(post("/api/v1/sanciones").header("Authorization",token(admin))
                .contentType("application/json").content(alta())).andExpect(status().isBadRequest());
        var p=prestamo();
        mvc.perform(post("/api/v1/sanciones").header("Authorization",token(admin)).contentType("application/json")
                .content(alta().replace("\"motivo\"", "\"prestamoId\":\""+p.id().value()+"\",\"motivo\"")))
                .andExpect(status().isConflict());
        assertThat(sanciones.listarPorUsuario(alumno.id())).isEmpty();
    }

    @Test void reporteYSancionIncluyenPrestamoEInspeccion() throws Exception {
        crear();
        mvc.perform(get("/api/v1/sanciones").header("Authorization",token(alumno)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].prestamo.prestatario").value(alumno.nombreCompleto().value()))
                .andExpect(jsonPath("$[0].prestamo.barcode").isNotEmpty())
                .andExpect(jsonPath("$[0].prestamo.inspeccion.observaciones").value("Devolucion evaluada"));
        mvc.perform(get("/api/v1/reportes/usuarios/"+alumno.id().value()).header("Authorization",token(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.sanciones[0].prestamo.titulo").isNotEmpty());
    }

    @Test void auditoriaEsPrivadaYCorrelacionaOperacionConEventosSinCredenciales() throws Exception {
        var p=prestamo();
        var respuesta=mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion")
                .header("Authorization",token(admin)).contentType("application/json")
                .content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false}"))
                .andExpect(status().isOk()).andExpect(header().exists("X-Operacion-Id")).andReturn().getResponse();
        var correlacion=respuesta.getHeader("X-Operacion-Id");
        mvc.perform(get("/api/v1/auditoria").header("Authorization",token(alumno))).andExpect(status().isForbidden());
        String cuerpo=mvc.perform(get("/api/v1/auditoria").param("referencia",correlacion).header("Authorization",token(admin)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(cuerpo).contains("OPERACION","EVENTO",admin.id().value().toString(),p.id().value().toString())
                .doesNotContain(token(admin),"password","Authorization");
        mvc.perform(get("/api/v1/auditoria").header("Authorization",token(admin)).param("pagina","-1"))
                .andExpect(status().isBadRequest());
    }

    @Test void historialDeDevolucionesConservaLaInspeccionYExigePersonal() throws Exception {
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion").header("Authorization",token(admin))
                .contentType("application/json").content("{\"estadoFisico\":\"DISPONIBLE\",\"accesoriosFaltantes\":false}"))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/prestamos/devoluciones").header("Authorization",token(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value(p.id().value().toString()))
                .andExpect(jsonPath("$[0].inspeccion.recibidoPor").value(admin.nombreCompleto().value()));
        mvc.perform(get("/api/v1/prestamos/devoluciones").header("Authorization",token(alumno)))
                .andExpect(status().isForbidden());
    }

    @Test void revocarPermiteSolicitarYAprobarOtraReserva() throws Exception {
        String id=crear();
        mvc.perform(post("/api/v1/sanciones/"+id+"/revocar").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Se deja sin efecto\"}")).andExpect(status().isOk());
        var p=prestamos.listarPorPrestatario(alumno.id()).get(0);
        var item=ejemplares.buscarPorId(p.ejemplarId()).orElseThrow().catalogoItemId();
        var r=solicitarReserva.ejecutar(new com.biblioteca.reservations.application.command.SolicitarReservaCommand(
                alumno.id(),item,LugarUso.EN_CAMPUS,ahora.plusSeconds(3600),ahora.plusSeconds(7200)));
        assertThat(aprobarReserva.ejecutar(new com.biblioteca.reservations.application.command.AceptarReservaCommand(
                admin.id(),r.id())).estado()).isEqualTo(com.biblioteca.reservations.domain.model.EstadoReserva.APROBADA);
    }

    @Test void unRollbackNoDejaEventosDeAuditoriaConfirmados() {
        var referencia=new com.biblioteca.reservations.domain.vo.ReservaId(UUID.randomUUID());
        var tx=new org.springframework.transaction.support.TransactionTemplate(transacciones);
        tx.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        assertThatThrownBy(() -> tx.execute(status -> {
            eventos.publicar(new com.biblioteca.reservations.domain.event.ReservaExpiradaEvent(
                    referencia,new com.biblioteca.inventory.domain.vo.EjemplarId(UUID.randomUUID()),ahora));
            throw new IllegalStateException("Cancelar la transaccion");
        })).isInstanceOf(IllegalStateException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM auditoria WHERE detalle LIKE ?",Long.class,
                "%"+referencia.value()+"%")).isZero();
    }

    @Test void corregirRevocadaNoReactivaYReactivarExigeDecisionExplicita() throws Exception {
        String id=crear();
        mvc.perform(post("/api/v1/sanciones/"+id+"/revocar").header("Authorization",token(admin))
                .contentType("application/json").content("{\"motivo\":\"Se deja sin efecto\"}")).andExpect(status().isOk());
        mvc.perform(patch("/api/v1/sanciones/"+id).header("Authorization",token(admin)).contentType("application/json").content("""
                {"motivo":"DANO","diasSuspension":0,"multa":0,"observaciones":"Daño corregido, sin deuda","justificacion":"Revisión de evidencia"}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("ANULADA"))
                .andExpect(jsonPath("$.vigente").value(false));
        mvc.perform(patch("/api/v1/sanciones/"+id).header("Authorization",token(admin)).contentType("application/json").content("""
                {"motivo":"DANO","diasSuspension":2,"multa":10,"observaciones":"Daño confirmado","justificacion":"Corrección"}
                """)).andExpect(status().isConflict());
        when(clock.instant()).thenReturn(ahora.plusSeconds(86400));
        mvc.perform(patch("/api/v1/sanciones/"+id).header("Authorization",token(admin)).contentType("application/json").content("""
                {"motivo":"DANO","diasSuspension":2,"multa":10,"observaciones":"Daño confirmado","justificacion":"Nueva evidencia revisada","reactivar":true}
                """)).andExpect(status().isOk()).andExpect(jsonPath("$.estado").value("ACTIVA"))
                .andExpect(jsonPath("$.fechaInicio").value("2026-11-18")).andExpect(jsonPath("$.vigente").value(true));
        mvc.perform(get("/api/v1/sanciones/"+id+"/historial").header("Authorization",token(admin)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].accion").value("REACTIVAR"))
                .andExpect(jsonPath("$[0].responsable").value(admin.nombreCompleto().value()))
                .andExpect(jsonPath("$[0].correlacion").isNotEmpty());
    }

    @Test void advertenciaCeroNoBloqueaYSeConsultaEnHistorial() throws Exception {
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion").header("Authorization",token(admin))
                .contentType("application/json").content("""
                {"estadoFisico":"DANADO","accesoriosFaltantes":false,"observaciones":"Daño superficial documentado",
                 "sancion":{"motivo":"DANO","diasSuspension":0,"multa":0,"observaciones":"Advertencia sin bloqueo"}}
                """)).andExpect(status().isOk());
        assertThat(sanciones.existeActivaPara(alumno.id(),LocalDate.of(2026,11,17))).isFalse();
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(admin)).param("vista","HISTORIAL"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.activas").value(0))
                .andExpect(jsonPath("$.registros[0].vigente").value(false));
    }

    @Test void bandejaBuscaEnServidorYProtegeDatosAjenos() throws Exception {
        String id=crear();
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(admin)).param("busqueda","Clean"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(admin)).param("busqueda","%"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(admin)).param("pagina","-1"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/sanciones/"+id+"/historial").header("Authorization",token(alumno)))
                .andExpect(status().isOk());
        var ajeno=usuarios.guardar(Fixtures.docenteValidado());
        mvc.perform(get("/api/v1/sanciones/"+id).header("Authorization",token(ajeno))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/sanciones/"+id+"/historial").header("Authorization",token(ajeno))).andExpect(status().isForbidden());
        mvc.perform(patch("/api/v1/sanciones/"+id).header("Authorization",token(ajeno)).contentType("application/json").content("""
                {"motivo":"DANO","diasSuspension":0,"multa":0,"observaciones":"Intento sin permiso","justificacion":"No autorizado"}
                """)).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(ajeno)).param("usuarioId",alumno.id().value().toString()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(ajeno)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
    }

    @Test void bandejaPaginaSinCargarTodoElHistorial() throws Exception {
        for (int n=0;n<23;n++) {
            sanciones.guardar(com.biblioteca.penalties.domain.model.Sancion.manual(SancionId.nuevo(),alumno.id(),null,
                    com.biblioteca.penalties.domain.model.MotivoSancion.DANO,1,
                    com.biblioteca.penalties.domain.vo.MontoMulta.deSoles(java.math.BigDecimal.ZERO),
                    LocalDate.of(2026,11,17),"Registro histórico "+n));
        }
        em.flush();
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(alumno)).param("vista","TODAS"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(23)).andExpect(jsonPath("$.registros.length()").value(20));
        mvc.perform(get("/api/v1/sanciones/bandeja").header("Authorization",token(alumno)).param("vista","TODAS").param("pagina","1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.registros.length()").value(3)).andExpect(jsonPath("$.total").value(23));
    }

    @Test void avisosFiltranEnServidorSinMostrarIdentificadoresEnMensajes() throws Exception {
        var p=prestamo();
        mvc.perform(post("/api/v1/prestamos/"+p.id().value()+"/inspeccion-devolucion").header("Authorization",token(admin))
                .contentType("application/json").content("{\"estadoFisico\":\"DANADO\",\"accesoriosFaltantes\":false,\"observaciones\":\"Daño en una página\"}"))
                .andExpect(status().isOk());
        var cuerpo=mvc.perform(get("/api/v1/avisos").header("Authorization",token(admin)).param("categoria","SANCION").param("soloNoLeidos","true"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1)).andReturn().getResponse().getContentAsString();
        assertThat(json.readTree(cuerpo).get("avisos").get(0).get("mensaje").asText()).contains("devolución","Clean Code")
                .doesNotContain(p.id().value().toString(),"false","DISPONIBLE");
        mvc.perform(get("/api/v1/avisos").header("Authorization",token(admin)).param("categoria","CUENTA"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/prestamos/"+p.id().value()+"/detalle").header("Authorization",token(alumno)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.inspeccion.observaciones").value("Daño en una página"));
    }
}
