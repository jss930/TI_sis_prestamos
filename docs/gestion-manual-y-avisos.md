# Sanciones manuales, calendario, avisos y Supabase

## Reglas actuales

- No se ofrecen renovaciones. El contador historico se conserva en reportes.
- Llegar tarde a recoger una reserva no genera sancion. Puede recogerse desde
  el inicio hasta antes del fin reservado; al fin expira sin multa.
- La recogida tardia conserva el vencimiento reservado, aunque reste menos de
  una hora. No extiende el prestamo ni invade el horario de otra reserva.
- La devolucion de un prestamo tiene una hora de tolerancia para la sugerencia
  de sancion. NO modifica el vencimiento ni elimina el bloqueo por vencidos.
- Hasta 60 minutos: cero dias sugeridos. Mas de 60 y hasta 1500 minutos
  (25 horas): un dia. Mas de 25 y hasta 49 horas: dos dias. Se redondea hacia
  arriba el exceso sobre una hora en periodos de 24 horas, con tope sugerido de
  siete dias. El administrador decide los dias finales y la multa.
- Una cuenta validada con `GESTIONAR_SANCIONES` puede registrar, modificar,
  revocar, confirmar pagos o marcar sanciones cumplidas. Sirve para biblioteca
  y administracion; el perfil por si solo no concede el permiso.
- Multas manuales en soles, con dos decimales, sin tarifa automatica.
- Suspension y multa son opciones independientes. Una advertencia con cero
  dias y cero monto queda documentada y no bloquea al prestatario.
- Una sancion bloquea nuevas reservas y prestamos mientras quede suspension
  vigente o una multa pendiente. Pagar no termina la suspension.
- Revocar deja dias y multa en cero y elimina el bloqueo de esa sancion.
  Conserva el registro. Cada cambio guarda operador, fecha, motivo
  y valores anteriores/posteriores. Las sanciones historicas pueden no tener
  auditoria anterior a esta funcionalidad.

## Devolucion

La gestion tiene bandejas Activas, Por evaluar, Historial y Todas, con busqueda
y paginacion SQL de 20 casos. Los detalles, edicion y decisiones se abren en
un panel lateral accesible (Escape, foco contenido y retorno de foco).
El enlace al prestamo abre una pagina propia con entrega, devolucion,
inspeccion y decisiones relacionadas. Los UUID siguen siendo referencias
internas; no se muestran como nombres, mensajes ni contenido de tablas.

Todas las sanciones pueden corregirse con permiso y justificacion, incluidas
cumplidas y revocadas. Editar una revocada conserva cero dias/multa. Para volver
a aplicar medidas hay que confirmar Reactivar explicitamente: fecha inicial
de hoy, pago pendiente y nuevo registro de auditoria. Nunca se reactiva por
simplemente editar observaciones. No se permite reactivar sin prestamo e
inspeccion de origen. El antes/despues se presenta con etiquetas comprensibles,
responsable, fecha, accion y correlacion interna de la solicitud.
Los nuevos valores antes/despues se guardan como instantaneas JSON tipadas,
no como texto concatenado con identificadores. La vista sigue interpretando
el formato anterior para no perder acceso al historial ya existente.

### Consulta contextual del préstamo

Reportes ya no muestra el bloque general «Consultar trazabilidad del sistema».
La auditoría se conserva: cada préstamo ofrece un panel lateral con secciones
Préstamo, Inspección y Recorrido; las decisiones enlazan a su propia auditoría.
Las tablas de préstamos, devoluciones, reportes y actividad personal comparten
estos accesos. Se sustituye el contenido del panel, sin acumular ventanas.
Al cerrar se mantiene la consulta y sus filtros; también se puede abrir la
página completa del préstamo. Administración puede consultar decisiones de
los reportes sin permiso de gestión, pero modificarlas sigue requiriendo
GESTIONAR_SANCIONES.

