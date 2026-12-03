package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.circulation.application.usecase.ConsultarHistorialUseCase.Movimiento;
import com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.infrastructure.security.AccesoHistorial;
import com.biblioteca.shared.domain.DomainException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.sql.Timestamp;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/** Lectura paginada: primero filtra en SQL, despues construye solo la pagina solicitada. */
@RestController
@RequestMapping("/api/v1/prestamos/bandeja")
public class BandejaPrestamosController {
    private final JdbcTemplate jdbc;
    private final AccesoHistorial acceso;
    private final DetallePrestamoUseCase detalles;
    private final Clock clock;

    public BandejaPrestamosController(JdbcTemplate jdbc, AccesoHistorial acceso,
                                      DetallePrestamoUseCase detalles, Clock clock) {
        this.jdbc = jdbc; this.acceso = acceso; this.detalles = detalles; this.clock = clock;
    }

    public record Bandeja(List<Movimiento> registros, long total, int pagina, int tamano) { }

    @GetMapping
    @Transactional(readOnly = true)
    public Bandeja consultar(@RequestHeader(value = "Authorization", required = false) String token,
            @RequestParam(defaultValue = "TODOS") String vista,
            @RequestParam(defaultValue = "") String estado,
            @RequestParam(defaultValue = "") String modalidad,
            @RequestParam(defaultValue = "") String busqueda,
            @RequestParam(defaultValue = "0") int pagina,
            @RequestParam(defaultValue = "10") int tamano) {
        var actor = acceso.actor(token);
        if (!Set.of("TODOS", "ACTIVOS", "DEVUELTOS", "POR_INSPECCIONAR").contains(vista)
                || !Set.of("", "ACTIVO", "VENCIDO", "DEVUELTO", "PERDIDO").contains(estado)
                || !Set.of("", "EN_CAMPUS", "DOMICILIO").contains(modalidad))
            throw new DomainException("FILTRO_INVALIDO", "Selecciona una vista, estado y modalidad validos");
        if (pagina < 0 || pagina > 100000 || tamano < 1 || tamano > 50)
            throw new DomainException("PAGINACION_INVALIDA", "Pagina o tamano invalidos");
        if (busqueda.length() > 120)
            throw new DomainException("BUSQUEDA_INVALIDA", "La busqueda admite hasta 120 caracteres");

        var condiciones = new ArrayList<String>();
        var args = new ArrayList<Object>();
        if (!acceso.puedeVerPrestamos(actor)) {
            condiciones.add("p.prestatario_id = ?"); args.add(actor.id().value());
        }
        switch (vista) {
            case "ACTIVOS" -> condiciones.add("p.estado = 'ACTIVO'");
            case "DEVUELTOS" -> condiciones.add("p.estado = 'DEVUELTO'");
            case "POR_INSPECCIONAR" -> condiciones.add("p.estado = 'DEVUELTO' AND p.fecha_hora_devolucion IS NOT NULL AND i.prestamo_id IS NULL");
            default -> { }
        }
        if ("VENCIDO".equals(estado)) {
            condiciones.add("p.estado = 'ACTIVO' AND p.fecha_hora_vencimiento < ?");
            args.add(Timestamp.from(clock.instant()));
        } else if ("ACTIVO".equals(estado)) {
            condiciones.add("p.estado = 'ACTIVO' AND p.fecha_hora_vencimiento >= ?");
            args.add(Timestamp.from(clock.instant()));
        } else if (!estado.isBlank()) {
            condiciones.add("p.estado = ?"); args.add(estado);
        }
        if (!modalidad.isBlank()) {
            condiciones.add("p.lugar_uso = ?"); args.add(modalidad);
        }
        if (!busqueda.isBlank()) {
            condiciones.add("LOWER(CONCAT(c.titulo, ' ', e.barcode, ' ', u.nombre_completo, ' ', u.email, ' ', COALESCE(u.codigo_institucional, ''))) LIKE ? ESCAPE '!'");
            args.add("%" + busqueda.trim().toLowerCase(java.util.Locale.ROOT)
                    .replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%");
        }
        String base = """
                FROM prestamos p
                JOIN ejemplares e ON e.id = p.ejemplar_id
                JOIN catalogo_items c ON c.id = e.catalogo_item_id
                JOIN usuarios u ON u.id = p.prestatario_id
                LEFT JOIN inspecciones_devolucion i ON i.prestamo_id = p.id
                """ + (condiciones.isEmpty() ? "" : " WHERE " + String.join(" AND ", condiciones));
        long total = jdbc.queryForObject("SELECT COUNT(*) " + base, Long.class, args.toArray());
        args.add(tamano); args.add((long) pagina * tamano);
        var ids = jdbc.query("SELECT p.id " + base + " ORDER BY p.fecha_hora_entrega DESC, p.id DESC LIMIT ? OFFSET ?",
                (r, n) -> r.getObject("id", UUID.class), args.toArray());
        return new Bandeja(ids.stream().map(id -> detalles.consultar(new PrestamoId(id))).toList(), total, pagina, tamano);
    }
}
