# Gestión de inventario y calendario desde la web

## Ejemplares físicos

Con el permiso **Gestionar catálogo**:

1. Desde Inicio, pulsa **Bienes disponibles**, o abre **Catálogo → Gestionar catálogo**.
2. Pulsa el título para abrir sus copias en el panel derecho.
3. Pulsa **Cambiar estado** en la copia identificada por su código.
4. Selecciona el estado, escribe el motivo y confirma.

**Ejemplares** abre la pantalla completa de copias del título. El lápiz junto al nombre
abre el formulario **Editar título**; al guardar, se cierra el formulario sin salir de la pantalla.

Los estados manuales son **Disponible**, **Dañado**, **Perdido** y **Baja**. Para rehabilitar una copia reparada o recuperada, selecciona **Disponible** y registra el motivo.

**Prestado** y **Reservado** solo cambian mediante los procesos de atención.
No se permite editar una copia prestada, reservada o con una reserva futura aprobada asignada.
La baja no elimina la fila ni sus referencias históricas. El motivo más reciente se guarda en `ejemplares.notas`.

El estado activo/inactivo del **título** es independiente del estado de cada **copia**.

### Demostración de baja y persistencia

Ejecuta antes y después de la operación web, sustituyendo el código:

```sql
SELECT id, barcode, estado_fisico, notas
FROM public.ejemplares
WHERE barcode = 'CODIGO-REAL';
```

Comprueba que el mismo `id` pasa de `DISPONIBLE` a `BAJA` y muestra el motivo en `notas`.
Una edición directa en Supabase no demuestra la operación web ni aplica sus validaciones.

## Calendario

Con el permiso **Administrar todo el sistema**, abre:

**Mi cuenta → Configuración avanzada → Administrar calendario**.

- Selecciona el año y añade una fecha con motivo.
- Usa **Modificar** para cambiar el motivo de un cierre existente.
- Para moverlo a otro día, elimina el cierre anterior y crea el nuevo.
- Usa **Eliminar → Confirmar eliminación** para reabrir una fecha.
- Consulta los feriados calculados en su lista de solo lectura.

La API obtiene `operador_id` de la sesión autenticada; no se introduce un UUID a mano.
No permite añadir cierres que entren en conflicto con reservas o devoluciones previstas.

## Navegación

- **EXPLORAR** contiene Inicio y Catálogo.
- **GESTIONAR** separa Reservas, Préstamos, Sanciones y Usuarios según permisos.
- **CONSULTAR** contiene Reportes y el desplegable Mi actividad.
- **Mi actividad** muestra los registros personales; no concede acceso a la gestión general.
- **Avisos** queda en la esquina superior con el contador de pendientes.
- **Ver usuario** abre una ficha lateral. **Ver reserva** abre el registro seleccionado.
- Los accesos al historial de un préstamo llevan directamente a su página completa.
  Esta muestra inspecciones y decisiones sin enlaces que vuelvan a abrir la misma información.
- **Registrar devolución** está disponible en el detalle de un préstamo activo para personal autorizado.
- Las listas conservan búsqueda, filtros y paginación en la URL. Volver recupera el contexto de origen.
- Reportes no muestra la columna Vencimiento; el detalle del préstamo conserva la fecha
  y los indicadores de atraso siguen activos. **Imprimir reporte** abre el diálogo de impresión,
  que también permite guardar PDF.

### Bandeja de préstamos

- **Todos** presenta Recurso, Usuario, Entrega, Estado y Acción. **Ver detalle** abre el préstamo.
- **Activos** añade la columna Devolución para personal autorizado. Los atrasos se muestran como Vencido.
- **Devueltos** añade la fecha de devolución; la información del personal y la inspección queda en el detalle.
- **Por inspeccionar** incluye únicamente préstamos devueltos sin inspección, nunca préstamos activos.
  **Registrar inspección** completa la evidencia conservando la fecha de devolución original.
  No altera el estado actual del ejemplar, que puede haberse reutilizado.
- La búsqueda, el estado, la modalidad y la paginación se aplican en el servidor antes de devolver cada página.
- Las tablas de préstamos del reporte utilizan el mismo resumen compacto, sin “0 renovaciones”
  ni estados físicos del ejemplar mezclados con el estado del préstamo.
- La zona horaria se mantiene como una regla interna. Las etiquetas no muestran el nombre de la zona
  y las fechas de la bandeja separan día y hora, sin segundos.

## Actualización y pruebas

Reinicia el backend actualizado para que Flyway aplique `V22__estados_manuales_ejemplares.sql`.
La migración convierte las copias del antiguo estado de revisión a `DANADO`, conservando sus notas,
y restringe los estados válidos. No modifiques migraciones anteriores ya aplicadas.
Actualiza también el frontend.

- Backend: `mvn test` (Java 21).
- Frontend: `npm run build` (Node compatible con Vite).
- Interfaz con API simulada: sirve `frontend/dist` y ejecuta
  `BASE_URL=http://localhost:4173 python frontend/tests/gestion-web-smoke.py`
  con Playwright Chromium instalado. La prueba de persistencia real en H2 está en
  `GestionInventarioCalendarioTest`.
