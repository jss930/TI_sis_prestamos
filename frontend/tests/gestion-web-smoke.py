"""Prueba de interfaz con API simulada.

Requiere Python + Playwright Chromium y el frontend servido (BASE_URL opcional).
La persistencia real y los permisos se prueban en GestionInventarioCalendarioTest.
"""
import json
import os
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:4182")
A = "11111111-1111-4111-8111-111111111111"
U = "22222222-2222-4222-8222-222222222222"
I = "33333333-3333-4333-8333-333333333333"
E = "44444444-4444-4444-8444-444444444444"
P = "55555555-5555-4555-8555-555555555555"
R = "66666666-6666-4666-8666-666666666666"
PI = "77777777-7777-4777-8777-777777777777"
PD = "88888888-8888-4888-8888-888888888888"
permisos = ["ADMINISTRAR_SISTEMA", "GESTIONAR_CATALOGO", "GESTIONAR_USUARIOS",
            "GESTIONAR_SANCIONES", "REGISTRAR_PRESTAMO", "REGISTRAR_DEVOLUCION"]
usuarios = [
    dict(id=A, nombreCompleto="Elena Bibliotecaria", email="elena@example.test",
         estado="VALIDADO", perfil="ADMINISTRATIVO", permisos=permisos, rolAcceso="ADMINISTRADOR"),
    dict(id=U, nombreCompleto="Luis Quispe", email="luis@example.test", estado="VALIDADO",
         perfil="ALUMNO", permisos=[], rolAcceso="ESTUDIANTE", codigoInstitucional="20261234"),
]
item = dict(id=I, titulo="Clean Code", tipo="LIBRO", activo=True,
            detalle=dict(autor="Robert Martin", editorial="Pearson", anioPublicacion=2008))
copias = [dict(id=E, catalogoItemId=I, barcode="LIB-001", estadoFisico="DISPONIBLE",
               sala="Sala general", estante="A-1", notas=None)]
for n, estado in enumerate(["PRESTADO", "RESERVADO"], 2):
    copias.append(dict(copias[0], id=f"44444444-4444-4444-8444-{n:012d}",
                       barcode=f"LIB-00{n}", estadoFisico=estado))
prestamo = dict(id=P, operadorId=A, prestatarioId=U, ejemplarId=copias[1]["id"],
                fechaInicio="2026-12-02", fechaVencimiento="2026-12-03",
                fechaHoraEntrega="2026-12-02T15:00:00Z", fechaHoraVencimiento="2026-12-03T15:00:00Z",
                fechaDevolucion=None, fechaHoraDevolucion=None, lugarUso="DOMICILIO",
                estado="ACTIVO", renovaciones=0, vencido=False, diasRetraso=0)
detalle = dict(id=P, prestatarioId=U, ejemplarId=copias[1]["id"], prestatario="Luis Quispe",
               operador="Elena Bibliotecaria", titulo="Clean Code", barcode="LIB-002",
               lugarUso="DOMICILIO", estado="ACTIVO", entrega=prestamo["fechaHoraEntrega"],
               vencimiento=prestamo["fechaHoraVencimiento"], devolucion=None, renovaciones=0,
               vencido=False, devolucionTardia=False, inspeccion=None)
pendiente = dict(detalle, id=PI, barcode="HIST-001", titulo="Recurso pendiente", prestatario="LUIS QUISPE", lugarUso="EN_CAMPUS",
                 estado="DEVUELTO", entrega="2026-12-01T15:00:00Z", devolucion="2026-12-01T17:00:00Z")
inspeccionado = dict(detalle, id=PD, barcode="HIST-002", titulo="Recurso inspeccionado", estado="DEVUELTO",
                    entrega="2026-11-30T15:00:00Z", devolucion="2026-12-01T17:00:00Z",
                    inspeccion=dict(recibidoPor="Elena Bibliotecaria", estadoFisico="DISPONIBLE",
                                    accesoriosFaltantes=False, observaciones="En buen estado.", fecha="2026-12-01T17:00:00Z"))
