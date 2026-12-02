package com.biblioteca.infrastructure.events;

import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.shared.application.port.AvisosPort;
import jakarta.persistence.EntityManager;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class AvisosService implements AvisosPort {
    private final JdbcTemplate jdbc;
    private final UsuarioRepository usuarios;
    private final EntityManager em;
    private final Clock clock;
    public AvisosService(JdbcTemplate jdbc, UsuarioRepository usuarios, EntityManager em, Clock clock) {
        this.jdbc=jdbc; this.usuarios=usuarios; this.em=em; this.clock=clock;
    }
    public record Aviso(UUID id, String categoria, String mensaje, String ruta, boolean leido, Instant fecha) { }
    public void personal(UsuarioId usuario, String clave, String categoria, String mensaje, String ruta) {
        em.flush();
        // El bloqueo del destinatario hace idempotente la insercion tambien entre procesos.
        jdbc.queryForList("SELECT id FROM usuarios WHERE id=? FOR UPDATE", usuario.value());
        jdbc.update("""
                INSERT INTO avisos(id,usuario_id,clave,categoria,mensaje,ruta,leido,fecha)
                SELECT ?,?,?,?,?,?,FALSE,? WHERE NOT EXISTS
                  (SELECT 1 FROM avisos WHERE usuario_id=? AND clave=?)
                """, UUID.randomUUID(), usuario.value(), clave, categoria, mensaje, ruta,
                Timestamp.from(clock.instant()), usuario.value(), clave);
    }
    public void administracion(String clave, String categoria, String mensaje, String ruta) {
        usuarios.listarTodos().stream().filter(u -> switch (categoria) {
            case "SANCION" -> u.puedeGestionarSanciones();
            case "CUENTA" -> u.puedeAdministrarSistema() || u.puedeValidarProvisionales();
            case "PRESTAMO" -> u.puedeAdministrarSistema() || u.puedeOperarVentanilla() || u.puedeRegistrarDevolucion();
            default -> u.puedeAdministrarSistema();
        }).forEach(u -> personal(u.id(), clave, categoria, mensaje, ruta));
    }
    @Transactional(readOnly=true)
    public List<Aviso> listar(UsuarioId usuario, int pagina, int tamano) {
        return listar(usuario,pagina,tamano,"",false);
    }
    public List<Aviso> listar(UsuarioId usuario, int pagina, int tamano, String categoria, boolean noLeidos) {
        return jdbc.query("""
                SELECT * FROM avisos WHERE usuario_id=? AND (?='' OR categoria=?) AND (?=FALSE OR leido=FALSE)
                ORDER BY fecha DESC,id LIMIT ? OFFSET ?
                """, (r,n) -> new Aviso(r.getObject("id", UUID.class), r.getString("categoria"),
                r.getString("mensaje"), r.getString("ruta"), r.getBoolean("leido"),
                r.getTimestamp("fecha").toInstant()), usuario.value(), categoria,categoria,noLeidos,tamano, (long) pagina*tamano);
    }
    public long total(UsuarioId usuario,String categoria,boolean noLeidos) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM avisos WHERE usuario_id=? AND (?='' OR categoria=?) AND (?=FALSE OR leido=FALSE)",
                Long.class,usuario.value(),categoria,categoria,noLeidos);
    }
    @Transactional(readOnly=true)
    public long noLeidos(UsuarioId usuario) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM avisos WHERE usuario_id=? AND leido=FALSE", Long.class, usuario.value());
    }
    public void leer(UsuarioId usuario, UUID id) {
        if (id == null) jdbc.update("UPDATE avisos SET leido=TRUE WHERE usuario_id=?", usuario.value());
        else if (jdbc.update("UPDATE avisos SET leido=TRUE WHERE id=? AND usuario_id=?", id, usuario.value()) == 0)
            throw new com.biblioteca.shared.domain.NotFoundException("Aviso", id);
    }
}
