# Demoras y timeout en planificacion

## Problema y alcance

El 2026-11-27 la regresion completa obtuvo 24/25 aprobados: al guardar un anexo, Prisma rechazo una consulta porque la transaccion ya habia durado 80,9 segundos con un limite de 60. El mismo recorrido aprobo en dos corridas aisladas. Esa evidencia no identifica por si sola si hubo contencion, consulta lenta, latencia de conexion o demora del proceso. P2028 indica el vencimiento; la consulta que lo recibe puede ser posterior al paso que consumio el presupuesto.

Este cambio reduce trabajo redundante y agrega diagnostico/manejo de disponibilidad. No demuestra que desaparecio la causa original ni sustituye una corrida completa sin fallos. No cambia claves, migraciones ni configuracion de la base operativa.

## Comportamiento implementado

`services/planificacion/transaccionPlanificacion.ts` centraliza las transacciones de guardado, cierre y creacion de anexos. Conserva `maxWait: 10000` para adquirir la transaccion y `timeout: 60000` para ejecutarla. Los valores cumplen funciones distintas: maxWait no limita la espera de un advisory lock una vez iniciada la transaccion.

Al guardar un anexo, la validacion de politica ya verifica una original cerrada de la misma campania/cliente. Se elimina la segunda consulta de escenario original para ese caso. La consulta de politica selecciona solo campania, alcance y los cuatro atributos de linea necesarios para verificar integridad (lote, actividad, protocolo, hectareas); no descarga protocolos/snapshots comerciales ni datos economicos historicos completos. Los controles de pertenencia, disponibilidad, integridad y las escrituras siguen dentro de la misma transaccion y bajo el mismo bloqueo por cliente.

Las transacciones lentas (5 segundos o mas) y los errores producen un evento JSON `transaccion_planificacion`. AsyncLocalStorage separa las trazas de solicitudes concurrentes. Se registra una referencia aleatoria, operacion, IDs de cliente/documento, duracion total, espera inicial de conexion, ultima etapa, codigo de error y duracion/resultado de las etapas medidas. No se registran el request, datos comerciales, parametros SQL, claves ni tokens. Los tiempos incluyen espera de red/proceso: no son tiempos exclusivos del motor SQL.

Ejemplo ilustrativo:

```json
{
  "evento": "transaccion_planificacion",
  "referencia": "referencia-de-diagnostico",
  "operacion": "guardar",
  "planificacionId": "plan-demo",
  "clienteId": "cliente-demo",
  "resultado": "error",
  "duracionMs": 60300,
  "esperaConexionMs": 200,
  "etapa": "referencias_lineas",
  "codigoError": "P2028",
  "etapas": [
    { "nombre": "bloqueo_cliente", "duracionMs": 50000, "completada": true },
    { "nombre": "referencias_lineas", "duracionMs": 10100, "completada": false }
  ]
}
```

El ejemplo omite otras etapas. En guardado se distinguen bloqueo, lectura, normalizacion, politica, disponibilidad, escenario, referencias, cabecera, lineas, alcance, lectura del resultado y auditoria. La creacion del anexo agrega lectura de original/aliases/lotes. El cierre se mide como `cierre_atomico`. La espera de confirmacion se identifica como `confirmar_transaccion`, luego de que termina el callback; la respuesta de exito espera tambien el commit. El logger es de mejor esfuerzo: su fallo no cambia el resultado de una transaccion ya confirmada.

## Respuesta ante vencimiento

Solo el agotamiento de conexiones P2024 y los P2028 que informan expiracion/timeout se convierten a `ErrorTemporalPlanificacion`. Se espera el rechazo de la transaccion antes de producir HTTP 503:

```json
{
  "error": "No se pudo completar la operacion a tiempo. Vuelve a intentarlo; los cambios de esta transaccion no se guardaron.",
  "detalle": "No se pudo completar la operacion a tiempo. Vuelve a intentarlo; los cambios de esta transaccion no se guardaron.",
  "codigo": "PLANIFICACION_TEMPORALMENTE_NO_DISPONIBLE",
  "referencia": "referencia-del-evento-interno"
}
```

La respuesta lleva `Cache-Control: no-store`. Los errores de negocio conservan sus estados y los errores ambiguos no se convierten en una afirmacion de rollback. No se agregan reintentos automaticos: el usuario puede volver a guardar, y el servidor vuelve a validar disponibilidad/estado. Cabecera, lineas, alcance, foto y auditoria conservan su unidad transaccional segun la operacion.

## Como identificar la causa y actuar

