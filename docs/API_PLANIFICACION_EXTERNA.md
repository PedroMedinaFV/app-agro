# API externa de primera foto de planificacion

Implementacion: 2026-11-27. Lectura versionada de la original cerrada y sus anexos cerrados. No ejecuta operaciones en ALBOR ni publica solicitudes/cambios posteriores. Estado operativo y evidencia al final de este documento.

## Instalacion

Con la API detenida y `DATABASE_URL` apuntando al ambiente previsto, ejecutar desde la raiz:

```powershell
pnpm --filter agro-app-api db:deploy
pnpm --filter agro-app-api prisma:generate
pnpm --filter agro-app-api db:status
```

Reiniciar la API. La nueva migracion es `20261127120000_fotos_integracion_externa` (requiere las anteriores, incluida la de anexos). Crea `FotoPlanificacion`, su trigger de inmutabilidad y `CredencialExterna`. No cambia `JWT_SECRET`, no crea credenciales y no envia datos a ERP. El codigo de cierre necesita esta migracion: desplegar ambos en la misma ventana. No se aplico sobre la base operativa durante este desarrollo.

## Provisionar acceso

Un administrador del cliente gestiona las credenciales con su sesion humana (`usuarios:gestionar`). El consumidor usa exclusivamente el token externo; no debe recibir la sesion de administrador. No hay pantalla nueva de administracion de credenciales en este bloque.

| Metodo y ruta | Resultado |
| --- | --- |
| `POST /admin/integraciones-externas/credenciales` | Crea identidad; devuelve `credencial` (metadatos) y `token` una sola vez |
| `GET /admin/integraciones-externas/credenciales` | Lista metadatos del cliente de sesion, incluidos revocados; nunca tokens ni hashes |
| `POST /admin/integraciones-externas/credenciales/:id/rotar` | Cambia secreto, conserva alcance y vencimiento; el token anterior deja de servir |
| `POST /admin/integraciones-externas/credenciales/:id/revocar` | Revoca inmediatamente para nuevas validaciones; repetir es seguro |

Ejemplo en PowerShell. `AGRO_ADMIN_TOKEN` debe contener un JWT de administrador obtenido por el login existente. Todos los datos del ejemplo son ilustrativos:

```powershell
$baseApi = 'http://localhost:4000'
$headersAdmin = @{ Authorization = "Bearer $env:AGRO_ADMIN_TOKEN" }
$bodyCredencial = @{
  nombre = 'Gestion agricola - consumidor externo'
  autorizaDatosEconomicos = $true
  todosLosCampos = $false
  campoAppIds = @('ID_CAMPO_APP')
  expiraAt = '2027-12-31T23:59:59Z'
} | ConvertTo-Json
$acceso = Invoke-RestMethod -Method Post -Uri "$baseApi/admin/integraciones-externas/credenciales" -Headers $headersAdmin -ContentType 'application/json' -Body $bodyCredencial
$headersLectura = @{ Authorization = "Bearer $($acceso.token)" }
$foto = Invoke-RestMethod -Uri "$baseApi/integraciones/v1/planificaciones/ID_ORIGINAL" -Headers $headersLectura
$foto.data.planificacion
$foto.data.anexos
# Guardar el token en el gestor de secretos del consumidor, sin imprimirlo ni versionarlo.
# Para revocar:
Invoke-RestMethod -Method Post -Uri "$baseApi/admin/integraciones-externas/credenciales/$($acceso.credencial.id)/revocar" -Headers $headersAdmin -ContentType 'application/json' -Body '{}'
```

Para habilitar todos los campos usar `todosLosCampos: true` y omitir `campoAppIds`. Es un permiso para todos los campos actuales y futuros del mismo cliente; el modo de lista habilita solo los IDs elegidos y sus aliases consolidados. No se admiten campos ajenos. `autorizaDatosEconomicos: true` es obligatorio porque esta API incluye precios, costos e ingresos. `expiraAt` es opcional; si se indica debe ser futura. Para cambiar alcance crear otra credencial y revocar la anterior. Una revocada o vencida no puede rotarse para reactivarla.

El secreto aleatorio tiene 256 bits, formato `agro_ext.<uuid>.<secreto>`; solo se almacena SHA-256 y se compara en tiempo constante. El token no depende del JWT_SECRET. Listados/auditorias nunca contienen el secreto. Creacion, rotacion y revocacion se auditan y las respuestas administrativas llevan `Cache-Control: no-store`. Usar HTTPS fuera de localhost. Una consulta que ya paso la validacion puede terminar aunque se revoque su token mientras esta en vuelo.

## Consulta y contrato v1

```http
GET /integraciones/v1/planificaciones/:originalId
Authorization: Bearer <TOKEN_EXTERNO>
```

