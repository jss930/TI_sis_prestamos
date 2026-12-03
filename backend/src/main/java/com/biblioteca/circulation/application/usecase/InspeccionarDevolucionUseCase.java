package com.biblioteca.circulation.application.usecase;

import com.biblioteca.circulation.application.command.RegistrarDevolucionCommand;
import com.biblioteca.circulation.domain.model.InspeccionDevolucion;
import com.biblioteca.circulation.domain.model.EstadoPrestamo;
import com.biblioteca.circulation.domain.repository.InspeccionDevolucionRepository;
import com.biblioteca.circulation.domain.repository.PrestamoRepository;
import com.biblioteca.circulation.domain.vo.PrestamoId;
import com.biblioteca.identity.domain.repository.UsuarioRepository;
import com.biblioteca.identity.domain.vo.UsuarioId;
import com.biblioteca.inventory.domain.model.EstadoFisico;
import com.biblioteca.shared.domain.BusinessRuleException;
import com.biblioteca.shared.domain.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.util.List;

@Service
@Transactional
public class InspeccionarDevolucionUseCase {
    private final UsuarioRepository usuarios;
    private final PrestamoRepository prestamos;
    private final RegistrarDevolucionUseCase devolver;
    private final InspeccionDevolucionRepository inspecciones;
    private final Clock clock;
    private com.biblioteca.circulation.application.port.IncidenciasDevolucionPort incidencias;
    @org.springframework.beans.factory.annotation.Autowired
    public void configurarIncidencias(com.biblioteca.circulation.application.port.IncidenciasDevolucionPort incidencias) {
        this.incidencias = incidencias;
    }

    public InspeccionarDevolucionUseCase(UsuarioRepository usuarios, PrestamoRepository prestamos,
            RegistrarDevolucionUseCase devolver, InspeccionDevolucionRepository inspecciones, Clock clock) {
        this.usuarios = usuarios;
        this.prestamos = prestamos;
        this.devolver = devolver;
        this.inspecciones = inspecciones;
        this.clock = clock;
    }

    public InspeccionDevolucion registrar(UsuarioId operadorId, PrestamoId prestamoId,
            EstadoFisico estadoFisico, boolean accesoriosFaltantes, String observaciones) {
        exigirOperador(operadorId);
        // Serializa las recepciones del mismo prestamo; devolucion y auditoria son atomicas.
        var prestamo = prestamos.buscarPorIdParaActualizar(prestamoId)
                .orElseThrow(() -> new NotFoundException("Prestamo", prestamoId.value()));
        if (inspecciones.buscarPorPrestamo(prestamoId).isPresent())
            throw new BusinessRuleException("INSPECCION_YA_REGISTRADA", "La inspeccion ya esta registrada");
        boolean pendiente = prestamo.estado() == EstadoPrestamo.DEVUELTO && prestamo.fechaHoraDevolucion() != null;
        if (prestamo.estado() != EstadoPrestamo.ACTIVO && !pendiente)
            throw new BusinessRuleException("PRESTAMO_NO_ACTIVO", "Este prestamo no admite una inspeccion de devolucion");
        InspeccionDevolucion inspeccion = new InspeccionDevolucion(prestamoId.value(),
                operadorId.value(), estadoFisico, accesoriosFaltantes, observaciones, clock.instant());
        // Completar evidencia historica no vuelve a cerrar el prestamo ni altera una copia ya reutilizada.
        if (!pendiente) devolver.ejecutar(new RegistrarDevolucionCommand(prestamoId, inspeccion.estadoResultante()));
        inspecciones.guardar(inspeccion);
        var recepcion = pendiente ? prestamo.fechaHoraDevolucion() : clock.instant();
        int dias = com.biblioteca.penalties.domain.policy.SugerenciaRetraso.dias(prestamo.fechaHoraVencimiento(), recepcion);
        if (incidencias != null && (dias > 0 || estadoFisico != EstadoFisico.DISPONIBLE || accesoriosFaltantes)) {
            String detalle = observaciones == null ? "" : observaciones;
            String estado = switch (estadoFisico) {
                case DANADO -> "Bien devuelto con daños";
                case PERDIDO -> "Pérdida del bien";
                default -> "Bien recibido en buen estado";
            };
            incidencias.registrar(prestamoId, operadorId, estado
                    + (accesoriosFaltantes ? ". Se reportaron accesorios faltantes" : "")
                    + (dias > 0 ? ". Devolución fuera de plazo" : "")
                    + ". " + detalle.substring(0, Math.min(500, detalle.length())));
        }
        return inspeccion;
    }

    @Transactional(readOnly = true)
    public List<InspeccionDevolucion> listar(UsuarioId operadorId) {
        exigirOperador(operadorId);
        return inspecciones.listar();
    }

    private void exigirOperador(UsuarioId id) {
        var usuario = usuarios.buscarPorId(id)
                .orElseThrow(() -> new NotFoundException("Usuario", id.value()));
        if (!usuario.puedeRegistrarDevolucion()) {
            throw new BusinessRuleException("OPERADOR_NO_HABILITADO",
                    "Se requiere una cuenta validada con permiso REGISTRAR_DEVOLUCION");
        }
    }
}
