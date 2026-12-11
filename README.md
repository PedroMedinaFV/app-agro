# Agro App

Aplicacion de gestion agricola para administracion web y registro de campo desde mobile. Incluye planificacion por campania y escenarios, protocolos productivos, costos comerciales, padrones propios y ERP, recorridas, observaciones, precipitaciones, geografia/NDVI, usuarios, permisos y auditoria.

Estado: MVP en estabilizacion. La API ya persiste datos en PostgreSQL mediante Prisma. La existencia de codigo y tests no implica que las integraciones externas o el uso offline en dispositivo esten validados para produccion.

## Estructura

| Directorio | Responsabilidad |
| --- | --- |
| `apps/api` | API REST Express/TypeScript, servicios de negocio, Prisma e integraciones ERP y Supabase Storage |
| `apps/web` | Administracion React/Vite, pantallas, hooks y componentes reutilizables |
| `apps/mobile` | Expo/React Native, registros operativos y cola local de pendientes |
| `packages/tipos` | Contratos, roles, permisos y helpers compartidos |
| `tests` | Suite Node de validaciones, servicios y resolvers; utiliza la API compilada |
| `scripts` | Utilidades de desarrollo, arranque Expo y comandos Prisma |
| `docs` | Documentacion funcional, tecnica, decisiones y estado de validacion |

## Preparar desarrollo local

Se necesitan Node.js `24.18.1` (`.nvmrc`), pnpm `11.18.0` (`packageManager` raiz) y PostgreSQL. Docker Compose permite levantar la base local. Registrar cambios de herramientas junto con sus verificaciones.

Desde la raiz, en PowerShell:

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env
```

Si `.env` ya existe, conservarlo y comparar las variables con `.env.example`. Configurar `DATABASE_URL`, `JWT_SECRET` y `SECRETS_ENCRYPTION_KEY` con valores propios. `JWT_SECRET` exige al menos 32 bytes y no tiene fallback: sin clave valida la API no abre el puerto. Las variables del proceso prevalecen sobre `.env`, incluso vacias. Consultar [autenticacion y actualizacion de entornos existentes](docs/AUTENTICACION.md) antes de rotar una clave en uso. No versionar secretos. Luego:

```powershell
docker compose up -d postgres
pnpm --filter agro-app-api prisma:generate
pnpm --filter agro-app-api db:migrate
```

`db:migrate` modifica la base seleccionada: en este flujo debe apuntar a una base local de desarrollo.

Para crear el primer administrador, agregar en el `.env` raiz `SEED_CLIENTE_ID`, `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`; opcionalmente `SEED_CLIENTE_NOMBRE` y `SEED_ADMIN_NOMBRE`. Luego ejecutar:

```powershell
pnpm --filter agro-app-api db:seed
```

Sin las tres variables obligatorias, el seed no crea datos. Si el usuario ya existe, actualiza su cliente, rol y password; utilizarlo solamente sobre el entorno previsto.

## Ejecutar aplicaciones

Abrir una terminal por aplicacion desde la raiz:

```powershell
pnpm --filter agro-app-api dev
pnpm --filter agro-app-web dev
pnpm --filter agro-app-mobile dev
```

API: `http://localhost:4000`. Web: `http://localhost:5173`. El comando mobile inicia Expo en modo web desde el puerto 8082 y busca uno libre si esta ocupado. Para iniciar Expo con sus opciones de dispositivo:

```powershell
pnpm --filter agro-app-mobile exec expo start --go --lan --port 8082
```

Para probar en un telefono desde cero, seguir [la guia paso a paso](docs/MOBILE_TESTING.md): instalacion compatible con SDK 57 (Android/iPhone), URL LAN, terminales, QR y recorrido offline con resultados esperados.

La web lee `VITE_*` desde el `.env` raiz. Para mobile, exportar `EXPO_PUBLIC_API_URL` en la terminal que inicia Expo o configurar el entorno de Expo en `apps/mobile`; el launcher actual no carga el `.env` raiz. En un telefono usar una URL de API accesible desde su red, ya que `localhost` apunta al propio dispositivo. Reiniciar los procesos al cambiar configuracion.

El ERP, Microsoft Entra ID y Supabase requieren configuracion adicional; consultar sus documentos antes de validar esos flujos. El modo ERP `mock` de `.env.example` no valida una conexion real.

## Verificaciones

```powershell
pnpm check
pnpm --filter agro-app-api prisma:validate
pnpm --filter agro-app-api db:status
```

`pnpm test` compila tipos, API y nucleo offline mobile antes de ejecutar `tests/*.test.js`. Incluye pruebas HTTP de autenticacion y reglas/servicios con dependencias sustituidas; no reemplaza recorridos completos con base/storage reales, migraciones en testing ni pruebas en dispositivo.