movimientos = [detalle, pendiente, inspeccionado]
reserva = dict(id=R, prestatarioId=U, catalogoItemId=I, lugarUso="EN_CAMPUS",
               estado="SOLICITADA", fechaAlta="2026-12-02T15:00:00Z",
               inicioReserva="2026-12-03T15:00:00Z", finReserva="2026-12-03T17:00:00Z",
               ejemplarId=None, prestamoId=None, motivo=None)
reporte = dict(pagina=0, tamano=10, totalPrestamos=1, totalReservas=0, totalSanciones=0,
               hayMas=False, busqueda="", usuario=None, ejemplar=None, generadoEn="2026-12-02T15:00:00Z",
               desde=None, hasta=None, estado=None, prestamos=[detalle], reservas=[], sanciones=[],
               resumen=dict(totalPrestamos=1, activos=1, vencidos=0, devolucionesTardias=0, sancionesActivas=0))
cierres = {}
peticiones = []


def responder(route):
    req = route.request
    parsed = urlparse(req.url)
    path = parsed.path.removeprefix("/api/v1")
    query = parse_qs(parsed.query)
    peticiones.append((req.method, path))
    if path == "/usuarios":
        datos = usuarios
    elif path == "/catalogo":
        datos = [item]
    elif path == f"/catalogo/{I}/titulo":
        item["titulo"] = req.post_data_json["titulo"]
        datos = item
    elif path == "/inventario/ejemplares":
        datos = copias
    elif path.startswith(f"/inventario/ejemplares/{E}/"):
        body = req.post_data_json
        copias[0].update(estadoFisico="BAJA" if path.endswith("/baja") else body["estadoFisico"], notas=body["motivo"])
        datos = copias[0]
    elif path.startswith("/calendario/cierres/"):
        fecha = path.rsplit("/", 1)[1]
        if req.method == "DELETE":
            cierres.pop(fecha, None)
        else:
            cierres[fecha] = req.post_data_json["motivo"]
        return route.fulfill(status=200, body="")
    elif path == "/calendario":
        anio = query.get("anio", ["2026"])[0]
        datos = dict(feriados=[], cierres=[dict(fecha=f, motivo=m) for f, m in cierres.items() if f.startswith(anio)])
    elif path == "/prestamos":
        datos = [prestamo]
    elif path == "/prestamos/bandeja":
        filas = list(movimientos)
        vista = query.get("vista", ["TODOS"])[0]
        if vista == "ACTIVOS": filas = [p for p in filas if p["estado"] == "ACTIVO"]
        if vista == "DEVUELTOS": filas = [p for p in filas if p["estado"] == "DEVUELTO"]
        if vista == "POR_INSPECCIONAR": filas = [p for p in filas if p["estado"] == "DEVUELTO" and p["devolucion"] and not p["inspeccion"]]
        estado = query.get("estado", [""])[0]
        if estado == "VENCIDO": filas = [p for p in filas if p["estado"] == "ACTIVO" and p["vencido"]]
        elif estado: filas = [p for p in filas if p["estado"] == estado]
        modalidad = query.get("modalidad", [""])[0]
        if modalidad: filas = [p for p in filas if p["lugarUso"] == modalidad]
        busqueda = query.get("busqueda", [""])[0].lower()
        filas = [p for p in filas if busqueda in f'{p["prestatario"]} {p["titulo"]} {p["barcode"]}'.lower()]
        filas.sort(key=lambda p: (p["entrega"], p["id"]), reverse=True)
        pagina = int(query.get("pagina", ["0"])[0])
        datos = dict(registros=filas[pagina*10:(pagina+1)*10], total=len(filas), pagina=pagina, tamano=10)
    elif path.startswith("/prestamos/") and path.endswith("/detalle"):
        datos = next(p for p in movimientos if p["id"] == path.split("/")[2])
    elif path.startswith("/prestamos/") and path.endswith("/inspeccion-devolucion"):
        body = req.post_data_json
        p = next(p for p in movimientos if p["id"] == path.split("/")[2])
        p.update(estado="DEVUELTO", devolucion=p["devolucion"] or "2026-12-03T16:00:00Z",
                 inspeccion=dict(body, recibidoPor="Elena Bibliotecaria", fecha="2026-12-03T16:00:00Z"))
        p["devolucionTardia"] = p["devolucion"] > p["vencimiento"]
        datos = dict(body, prestamoId=p["id"], recibidoPorId=A, fecha="2026-12-03T16:00:00Z")
        if p["id"] == P: prestamo.update(estado="DEVUELTO")
    elif path == "/prestamos/devoluciones":
        datos = [detalle] if detalle["devolucion"] else []
    elif path == "/sanciones/bandeja":
        datos = dict(registros=[], total=0, activas=0, historial=0, incidencias=0, pagina=0)
    elif path == "/avisos":
        datos = dict(avisos=[dict(id=R, categoria="RESERVA", mensaje="Hay una reserva pendiente.",
                                 ruta=f"/reservas?reserva={R}", leido=False, fecha="2026-12-02T15:00:00Z")],
                     total=1, noLeidos=3)
    elif path.startswith("/reportes/"):
        datos = reporte
    elif path == "/reservas":
        datos = [reserva]
    else:
        raise AssertionError(f"Petición inesperada: {req.method} {path}")
    route.fulfill(status=200, content_type="application/json", body=json.dumps(datos))


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport=dict(width=1440, height=1000))
    errores = []
    page.on("pageerror", lambda error: errores.append(str(error)))
    page.route("**/api/v1/**", responder)
    sesion = dict(id=A, nombre="Elena Bibliotecaria", email="elena@example.test",
                  publica=False, permisos=permisos, rolAcceso="ADMINISTRADOR")
    page.add_init_script("localStorage.setItem('biblioteca_sesion', " + json.dumps(json.dumps(sesion)) +
                         ");localStorage.setItem('biblioteca_token','prueba');")
    page.goto(BASE)
    nav = page.get_by_role("navigation", name="Navegación principal")
    for nombre in ["Inicio", "Catálogo", "Reservas", "Préstamos", "Sanciones", "Usuarios", "Reportes"]:
        expect(nav.get_by_role("button", name=nombre, exact=True)).to_be_visible()
    expect(nav.get_by_role("button", name="Atención", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Contraer navegación", exact=True).click()
    expect(nav.get_by_role("button", name="Inicio", exact=True)).to_have_attribute("title", "Inicio")
    nav.get_by_role("button", name="Inicio", exact=True).focus()
    page.get_by_role("button", name="Expandir navegación", exact=True).click()
    page.get_by_role("link", name="Ver bienes disponibles").click()
    expect(page).to_have_url(BASE + "/admin/catalogo")
    page.get_by_role("button", name="Gestionar ejemplares de Clean Code").click()
    panel = page.get_by_role("dialog")
    expect(panel).to_be_visible()
    expect(panel.get_by_text("Resuelve el préstamo o la reserva antes de editar esta copia.")).to_have_count(2)
    panel.get_by_role("button", name="Cambiar estado", exact=True).click()
    panel.get_by_label("Motivo del cambio").fill("Deterioro irreparable")
    panel.get_by_role("button", name="Confirmar baja").click()
    expect(panel.get_by_role("status")).to_contain_text("actualizado correctamente")
    expect(panel.get_by_text("Baja", exact=True)).to_be_visible()
    assert copias[0]["estadoFisico"] == "BAJA"
    panel.get_by_role("button", name="Cambiar estado", exact=True).click()
    opciones = panel.get_by_label("Nuevo estado").locator("option").all_text_contents()
    assert not any(text in ("Prestado", "Reservado", "En revisión") for text in opciones)
    panel.get_by_label("Motivo del cambio").fill("Reparación terminada")
    panel.get_by_role("button", name="Guardar estado").click()
    expect(panel.get_by_text("Disponible", exact=True)).to_be_visible()
    assert copias[0]["estadoFisico"] == "DISPONIBLE"
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "gestion-ejemplares-lateral.png"))
    panel.get_by_role("button", name="Ver ejemplares").click()
    expect(page.get_by_role("heading", name="Ejemplares físicos (3)")).to_be_visible()
    expect(page.get_by_label("Título", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Editar título", exact=True).click()
    page.get_by_label("Título", exact=True).fill("Clean Code actualizado")
    page.get_by_role("button", name="Guardar título", exact=True).click()
    expect(page.get_by_role("heading", name="Clean Code actualizado", exact=True)).to_be_visible()
    expect(page.get_by_label("Título", exact=True)).to_have_count(0)
    expect(page).to_have_url(BASE + f"/admin/catalogo/{I}/editar")
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "titulo-edicion-opcional.png"))
    # Volver restaura la selección del catálogo sin perder su contexto.
    page.get_by_role("button", name="Volver", exact=True).click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    page.get_by_role("searchbox", name="Buscar en el catálogo").fill("Clean")
    page.get_by_role("button", name="Ejemplares", exact=True).click()
    page.get_by_role("button", name="Volver", exact=True).click()
    expect(page.get_by_role("searchbox", name="Buscar en el catálogo")).to_have_value("Clean")
    page.goto(BASE + "/personas")
    page.get_by_role("button", name="Ver usuario de Luis Quispe").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    expect(page.get_by_role("dialog").get_by_text("20261234")).to_be_visible()
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "gestion-personas-lateral.png"))
    page.keyboard.press("Escape")
    page.goto(BASE + "/mi-cuenta")
    page.get_by_role("button", name="Administrar calendario").click()
    page.get_by_label("Fecha", exact=True).fill(f"{page.get_by_label('Año', exact=True).input_value()}-12-15")
    page.get_by_label("Motivo", exact=True).fill("Aniversario institucional")
    page.get_by_role("button", name="Añadir cierre").click()
    expect(page.get_by_role("heading", name="Cierres de atención (1)")).to_be_visible()
    page.get_by_role("button", name="Modificar", exact=True).click()
    page.get_by_label("Motivo", exact=True).fill("Mantenimiento")
    page.get_by_role("button", name="Guardar modificación").click()
    expect(page.get_by_text("Mantenimiento", exact=True)).to_be_visible()
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "gestion-calendario.png"))
    page.get_by_role("button", name="Eliminar", exact=True).click()
    page.get_by_role("button", name="Confirmar eliminación").click()
    expect(page.get_by_role("heading", name="Cierres de atención (0)")).to_be_visible()
    assert not cierres
    page.goto(BASE + "/avisos")
    page.get_by_role("button", name="Ver detalle", exact=True).click()
    expect(page.get_by_role("dialog").get_by_role("heading", name="Detalle de reserva")).to_be_visible()
    expect(page.get_by_role("dialog").get_by_text("Luis Quispe", exact=True)).to_be_visible()
    page.keyboard.press("Escape")
    page.goto(BASE + "/prestamos")
    expect(page.get_by_role("columnheader")).to_have_text(["Recurso", "Usuario", "Entrega", "Estado", "Acción"])
    expect(page.get_by_text("Sin inspección registrada", exact=True)).to_have_count(0)
    assert "0 renovaciones" not in page.inner_text("main")
    assert "Lima" not in page.inner_text("main")
    page.get_by_role("button", name="Activos", exact=True).click()
    expect(page.get_by_role("columnheader", name="Devolución", exact=True)).to_be_visible()
    expect(page.get_by_role("columnheader", name="Vencimiento", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Todos", exact=True).click()
    page.get_by_label("Modalidad", exact=True).select_option("DOMICILIO")
    expect(page.get_by_role("row")).to_have_count(3)
    page.get_by_label("Modalidad", exact=True).select_option("")
    page.get_by_role("searchbox", name="Buscar préstamo").fill("Luis")
    page.get_by_role("link", name="Ver detalle", exact=True).first.click()
    expect(page).to_have_url(BASE + f"/prestamos/{P}")
    expect(page.get_by_role("heading", name="Un préstamo, toda su historia")).to_be_visible()
    expect(page.get_by_role("dialog")).to_have_count(0)
    page.get_by_role("button", name="Volver", exact=True).click()
    expect(page.get_by_role("searchbox", name="Buscar préstamo")).to_have_value("Luis")
    page.get_by_role("link", name="Ver detalle", exact=True).first.click()
    page.get_by_role("button", name="Registrar devolución", exact=True).click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.get_by_role("button", name="Confirmar recepción", exact=True).click()
    expect(page.get_by_text("Devolución registrada.", exact=True)).to_be_visible()
    expect(page.get_by_role("button", name="Registrar devolución", exact=True)).to_have_count(0)
    page.goto(BASE + "/prestamos?vista=POR_INSPECCIONAR")
    expect(page.get_by_role("link", name="Ver detalle", exact=True)).to_have_count(1)
    fecha_original = pendiente["devolucion"]
    page.get_by_role("button", name="Registrar inspección", exact=True).click()
    panel = page.get_by_role("dialog")
    expect(panel.get_by_text("Completa la inspección", exact=False)).to_be_visible()
    panel.get_by_role("button", name="Registrar inspección", exact=True).click()
    expect(page.get_by_text("Inspección registrada.", exact=True)).to_be_visible()
    expect(page.get_by_role("link", name="Ver detalle", exact=True)).to_have_count(0)
    assert pendiente["devolucion"] == fecha_original
    page.get_by_role("button", name="Devueltos", exact=True).click()
    expect(page.get_by_role("columnheader", name="Devolución", exact=True)).to_be_visible()
    expect(page.get_by_role("columnheader", name="Inspección", exact=True)).to_have_count(0)
    for n in range(13):
        movimientos.append(dict(inspeccionado, id=f"99999999-9999-4999-8999-{n:012d}", barcode=f"PAG-{n:03d}"))
    page.goto(BASE + "/prestamos")
    expect(page.get_by_text("Mostrando 1–10 de 16", exact=True)).to_be_visible()
    page.get_by_role("button", name="Página siguiente").click()
    expect(page.get_by_text("Mostrando 11–16 de 16", exact=True)).to_be_visible()
    page.get_by_role("button", name="Página anterior").click()
    expect(page.get_by_text("Mostrando 1–10 de 16", exact=True)).to_be_visible()
    page.get_by_role("button", name="Página siguiente").click()
    page.get_by_role("searchbox", name="Buscar préstamo").fill("inexistente")
    expect(page.get_by_text("0 resultados", exact=True)).to_have_count(2)
    expect(page.get_by_role("button", name="Página anterior")).to_be_disabled()
    page.get_by_role("searchbox", name="Buscar préstamo").fill("")
    expect(page.get_by_text("Mostrando 1–10 de 16", exact=True)).to_be_visible()
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "prestamos-tabla-compacta.png"))
    page.goto(BASE + "/historial")
    expect(page.get_by_role("heading", name="Préstamos (1)", exact=True)).to_be_visible()
    expect(page.get_by_role("columnheader", name="Recorrido", exact=True)).to_have_count(0)
    expect(page.get_by_role("columnheader", name="Vencimiento", exact=True)).to_have_count(0)
    expect(page.get_by_role("button", name="Imprimir reporte", exact=True)).to_be_visible()
    page.get_by_role("link", name="Ver detalle", exact=True).click()
    expect(page.get_by_role("navigation", name="Navegación principal").get_by_role("button", name="Reportes", exact=True)).to_have_class("activo")
    page.get_by_role("button", name="Volver", exact=True).click()
    expect(page.get_by_role("heading", name="Préstamos (1)", exact=True)).to_be_visible()
    expect(page.get_by_role("navigation", name="Navegación principal").get_by_role("button", name="Avisos", exact=True)).to_have_count(0)
    expect(page.get_by_role("link", name="Avisos, 3 sin leer")).to_be_visible()
    page.set_viewport_size(dict(width=390, height=844))
    page.goto(BASE + "/prestamos")
    expect(page.get_by_role("link", name="Ver detalle", exact=True)).to_have_count(10)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "prestamos-tabla-movil.png"))
    page.goto(BASE + "/admin/catalogo")
    page.get_by_role("button", name="Gestionar ejemplares de Clean Code").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    assert page.get_by_role("dialog").evaluate("(e) => e.scrollWidth <= e.clientWidth + 1")
    if os.environ.get("SCREENSHOTS"):
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "gestion-ejemplares-movil.png"))
    page.keyboard.press("Escape")
    page.get_by_role("button", name="Cambiar a modo oscuro").click()
    page.get_by_role("button", name="Gestionar ejemplares de Clean Code").click()
    expect(page.locator("html")).to_have_attribute("data-tema", "oscuro")
    expect(page.get_by_role("dialog")).to_be_visible()
    assert page.get_by_role("dialog").evaluate("(e) => e.scrollWidth <= e.clientWidth + 1")
    page.keyboard.press("Escape")
    page.goto(BASE + "/prestamos")
    expect(page.get_by_role("link", name="Ver detalle", exact=True)).to_have_count(10)
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    if os.environ.get("SCREENSHOTS"):
        page.locator(".tabla-prestamos").scroll_into_view_if_needed()
        page.screenshot(path=os.path.join(os.environ["SCREENSHOTS"], "prestamos-tabla-oscuro.png"))
    page.goto(BASE + "/personas")
    page.get_by_role("button", name="Ver usuario de Luis Quispe").click()
    assert page.get_by_role("dialog").evaluate("(e) => e.scrollWidth <= e.clientWidth + 1")
    assert not errores, errores
    assert ("POST", f"/inventario/ejemplares/{E}/baja") in peticiones
    assert ("PATCH", f"/inventario/ejemplares/{E}/estado") in peticiones
    # Una cuenta sin permisos ve Inicio y su actividad, nunca la gestión general.
    personal = browser.new_page(viewport=dict(width=1440, height=1000))
    personal.on("pageerror", lambda error: errores.append(str(error)))
    personal.route("**/api/v1/**", responder)
    sesion_personal = dict(id=U, nombre="Luis Quispe", email="luis@example.test", publica=False,
                          permisos=[], rolAcceso="ESTUDIANTE")
    personal.add_init_script("localStorage.setItem('biblioteca_sesion', " + json.dumps(json.dumps(sesion_personal)) +
                             ");localStorage.setItem('biblioteca_token','prueba');")
    personal.goto(BASE)
    menu_personal = personal.get_by_role("navigation", name="Navegación principal")
    expect(menu_personal.get_by_role("button", name="Inicio", exact=True)).to_be_visible()
    expect(menu_personal.get_by_role("button", name="Usuarios", exact=True)).to_have_count(0)
    expect(menu_personal.get_by_role("button", name="Reportes", exact=True)).to_have_count(0)
    menu_personal.get_by_role("button", name="Mi actividad", exact=True).click()
    menu_personal.get_by_role("button", name="Reservas", exact=True).click()
    expect(personal.get_by_role("heading", name="Mis reservas", exact=True)).to_be_visible()
    personal.get_by_role("button", name="Ver reserva", exact=True).click()
    expect(personal.get_by_role("dialog").get_by_role("heading", name="Mi reserva")).to_be_visible()
    personal.keyboard.press("Escape")
    personal.goto(BASE + f"/prestamos/{P}")
    expect(personal.get_by_role("heading", name="Un préstamo, toda su historia")).to_be_visible()
    expect(personal.get_by_role("navigation", name="Navegación principal").get_by_role("button", name="Mi actividad", exact=True)).to_have_class("activo")
    expect(personal.get_by_role("button", name="Registrar devolución")).to_have_count(0)
    assert not errores, errores
    browser.close()
    print("OK: baja, rehabilitación, bloqueos, calendario CRUD, ficha lateral, navegación y móvil.")
