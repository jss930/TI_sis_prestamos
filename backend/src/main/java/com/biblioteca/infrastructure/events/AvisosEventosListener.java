package com.biblioteca.infrastructure.events;

import com.biblioteca.identity.domain.event.*;
import com.biblioteca.reservations.domain.event.*;
import com.biblioteca.circulation.domain.event.*;
import com.biblioteca.reservations.domain.repository.ReservaRepository;
import com.biblioteca.reservations.domain.vo.ReservaId;
import com.biblioteca.shared.domain.DomainEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@Component
public class AvisosEventosListener {
    private final AvisosService avisos;
    private final ReservaRepository reservas;
    public AvisosEventosListener(AvisosService avisos, ReservaRepository reservas) { this.avisos=avisos; this.reservas=reservas; }

    @EventListener
    public void recibir(DomainEvent e) {
        if (e instanceof UsuarioProvisionalRegistradoEvent v) {
            avisos.personal(v.usuarioId(), "registro:"+v.usuarioId().value(), "CUENTA", "Tu cuenta está pendiente de validación.", "/mi-cuenta");
            avisos.administracion("revision:"+v.usuarioId().value(), "CUENTA", "Hay una nueva cuenta pendiente de revisión.", "/personas?usuario="+v.usuarioId().value());
        } else if (e instanceof UsuarioValidadoEvent v) {
            avisos.personal(v.usuarioId(), "validacion:"+v.usuarioId().value(), "CUENTA", "Tu cuenta fue validada. Ya puedes reservar.", "/mi-cuenta");
        } else if (e instanceof UsuarioSuspendidoEvent v) {
            avisos.personal(v.usuarioId(), "suspension:"+v.usuarioId().value()+":"+v.occurredOn(), "CUENTA", "Tu cuenta fue suspendida. Revisa el motivo en Mi cuenta.", "/mi-cuenta");
        } else if (e instanceof UsuarioReactivadoEvent v) {
            avisos.personal(v.usuarioId(), "reactivacion:"+v.usuarioId().value()+":"+v.occurredOn(), "CUENTA", "Tu cuenta fue reactivada.", "/mi-cuenta");
        } else if (e instanceof PermisoOtorgadoEvent v) {
            avisos.personal(v.usuarioId(), "permiso:"+v.usuarioId().value()+":"+v.occurredOn(), "CUENTA", "Se actualizaron tus permisos de operación.", "/mi-cuenta");
        } else if (e instanceof ReservaSolicitadaEvent v) {
            reserva(v.reservaId(), "SOLICITADA", "Tu reserva fue recibida y está pendiente de aprobación.");
            avisos.administracion("reserva-pendiente:"+v.reservaId().value(), "RESERVA", "Hay una reserva pendiente de decisión.", "/reservas?reserva="+v.reservaId().value());
        } else if (e instanceof ReservaAprobadaEvent v) {
            reserva(v.reservaId(), "APROBADA", "Tu reserva fue aprobada. Recoge el bien en el horario indicado.");
        } else if (e instanceof ReservaDenegadaEvent v) {
            reserva(v.reservaId(), "DENEGADA", "Tu reserva fue denegada. Consulta el motivo en Mi actividad.");
        } else if (e instanceof ReservaCanceladaEvent v) {
            reserva(v.reservaId(), "CANCELADA", "Tu reserva fue cancelada.");
            avisos.administracion("cancelacion:"+v.reservaId().value(), "RESERVA", "Una reserva fue cancelada por su titular.", "/reservas?reserva="+v.reservaId().value());
        } else if (e instanceof ReservaExpiradaEvent v) {
            reserva(v.reservaId(), "EXPIRADA", "Tu reserva expiró por falta de recogida. No genera sanción.");
        } else if (e instanceof ReservaAceptadaEvent v) {
            reserva(v.reservaId(), "ATENDIDA", "Se registró la entrega de tu reserva.");
        } else if (e instanceof PrestamoRegistradoEvent v) {
            avisos.personal(v.prestatarioId(), "prestamo:"+v.prestamoId().value(), "PRESTAMO", "Tu préstamo fue registrado. Consulta su vencimiento.", "/prestamos/"+v.prestamoId().value());
        } else if (e instanceof PrestamoDevueltoEvent v) {
            avisos.personal(v.prestatarioId(), "devolucion:"+v.prestamoId().value(), "PRESTAMO", "Se registró la devolución de tu préstamo. Puedes consultar la inspección.", "/prestamos/"+v.prestamoId().value());
        }
    }
    private void reserva(ReservaId id, String estado, String mensaje) {
        reservas.buscarPorId(id).ifPresent(r -> avisos.personal(r.prestatarioId(), "reserva:"+id.value()+":"+estado,
                "RESERVA", mensaje, "/mi-actividad?tab=reservas&reserva="+id.value()));
    }
}