En la inspeccion, la multa solo aparece al activar Registrar decision y luego
Aplicar multa. Los accesorios faltantes aparecen para dano o perdida; al
marcarlos se exige describir que falta. Esa descripcion se conserva junto con
las observaciones de inspeccion, sin crear una sancion automaticamente.

«Recibir devolucion» muestra inspeccion, retraso y dias sugeridos. El
administrador autorizado puede marcar «Registrar sancion con la devolucion»,
decidir dias, importe y fundamento. Devolucion, inspeccion, sancion y avisos
se guardan en una transaccion.

Un operador con REGISTRAR_DEVOLUCION pero sin permiso de sanciones puede recibir
el bien. Un retraso superior a una hora, dano, perdida o accesorios faltantes
genera una incidencia pendiente. El administrador la evalua en Gestion de
sanciones y registra una sancion o resuelve sin sancion, con justificacion.
No hay sanciones automaticas ni multas duplicadas por el evento de retraso.

Solo se registra una sancion por prestamo; si necesita correccion, se modifica.
Las sanciones nuevas requieren un prestamo devuelto y una inspeccion registrada.
No se puede sancionar a una cuenta sin prestamo. Las sanciones historicas sin
vinculo se identifican como tales, sin inventar un prestamo.
Las incidencias y las sanciones muestran titulo, codigo de copia, prestatario,
entrega, vencimiento, devolucion, personal e inspeccion. El reporte incluye
estos datos aunque el prestamo no este en la pagina o rango visible.

## Historial y trazabilidad

En Prestamos > Devoluciones se consultan las recepciones e inspecciones
paginadas, incluidas perdidas. No se borran movimientos.

En Reportes > Consultar trazabilidad del sistema, solo administracion consulta
las operaciones de escritura API (actor verificado por token, metodo, ruta,
resultado HTTP, fecha y correlacion) y eventos de negocio publicados. Se puede
buscar por referencia o ID. El encabezado X-Operacion-Id permite relacionar
solicitud y eventos. Los eventos se guardan en la transaccion de negocio:
un rollback no deja eventos confirmados. Los procesos internos se identifican
sin inventar un operador.

La bitacora HTTP se registra al terminar la solicitud, incluso si es rechazada;
no reemplaza la auditoria antes/despues de sanciones. No almacena cuerpos HTTP,
contrasenas, tokens ni parametros de consulta. El detalle de eventos contiene
datos personales y solo se expone a administracion. La bitacora no reconstruye
acciones anteriores ni registra lecturas; un fallo de su almacenamiento se
registra en el log del servidor.

V19 actualiza el plazo de reservas aprobadas, no revive expiradas, y conserva
los valores antiguos de sanciones anuladas en sancion_revocacion_legado antes
de ponerlos a cero. V20 crea la bitacora. Respaldar la base antes de migrar.

## Calendario

Entregas y vencimientos previstos: lunes a viernes, 07:00–20:00, America/Lima,
sin feriados nacionales peruanos. Jueves y Viernes Santo se calculan cada ano.
Los feriados fijos vigentes se definen en CalendarioPeru y se deben revisar ante
cambios legales. Referencia anual: https://www.gob.pe/feriados

No hay una seccion Calendario en la interfaz. Se mantienen las reglas internas
de dias habiles y las APIs administrativas de cierres institucionales/locales.
Los dias no laborables compensables no se consideran feriados automaticamente:
deben registrarse si la institucion no atiende. No se permite cerrar una fecha
con reservas pendientes/aprobadas o devoluciones previstas de prestamos activos
sin resolver previamente los compromisos.

Un prestamo a domicilio puede transcurrir durante fines de semana. Si el maximo
cae en un cierre, el vencimiento sugerido retrocede al ultimo dia habil, a las
20:00, sin extender el maximo de tres/cinco dias de 24 horas.
Un vencimiento explicito no habil se rechaza; no se cambia en silencio.
Las devoluciones efectivas pueden registrarse fuera de jornada para no impedir
recibir el bien. El servidor vuelve a validar todas las fechas.