El ID corresponde a la original cerrada; se obtiene de la planificacion en App o de la API interna de planificacion con una sesion autorizada. No hay listado externo de descubrimiento en esta entrega. No acepta querystrings, filtros por cliente ni vistas de gestion. La respuesta es completa: si algun campo de la original o de cualquiera de sus anexos cerrados queda fuera del alcance, devuelve 403. No filtra lineas ni publica totales parciales. Los borradores no se incluyen.

```json
{ "data": { "planificacion": { "id": "original", "tipoDocumento": "base" }, "anexos": [] } }
```

Esta vista es abreviada. [Ejemplo completo y ficticio](ejemplos/planificacion-externa-v1.json). El tipo compartido es `FotoPlanificacionResponse` en `packages/tipos/src/integracionesExternas.ts`.

La original y cada anexo usan exactamente `FotoPlanificacion`:

| Propiedades | Significado |
| --- | --- |
| `id`, `tipoDocumento`, `campaniaErpId`, `nombre`, `descripcion` | Identidad y cabecera aprobadas |
| `planificacionOriginalId`, `numeroAnexo` | Nulos en base; ID padre y numero asignado al cerrar en anexo |
| `motivoIncorporacion`, `fechaIncorporacion` | Metadatos del anexo; fecha `YYYY-MM-DD` o null |
| `estado`, `cerradaAt`, `cerradaPor` | Siempre cerrada; instante ISO UTC y usuario de cierre cuando exista |
| `lineas` | Un registro por planteo campo/lote/actividad aprobado |
| `totales` | Sumas del documento; no combinan original y anexos |

Cada linea incluye `id`, `empresaErpId`, `campo`, `lote`, `actividad`, `cultivo`, `hectareasPlanificadas`, `rindeEstimado`, `protocolo`, `destinoVenta`, `precioVenta`, `gastosComerciales` y los cuatro resultados: `ingresoBrutoEstimado`, `ingresoNetoEstimado`, `costoProduccionEstimado`, `margenBrutoEstimado`.

Los objetos de padrones contienen IDs App, nombre/codigo y referencias ERP conocidos al cerrar. `campo.campoErpId`, `lote.loteErpId` y `actividad.actividadErpId` son null si faltaban; `cultivo` es null si no habia cultivo ERP. Otros atributos opcionales ausentes se omiten. Una vinculacion posterior no agrega retroactivamente una referencia a la foto. Los IDs historicos pueden ser aliases de IDs actuales: no deben usarse como una consulta de identidad vigente.

`protocolo` copia nombre, descripcion, costo por ha/total y etapas con labores e insumos: unidades, dosis por ha, cantidades por ha, indice de aplicacion, precios/costos utilizados y momento previsto. No se vuelve a consultar el protocolo maestro para completar el detalle. `destinoVenta`, `precioVenta` y `gastosComerciales` conservan origen manual/referencia, identificadores y supuestos del cierre.

Superficies en ha y rendimiento en tn/ha, como el editor existente; el ingreso aprobado multiplica superficie x rendimiento x precio. `precioVenta.unidad` conserva la unidad de referencia cuando existe; el contrato no agrega conversiones. Las monedas copiadas se conservan en referencias y gastos. No existe una moneda global aprobada en la cabecera actual y un precio manual puede no tener moneda/unidad explicita: **no asumir USD ni convertir/importar automaticamente importes ambiguos**. Los totales reproducen las sumas aprobadas de App, sin conversion ni redondeo adicional. `hectareasCultivo` suma superficies de lineas; con doble cultivo puede superar la superficie fisica del lote. No se exporta `margenBrutoActualizado`.

`anexos` siempre es una lista ordenada por numero. Cerrar otro anexo agrega una foto independiente; no modifica los documentos publicados. Para evitar doble carga, identificar documentos y lineas por sus IDs. Una vinculacion o actualizacion ERP, solicitud o simulacion de margen no cambia las fotos. La aplicacion externa obtiene la evolucion posterior desde ALBOR.

## Consistencia, cache y errores

El cierre guarda cabecera, lineas recalculadas, reservas de lotes, foto JSON y auditoria en una sola transaccion. Si falla la foto, se revierte el cierre. Un trigger PostgreSQL rechaza UPDATE/DELETE de fotos, incluso desde Prisma. Esta proteccion tambien impide eliminar una planificacion con foto; los scripts de limpieza deben respetar ese historial. No usar borrado para corregir una foto aprobada.

Para cierres anteriores a la migracion, la primera consulta materializa una foto solo con sus snapshots existentes y valores de cierre persistidos, bajo el mismo lock por cliente que cierres y consolidacion. Si faltan copias suficientes devuelve 409: requiere revision historica, nunca una reconstruccion con maestros actuales. Se registra `origen: snapshot_historico`; las nuevas tienen `origen: cierre`. Antes de implementar cambios posteriores sobre datos de un cierre historico, se debe conservar su foto; no sobrescribir sus columnas aprobadas.

