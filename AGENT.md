# Guía técnica para desarrollar el proyecto

## 1. Identidad

**Universidad Nacional de San Agustín de Arequipa**<br>
**Escuela Profesional de Ciencia de la Computación**<br>
**Trabajo Interdisciplinario II — Sistema de Préstamos Universitario — Grupo 3**

## 2. Estado técnico

- Backend Java 21 + Spring Boot 3.2.
- Frontend React 18 + TypeScript + Vite.
- PostgreSQL 16 + JPA + Flyway.
- Seis contextos: catálogo, inventario, identidad, reservas, circulación y sanciones.
- Autenticación por token para los flujos integrados.
- CI en `.github/workflows/ci.yml`.
- Proyecto académico local; no publicar sin endurecer seguridad.

## 3. Comandos

### Backend

```bash
cd backend
./mvnw test
./mvnw spring-boot:run
```

Windows:

```powershell
cd backend
mvn test
mvn spring-boot:run
```

### Frontend

```bash
cd frontend
pnpm install
pnpm typecheck
pnpm build
pnpm dev
```

### Servicios

```bash
docker compose --profile local up -d
```

| Recurso | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| API | `http://localhost:8080/api/v1` |
| Health | `http://localhost:8080/actuator/health` |
| Adminer | `http://localhost:8081` |

## 4. Reglas que no se rompen

1. El dominio no importa Spring, JPA, Hibernate, Jackson ni infraestructura.
2. JPA vive en `infrastructure/persistence/jpa`.
3. Flyway es la fuente de verdad del esquema.
4. No agregar contadores de stock al catálogo.
5. La disponibilidad se deriva de copias, préstamos y reservas.
6. Usar IDs tipados en dominio, no UUID sueltos.
7. Las reglas viven en agregados o políticas.
8. Los casos de uso coordinan; los controladores traducen HTTP.
9. El actor de acciones protegidas sale del token.
10. Mantener backend tests, frontend typecheck y build verdes.

## 5. Modelo actual

- El usuario reserva un título, no una copia.
- La aprobación es manual y exclusiva del administrador.
- La copia se asigna al aprobar.
- No existe lista de espera.
- No existe una entidad separada de apartado.
- Los permisos se conceden directamente a cada cuenta.
- Una reserva aprobada puede recogerse desde el inicio hasta antes del fin reservado; al fin expira sin sancion.
- La expiración no genera sanción.

## 6. Horario de reservas

- anticipación mínima: 30 minutos;
- duración de reserva y préstamo directo: mínimo 1 hora; campus máximo 13 horas; recogida tardía conserva el fin reservado aunque reste menos de una hora;
- jornada: 07:00–20:00 en `America/Lima`;
- campus: inicio y fin el mismo día entre 07:00 y 20:00;
- domicilio: alumno libro 3 días; docente libro 5 y equipo 3; administrativo libro/equipo 3;
- días exactos de 24 horas desde la entrega; entrega y devolución dentro de la jornada;
- domicilio: libros para todos; equipos para docentes/administrativos; otros bienes solo campus;
- límite combinado: hasta 3 préstamos y reservas activas por prestatario;
- reprogramación: pendiente y hasta 1 hora antes;
- libros: campus o domicilio;
- equipos: alumno solo campus; otros bienes: siempre solo campus;
- no ofrecer renovación; conservar únicamente datos históricos;
- entregas y vencimientos: lunes a viernes sin feriados nacionales ni cierres;
- sanciones: cuentas validadas con GESTIONAR_SANCIONES (biblioteca o administracion); no requiere ADMINISTRAR_SISTEMA;
- multas y sanciones manuales; retraso superior a una hora solo sugiere días;
- sanciones nuevas requieren prestamo devuelto e inspeccion; revocar deja dias y multa en cero, conservando auditoria;
- editar sanciones cumplidas o revocadas no las reactiva; reactivacion explicita y justificada, con prestamo inspeccionado;
- advertencias con cero dias y cero multa no bloquean; multa y suspension opcionales e independientes;
- bandejas de sanciones, incidencias y avisos paginadas y filtradas en servidor; detalle lateral con enlaces al prestamo;
- calendario sin seccion web; conserva validaciones internas de jornada, feriados y cierres;
- auditoria de escrituras API y eventos de negocio, consulta exclusiva de administracion;
- recoger tarde una reserva nunca genera sanción;
- avisos persistentes y privados por destinatario;
- Supabase por .env, sin fallback local ni demo por defecto;
- historiales: titular ve el suyo; administrador consulta usuarios y ejemplares.
- reportes: general solo administrador; préstamos paginados en SQL con indicadores del filtro completo;
- impresión: solicitar todos los resultados filtrados, no imprimir únicamente la página visible;
- demo ampliada: carga aditiva una sola vez en perfil demo, con control transaccional en `cargas_demo`.

## 7. Capas

```text
domain          reglas y puertos
application     comandos, puertos de aplicación y casos de uso
infrastructure  web, JPA, seguridad, eventos y configuración
frontend        presentación y cliente HTTP
```

## 8. Contextos

| Contexto | Responsabilidad |
|---|---|
| `catalog` | Títulos y metadatos |
| `inventory` | Copias físicas |
| `identity` | Cuentas, estados y permisos |
| `reservations` | Horarios, aprobación y recogida |
| `circulation` | Préstamos, devoluciones e inspecciones |
| `penalties` | Sanciones |

## 9. Persistencia

- Agregados y entidades JPA son modelos distintos.
- Los adaptadores traducen entre ambos.
- Escrituras usan `@Transactional`.
- La aprobación bloquea reserva y copia con `PESSIMISTIC_WRITE`.
- El solapamiento usa `inicioA < finB && inicioB < finA`.
- Una copia `PRESTADO` puede programarse si su préstamo termina antes del intervalo.

## 10. Cómo agregar una funcionalidad

1. Identificar el contexto dueño.
2. Escribir la regla en lenguaje del negocio.
3. Agregar o modificar agregado/política.
4. Crear comando y caso de uso.
5. Definir puertos necesarios.
6. Implementar adaptadores.
7. Agregar migración Flyway si cambia el esquema.
8. Exponer API y frontend.
9. Agregar pruebas.
10. Actualizar README y documento temático.

## 11. Pruebas obligatorias

- Dominio para invariantes.
- Caso de uso para reglas compuestas.
- Persistencia para consultas y mapeos.
- Integración para concurrencia o seguridad cuando aplique.
- `ArquitecturaTest` siempre activo.

## 12. Documentación

La referencia de aprendizaje es:

- `README.md`;
- `docs/guia-del-sistema.md`;
- `docs/arquitectura.md`;
- `docs/solicitudes-prestamo.md`;
- `docs/gestion-manual-y-avisos.md`;
- `docs/base-de-datos.md`;
- `docs/guia-sustentacion.md`.

La documentación describe el sistema actual con lenguaje sencillo y precisión técnica. Evitar mezclar planes, versiones o modelos que no forman parte del funcionamiento vigente.