## Avisos

Cada cuenta autenticada, incluso provisional, dispone de Avisos en el menu.
Solo se consultan/marcan los avisos del titular real del token.
Hay paginas de 20, filtros SQL sobre todos los registros del titular, contador de no leidos
y marcado individual o total.

Se informa de revision/validacion de cuentas, cambios de estado y permisos,
solicitudes/decisiones de reservas, recogida, expiracion, prestamos, devoluciones
y sanciones. El personal recibe tareas segun sus permisos, no todos los datos
de toda la comunidad. Un proceso detecta prestamos vencidos cada minuto sin
repetir el mismo aviso. El contador web se actualiza cada minuto o al marcar.
No hay chat, correo, SMS ni push. No se reconstruyen avisos anteriores a la
migracion. Los enlaces siguen sujetos a los permisos actuales.
V21 transforma la presentacion de los avisos tecnicos antiguos sin alterar
la evidencia de inspeccion ni la auditoria. Las respuestas HTTP fuerzan UTF-8
para conservar ñ y tildes. No se muestran cuerpos JSON ni booleanos internos
en las pantallas de atencion o del prestatario.

## Catalogo retirado

V18 identifica los nueve recursos pedidos por IDs propios de la carga demo;
los tres libros tambien por titulo exacto e ISBN. Se archivan, NO se borran
ejemplares ni historiales. No aparecen para reservar ni para nuevos prestamos.
Si hay una reserva aprobada se respeta su entrega y se completa el archivado
al terminar el compromiso. El proceso revisa cada minuto.
Las solicitudes pendientes de esos titulos deben cancelarse o denegarse:
no se aprueban ni reprograman. La carga ampliada ya no se ejecuta al arrancar.

## Una sola base de datos

El arranque normal usa Supabase por `.env`, sin fallback local ni demo:

```properties
DB_URL=jdbc:postgresql://HOST-SESSION-POOLER:5432/postgres?sslmode=require
DB_USER=postgres.ID_DEL_PROYECTO
DB_PASSWORD=CLAVE_PRIVADA
BIBLIOTECA_TOKEN_SECRET=SECRETO_ALEATORIO_DE_AL_MENOS_32_CARACTERES
```

Copiar los datos exactos de Supabase > Connect > Session pooler.
No sobrescribir un `.env` existente ni guardar claves en `.env.example`.
Sin secreto se genera uno aleatorio por arranque y las sesiones se invalidan
al reiniciar. Para conservarlas, configurar un secreto estable y privado.

Para detener los servicios locales sin perder volumen:

```bash
docker compose --profile local stop
```

Docker queda como alternativa EXPLICITA (`--profile local`), no como segunda
base ni replica. Usarla requiere cambiar las variables de conexion. No
transfiere datos automaticamente. Nunca usar `down -v` para cambiar de base.

Antes del primer arranque actualizado: respaldar Supabase y revisar V17/V18.
Flyway aplica esas migraciones al iniciar. No usar una base compartida ajena
al proyecto. Rotar en Supabase la clave antes expuesta en `.env.example`:
quitarla del archivo no invalida la credencial.

## API

- `GET/POST /api/v1/sanciones`, `PATCH /api/v1/sanciones/{id}`
- `POST /api/v1/sanciones/{id}/revocar|pago|cumplir` con `{"motivo":"..."}`
- `GET /api/v1/sanciones/{id}/historial`
- `GET /api/v1/sanciones/incidencias`
- `POST /api/v1/sanciones/incidencias/{prestamoId}/descartar` con motivo
- `GET /api/v1/avisos?pagina=0`
- `POST /api/v1/avisos/{id}/leer`, `POST /api/v1/avisos/leer-todos`
- `GET /api/v1/calendario?anio=2026`
- `POST/DELETE /api/v1/calendario/cierres/{fecha}`; POST requiere motivo

La ruta de renovacion fue retirada. Se conserva su historial, no la operacion.