La consulta toma ese lock y valida otra vez la credencial dentro de la transaccion; obtiene la familia y audita el uso por ID de credencial, sin guardar el payload economico. Las fotos almacenadas se devuelven como JSON del contrato v1. La version se conserva en la tabla y una incompatible da 409. El lock serializa consultas/cierres de un cliente; monitorear latencia antes de ampliar volumen. No se realiza escritura en ALBOR.

`ETag` es SHA-256 del JSON canonico de toda la respuesta. Enviar `If-None-Match` permite recibir 304 sin cuerpo; siempre se autentica y valida alcance antes de esa respuesta. Un anexo nuevo cambia el ETag; los cambios de maestros no. Se envian `Cache-Control: private, no-cache, must-revalidate` y `Vary: Authorization`. El consumidor debe revalidar y no tratar el cache como autorizacion permanente.

Con `fetch` de Node, enviar tambien `Cache-Control: max-age=0` para probar la revalidacion condicional: el cliente agrega `no-cache` por defecto en estas peticiones. Si la peticion lleva `Cache-Control: no-cache`, Express responde 200 con cuerpo aun cuando coincida el ETag; eso no significa que la foto haya cambiado. La prueba HTTP verifica ambas situaciones.

| Estado | Causa |
| --- | --- |
| 200 / 304 | Foto completa / sin cambios tras revalidacion |
| 400 | Querystring no admitida o alta de credencial invalida |
| 401 | Token faltante, humano, incorrecto, vencido/revocado o cliente inactivo |
| 403 | Permiso administrativo insuficiente o campos fuera de alcance |
| 404 | Original ajena, inexistente, borrador o ID de anexo; credencial administrativa ajena |
| 409 | Copias historicas insuficientes, version incompatible o rotacion de credencial vencida/revocada |

Los errores controlados usan `{ "error": "...", "detalle": "..." }`; no revelan datos de otra organizacion. No hay paginacion ni truncamiento en el detalle: una familia se entrega completa. Los limites de trafico y volumen deben configurarse/validarse en el despliegue para el consumidor; no se declara una prueba de carga realizada.

## Responsabilidades y validacion

- `fotos.ts`: constructor desde snapshots, persistencia en transaccion y ETag canonico.
- `credenciales.ts`: generacion/comparacion de secretos, autorizacion y ciclo de vida auditado.
- `consulta.ts`: transaccion de lectura/captura historica, familia y alcance completo; acepta un cliente transaccional para pruebas.
- Routers externo y administrativo: HTTP, cache y sesion/permisos; el externo no pasa por JWT humano ni reescritura de aliases de los padrones.
- `planificacionesPrisma.ts`: invoca la captura al cerrar base/anexo antes de confirmar la transaccion.

Pruebas locales: `pnpm check`. Casos especificos en `tests/integraciones-externas.test.js` y cierre/auditoria. Integracion HTTP/PostgreSQL en `tests/integration/integraciones-externas.js`, registrada en la suite real:

```powershell
pnpm test:integration
# Diagnostico del nuevo recorrido, despues de compilar API:
node scripts/run-integration-tests.js '--test-name-pattern=integracion externa HTTP'
```

El runner requiere `TEST_DATABASE_URL`, crea un schema temporal, aplica todas las migraciones y lo elimina; no utiliza DATABASE_URL operativa como fallback. El recorrido cubre credenciales, rotacion/revocacion/vencimiento, campos/clientes, publicacion tras cierre, borrador/anexo, cache y foto intacta ante edicion y consolidacion de lote ERP. La proteccion SQL y el HTTP real requieren esa corrida; los tests con dependencias simuladas no la reemplazan.

Evidencia 2026-11-27: suite local con 299 casos, 298 aprobados, 0 fallidos y 1 PostgreSQL opcional omitido; tipos/lint y schema Prisma validos. Tras reactivar la base, el nuevo recorrido HTTP/PostgreSQL aprobo completo en aproximadamente 137 segundos de test, con replay de las 37 migraciones. Eliminacion confirmada de `agro_integration_test_7b054e96c911483eb6164c4c2f17f393`. Se corrigieron datos del fixture y la peticion condicional de fetch, sin modificar la implementacion del endpoint. La regresion completa posterior termino con 24/25 aprobados: el caso externo fallo por timeout P2028 al guardar el anexo (transaccion de 80,9 segundos frente al limite de 60). El esquema temporal tambien se elimino. Una repeticion aislada posterior aprobo nuevamente en 133 segundos de test, con las 37 migraciones y limpieza confirmada; el timeout no se reprodujo. Son dos aprobaciones individuales y una corrida completa con un fallo, no una corrida completa verde. Queda pendiente una corrida completa sin timeout, la instalacion operativa de la migracion y un consumidor externo real. El modulo de solicitudes de cambio continua pendiente segun el roadmap. Evidencia detallada en [ESTABILIDAD_MVP.md](ESTABILIDAD_MVP.md).
