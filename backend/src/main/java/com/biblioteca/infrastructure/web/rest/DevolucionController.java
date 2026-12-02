package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.circulation.application.usecase.ConsultarHistorialUseCase.Movimiento;
import com.biblioteca.circulation.application.usecase.DetallePrestamoUseCase;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.infrastructure.security.AccesoHistorial;
import com.biblioteca.shared.domain.DomainException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/prestamos/devoluciones")
public class DevolucionController {
    private final JdbcTemplate jdbc;
    private final AccesoHistorial acceso;
    private final DetallePrestamoUseCase detalles;
    public DevolucionController(JdbcTemplate jdbc, AccesoHistorial acceso, DetallePrestamoUseCase detalles) {
        this.jdbc=jdbc; this.acceso=acceso; this.detalles=detalles;
    }
    @GetMapping
    public List<Movimiento> listar(@RequestHeader(value="Authorization", required=false) String token,
            @RequestParam(defaultValue="0") int pagina) {
        if (!acceso.puedeVerPrestamos(acceso.actor(token))) acceso.prohibido();
        if (pagina < 0 || pagina > 100000) throw new DomainException("PAGINACION_INVALIDA","Pagina invalida");
        return jdbc.query("""
                SELECT id FROM prestamos WHERE fecha_hora_devolucion IS NOT NULL
                ORDER BY fecha_hora_devolucion DESC,id DESC LIMIT 20 OFFSET ?
                """, (r,n) -> r.getObject("id",UUID.class), pagina*20).stream()
                .map(id -> detalles.consultar(new PrestamoId(id))).toList();
    }
}
