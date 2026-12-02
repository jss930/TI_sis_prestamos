package com.biblioteca.infrastructure.web.rest;

import com.biblioteca.infrastructure.events.AvisosService;
import com.biblioteca.infrastructure.security.UsuarioAutenticado;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/avisos")
public class AvisoController {
    private final AvisosService avisos;
    private final UsuarioAutenticado autenticado;
    public AvisoController(AvisosService avisos, UsuarioAutenticado autenticado) { this.avisos=avisos; this.autenticado=autenticado; }
    public record Bandeja(List<AvisosService.Aviso> avisos, long noLeidos, long total) { }
    @GetMapping
    public Bandeja listar(@RequestHeader(value="Authorization", required=false) String token,
                            @RequestParam(defaultValue="0") int pagina,
                            @RequestParam(defaultValue="") String categoria,
                            @RequestParam(defaultValue="false") boolean soloNoLeidos) {
        var actor = autenticado.exigir(token);
        if (pagina < 0 || pagina > 100000 || !java.util.Set.of("","CUENTA","RESERVA","PRESTAMO","SANCION").contains(categoria))
            throw new com.biblioteca.shared.domain.DomainException("PAGINA_INVALIDA", "Revisa los filtros de avisos");
        return new Bandeja(avisos.listar(actor,pagina,20,categoria,soloNoLeidos), avisos.noLeidos(actor),avisos.total(actor,categoria,soloNoLeidos));
    }
    @PostMapping("/{id}/leer")
    public void leer(@RequestHeader(value="Authorization", required=false) String token, @PathVariable UUID id) {
        avisos.leer(autenticado.exigir(token), id);
    }
    @PostMapping("/leer-todos")
    public void todos(@RequestHeader(value="Authorization", required=false) String token) {
        avisos.leer(autenticado.exigir(token), null);
    }
}