1. Buscar la referencia del 503 en los logs y comparar espera de conexion, etapas y tiempo total. Conservar la evidencia sin payloads de negocio.
2. Si domina `bloqueo_cliente`, revisar que otra operacion del mismo cliente mantiene el lock. No quitar ese bloqueo: protege reservas, cierres y consolidacion de identidades.
3. Si domina una consulta/validacion, revisar plan de ejecucion, indices, cantidad de filas y volumen transferido; medir en el ambiente afectado antes de ampliar un limite.
4. Si domina adquisicion, revisar conexiones activas/limites del pooler. Si varias etapas o procesos tienen saltos de tiempo, revisar tambien conectividad y disponibilidad/suspension del proceso anfitrion. La traza no prueba por si sola cual de esos componentes demoro.
5. Repetir el recorrido y la suite completa. Un test aislado aprobado no reemplaza el fallo de la corrida completa. Para trabajo que realmente exceda el presupuesto por volumen, evaluar un proceso asincrono con estado e idempotencia; no mantener indefinidamente una transaccion HTTP abierta.

Consulta de diagnostico para un administrador PostgreSQL mientras se reproduce la demora, sin exponer texto SQL/parametros:

```sql
SELECT pid, state, wait_event_type, wait_event,
       clock_timestamp() - xact_start AS antiguedad_transaccion,
       pg_blocking_pids(pid) AS bloqueadores
FROM pg_stat_activity
WHERE datname = current_database()
  AND pid <> pg_backend_pid()
  AND state <> 'idle'
ORDER BY xact_start NULLS LAST;
```

La vista requiere permisos de monitoreo adecuados. Correlacionar con los logs y el ambiente: el resultado puede incluir otras aplicaciones de la misma base. No cancelar sesiones ni modificar limites globales como parte de una lectura de diagnostico.

Prisma ejecuta las consultas de una transaccion en una sola conexion; un Promise.all interno no las vuelve consultas SQL paralelas. Referencia oficial: [transacciones de Prisma Client](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions) (semantica utilizada por el cliente 5.22 del proyecto). PostgreSQL distingue espera de locks de tiempo de sentencia: [parametros de sesion](https://www.postgresql.org/docs/16/runtime-config-client.html). Este cambio no modifica esos parametros ni actualiza Prisma.

## Pruebas

- `tests/planificacion-transaccion.test.js`: presupuesto, medicion de etapas/pool/confirmacion, aislamiento concurrente, clasificacion prudente de errores, ausencia de reintentos y respuesta segura 503.
- `tests/integration/planificacion-timeout.js`: usa un adaptador con presupuesto de 5 segundos exclusivo del test; escribe una marca dentro de una transaccion real, demora con pg_sleep y comprueba expiracion, error temporal y ausencia de la marca por rollback. La API conserva sus 60 segundos.
- El recorrido externo existente vuelve a verificar guardado/cierre, anexos y fotos inmutables con las lecturas optimizadas.

```powershell
pnpm check
pnpm test:integration
# Diagnostico dirigido, despues de compilar API:
node scripts/run-integration-tests.js '--test-name-pattern=integracion externa HTTP|planificacion timeout real'
```

Evidencia local de este cambio: `pnpm check` completo aprobado (303 casos, 302 aprobados, 0 fallidos y 1 PostgreSQL opcional omitido). Diagnostico PostgreSQL dirigido aprobado: 2/2, incluido timeout real con rollback; 37 migraciones aplicadas y schema `agro_integration_test_c4b8293d02174b0e85ba2b41b31840b0` eliminado. En esa corrida, guardado de anexo de 6.332 ms (conexion 243 ms, referencias 966 ms) y cierre de 8.746 ms; son muestras de un fixture, no una medicion de capacidad ni una prueba de la causa historica. La transaccion forzada de 5 segundos vencio como se esperaba y la escritura se revirtio.

Regresion completa posterior aprobada: **26/26, 0 fallidos y 0 omitidos**, aproximadamente 1.069 segundos de tests, 37 migraciones aplicadas y eliminacion de `agro_integration_test_f26413ed7a73426aab14833a9c6b59a1` confirmada. El guardado del anexo que habia fallado tardo 7.414 ms y su cierre 11.230 ms. Aprobo tambien el timeout forzado con rollback. No se aumento el presupuesto ni se agregaron reintentos para obtener ese resultado. El origen historico de los 80,9 segundos sigue sin atribucion demostrada. Evidencia y pendientes operativos en [ESTABILIDAD_MVP.md](ESTABILIDAD_MVP.md).