Para probar recorridos HTTP completos con PostgreSQL real, configurar `TEST_DATABASE_URL` en el entorno o `.env.test.local` y ejecutar `pnpm test:integration`. El runner crea un schema nuevo, aplica todas las migraciones, usa fixtures ficticios y elimina el schema al terminar. No toma `DATABASE_URL` como fallback. Ver [pruebas de integracion](docs/PRUEBAS_INTEGRACION.md) para configuracion, seguridad, cobertura y limites.

`pnpm check` ejecuta lint sin warnings, chequeo TypeScript de los cuatro workspaces, suite rapida y build completo. Los controles tambien se pueden ejecutar por separado con `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm build`. Este ultimo incluye `expo export` para mobile; tipos y exportacion son verificaciones distintas. La integracion PostgreSQL se ejecuta por separado.

GitHub Actions configura ambos controles en PR y push a `main`/`testing`, con PostgreSQL temporal sin secretos externos. La primera corrida hospedada queda pendiente de subir los cambios. Ver [entrega y recuperacion](docs/ENTREGA_Y_RECUPERACION.md) para herramientas, CI, despliegue, backups, rollback y limites antes de produccion.

## Documentacion para continuar

- [Arquitectura actual](docs/ARQUITECTURA_PROYECTO.md): mapa del codigo y flujos de datos.
- [Modulos mobile y planificacion](docs/MODULOS_MOBILE_PLANIFICACION.md): responsabilidades, contratos y ciclo de sesion.
- [Entrega y recuperacion](docs/ENTREGA_Y_RECUPERACION.md): verificaciones reproducibles, CI y operacion.
- [Calidad, SOLID y documentacion](docs/CALIDAD_TESTS_MODULARIZACION.md): criterios para cambios nuevos y existentes.
- [Plan de accion](docs/PLAN_ACCION_ESTABILIZACION.md): etapas y criterios de cierre.
- [Estado de estabilidad](docs/ESTABILIDAD_MVP.md): evidencia de verificaciones y pendientes.
- [Planificacion agricola](docs/PLANIFICACION_AGRICOLA.md) y [modelo de datos](docs/MODELO_PLANIFICACION_V1.md).
- [Primer entregable de planificacion](docs/PRIMER_ENTREGABLE_PLANIFICACION.md): prioridad vigente, alcance de planificacion/anexos/cambios y contrato de consulta externa.
- [API externa de primera foto](docs/API_PLANIFICACION_EXTERNA.md): contrato v1, credenciales revocables, instalacion, ejemplos y evidencia de pruebas PostgreSQL aisladas.
- [Timeout de planificacion](docs/TIMEOUT_PLANIFICACION.md): lecturas optimizadas, diagnostico por etapa, error temporal y pruebas de rollback.
- [Base de gestion y borradores de cambio](docs/CAMBIOS_PLANIFICACION_BORRADORES.md): carga inicial declarada en ALBOR, propuestas estructuradas e impacto; comunicacion/ejecucion pendientes del siguiente bloque.
- [Anexos de planificacion](docs/ANEXOS_PLANIFICACION.md): incorporacion de nuevas unidades despues del cierre, editor compartido, reservas por lote y consolidado de campania; requiere migracion de anexos.
- [Gestion de cambios de campania y ejecucion en ALBOR](docs/SOLICITUDES_CAMBIO_Y_NOTIFICACIONES.md): propuesta para reemplazar Excel, simular impacto, comunicar cambios y trazar su ejecucion en ERP; pendiente de implementar.
- [Roles y permisos](docs/ROLES_Y_PERMISOS.md), [seguridad](docs/SEGURIDAD.md) y [auditoria](docs/AUDITORIA.md).
- [Autenticacion y errores](docs/AUTENTICACION.md): validaciones, JWT, configuracion y pruebas HTTP.
- [Registros offline](docs/OFFLINE.md): aislamiento por propietario, persistencia, adjuntos, reintentos y recuperacion de registros anteriores.
- [Identidad de padrones App/ERP](docs/IDENTIDAD_PADRONES_ERP.md): selectores sin duplicados, copias automaticas, vinculacion, aliases y vigencia de notificaciones.
- [Datos maestros y vinculacion de padrones](docs/AUDITORIA_VINCULACION_PADRONES.md): matriz ERP/App para siete padrones, precios/costos propios y reglas de guardado/sincronizacion.
- [Integracion ERP](docs/INTEGRACION_ERP.md), [Supabase](docs/SUPABASE.md) y [pruebas mobile](docs/MOBILE_TESTING.md).
- [Concurrencia ERP](docs/ERP_CONCURRENCIA.md): reserva persistente, migracion, tiempo maximo, recuperacion y pruebas PostgreSQL.
- [Pruebas de integracion](docs/PRUEBAS_INTEGRACION.md): HTTP y PostgreSQL reales en schemas efimeros, migraciones desde cero y regresiones de aislamiento.
- [Decisiones](docs/DECISIONES.md): fundamentos y restricciones del producto.

La arquitectura describe el codigo existente; los planes y checklists distinguen lo implementado de lo pendiente. Toda funcionalidad debe mantener actualizados su comportamiento, contratos, reglas, operacion y forma de validacion.
