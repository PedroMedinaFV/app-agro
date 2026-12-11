# Calidad, tests y modularizacion

## Anexos de planificacion (2026-11-13)

`tests/anexos-planificacion.test.js` comprueba cierre rechazado sin borrar lineas, seleccion sin lineas, exclusiones del consolidado, origen de lineas, denominadores y doble cultivo. Las regresiones existentes de cierre/guardado incluyen ahora el bloqueo transaccional y la reserva de alcance.

`tests/integration/anexos-planificacion.js` agrega tres escenarios HTTP/PostgreSQL al runner general: borradores incompletos y retiro explicito antes de cerrar; cierre/consolidado con original intacta y permisos; cierres concurrentes y numeracion sucesiva; y consolidacion de un lote ERP con traslado de reserva/alcance y rechazo de un alias ya aprobado. Los pasos de alta y cierre forman un recorrido ordenado dentro de este bloque; para diagnosticarlo se filtra el conjunto `--test-name-pattern=anexos HTTP:`. El filtro no reemplaza la corrida completa de CI.

La implementacion reutiliza calculos/snapshots y el editor. Las politicas de documento y alcance se separan en `politicaDocumentosPlanificacion.ts`, el alta en `anexosPlanificacion.ts` y los totales puros en `packages/tipos/src/consolidadoPlanificacion.ts`. La migracion es `20261113120000_anexos_planificacion`. La evidencia y el recorrido manual pendiente estan en `ESTABILIDAD_MVP.md` y `ANEXOS_PLANIFICACION.md`.

Este documento define reglas obligatorias para que Agro App pueda crecer sin volverse fragil. Aplica a funcionalidades nuevas y a mejoras sobre funcionalidades existentes.

El estado de corte para version estable queda resumido en `docs/ESTABILIDAD_MVP.md`.

## Cobertura agregada en etapa 2 (2026-11-06)

Al cerrar la etapa 2 la suite tenia 244 tests en 42 archivos. La evidencia vigente y sus limitaciones se mantienen en `ESTABILIDAD_MVP.md`. El flujo funcional y tecnico esta documentado en [AUTENTICACION.md](AUTENTICACION.md).

| Archivo | Comportamiento protegido | Limite de la prueba |
| --- | --- | --- |
| `jwt-configuracion.test.js` | No existe fallback; clave corta/vacia impide abrir el puerto aun existiendo `.env` | Arranque de proceso sin consultas a base |
| `cargar-env.test.js` | Variables del proceso prevalecen sobre `.env`, incluyendo vacias | Archivo temporal, sin leer valores privados |
| `sesion-jwt.test.js` | HS256, ocho horas, claims validos y rechazo de expirados/firma ajena/otro algoritmo | Tokens locales de prueba |
| `auth-validaciones.test.js` | Tipos y limites, email/nombre limpios, password exacto y limite bcrypt en bytes | Validaciones puras |
| `auth-http.test.js` | HTTP real: entradas invalidas sin consultas, sesiones, errores 400/401/413/500 y ausencia de detalles privados | Resolvers reales con datos/proveedor sustituidos; sin base ni Microsoft reales |
| `middleware-errores.test.js` | Ocultar detalles incluso en 5xx controlados, validar codigos HTTP y delegar headers enviados | Middleware invocado directamente |

Se actualizaron tambien los tests existentes de email/Microsoft/middleware para usar claves explicitas validas. Los casos originales de errores de credenciales, usuario no habilitado y permisos se conservan.

## Cobertura agregada en etapa 3 (2026-11-06)

Al cerrar la parte automatizada de etapa 3 habia 258 tests en 43 archivos. `tests/mobile-offline.test.js` agrega 14 pruebas del nucleo real de mobile, compilado con `pnpm --filter agro-app-mobile test:build` a `.cache/offline-tests`. El comando raiz `pnpm test` incorpora esa compilacion despues de construir tipos/API.

Las pruebas cubren propietarios por cliente/usuario, reapertura de cola, mutaciones concurrentes, legacy sin reasignacion, corrupcion sin sobrescritura, falla y recuperacion de almacenamiento, progreso de fotos entre intentos, respuesta perdida, fallo al persistir progreso, cambio de sesion durante PUT/POST, errores parciales, confirmaciones invalidas y exclusion de sincronizaciones con altas simultaneas.

Se sustituyen persistencia y servicios de red mediante interfaces pequenas; no se duplica la implementacion para probarla. Las pruebas no garantizan permisos de camara, archivos reales, cuota AsyncStorage/localStorage o integracion con storage/base. Ver [OFFLINE.md](OFFLINE.md) y el recorrido pendiente de [MOBILE_TESTING.md](MOBILE_TESTING.md).

## Cobertura agregada en etapa 4 (2026-11-06)

Al cerrar la etapa 4: 270 tests en 46 archivos; 269 aprobados y uno omitido por requerir PostgreSQL real.

| Archivo | Escenario protegido | Limite |
| --- | --- | --- |
| `erp-ruta-sincronizar.test.js` | Cliente ocupado, ciclo compartido, errores originales frente a fallos de limpieza, exito ya confirmado y cache global ocupada | Bloqueo/servicios sustituidos |
| `erp-bloqueo-servicio.test.js` | Adquisicion ocupada, recuperacion, token/vigencia, escrituras ligadas al contexto y liberacion por propietario | Adaptador Prisma sustituido; verifica flujo y condiciones SQL, no exclusion real |
| `erp-contexto-transaccional.test.js` | Requests fuera del contexto no afectadas, transacciones anidadas y ausencia de fallback tras cierre; rango de TTL | Clientes simulados |
| `erp-bloqueo-postgres.test.js` | Dos clientes independientes, recuperacion, propietario antiguo, rollback, timeout y contencion global | Opt-in con `ERP_LOCK_TEST_DATABASE_URL`; schema temporal propio |

El primer intento fallo porque la base estaba pausada. Tras reactivarla se ejecuto por separado `erp-bloqueo-postgres.test.js`: 1 aprobado, 0 fallidos, 0 omitidos (aproximadamente 29 segundos), con creacion y eliminacion del schema temporal. La suite habitual sigue omitiendolo si no se configura su URL; ese resultado no sustituye la ejecucion explicita. [ERP_CONCURRENCIA.md](ERP_CONCURRENCIA.md) documenta la evidencia y la migracion operativa aplicada y verificada con db:status (33 migraciones, base actualizada).

## Cobertura agregada en etapa 5 (2026-11-06)

Al cerrar etapa 5: 274 tests en 48 archivos, 273 aprobados y uno omitido (PostgreSQL ERP opcional). `alcance-cliente.test.js` verifica el guard compartido y su middleware; `integration-environment.test.js` verifica configuracion explicita sin fallback operativo, prioridad del proceso y validacion estricta del nombre de schema.

Suite separada `pnpm test:integration`: 14 recorridos aprobados, 0 fallidos y 0 omitidos, usando la app Express real y PostgreSQL con fixtures en un schema nuevo. Se verifico el replay completo de 34 migraciones, la compatibilidad no-op y la eliminacion final del schema. La ultima corrida HTTP duro aproximadamente 131 segundos, sin incluir todo el tiempo de migracion.

Los recorridos cubren auth/registro/permisos, campos y tenants, precipitaciones/observaciones y auditoria, offline parcial/concurrente, cierre de recorrida, aislamiento administrativo, planificacion con snapshots/cierre y ERP con proveedor mock pero coordinador/base reales. Las pruebas reprodujeron los accesos entre clientes y timeout de cierre que se corrigieron en esta etapa.

Ver [PRUEBAS_INTEGRACION.md](PRUEBAS_INTEGRACION.md) para archivos, configuracion, limpieza, excepcion del advisory lock global de Prisma limitada al replay exclusivo y alcance fuera de la suite. La configuracion privada local no se versiona. Los tests unitarios existentes de planificacion ahora incluyen cliente de sesion en sus actores, conforme al contrato real de autorizacion.

## Cobertura y herramientas de etapa 6 (2026-11-06)

Suite rapida: 279 tests en 50 archivos; 278 aprobados, 0 fallidos y 1 omitido (PostgreSQL ERP opcional). `pnpm check` completo aprobado localmente, incluyendo lint/tipos y exportacion Expo para web/iOS/Android.

Integracion HTTP/PostgreSQL repetida tras la extraccion: 14 aprobados, 0 fallidos/omitidos, con replay de 34 migraciones y eliminacion confirmada del schema temporal. El recorrido de planificacion incluye guardado, aislamiento de clientes, snapshots y cierre.

`pnpm lint` ahora ejecuta ESLint real desde la raiz, `pnpm typecheck` comprueba los cuatro workspaces y `pnpm check` encadena lint, tipos, tests y build. Node/pnpm quedan declarados y la CI agrega un PostgreSQL descartable para integracion y exclusion ERP. Configuracion, excepciones de lint, instalacion congelada y procedimiento operativo en [ENTREGA_Y_RECUPERACION.md](ENTREGA_Y_RECUPERACION.md).

| Archivo | Regresion protegida | Limite |
| --- | --- | --- |
| `tests/mobile-react.test.js` | Formularios/pendientes por sesion, desmontaje A/B, snapshot/foto anteriores y preservacion del formulario cuando falla storage; guardar antes de sincronizar | App, pantallas y hooks reales con React; adaptadores nativos/red/storage sustituidos |
| `tests/prisma-cli.test.js` | Prioridad de entorno incluso vacio, argumentos sin shell, propagacion de fallo/terminacion/error de inicio | CLI inyectado; no aplica migraciones |

`tests/helpers/mobile-react.js` transpila los TS/TSX reales en memoria y los carga con sustituciones explicitas de adaptadores. El chequeo TypeScript se ejecuta por separado; no se duplica la logica de los hooks. Se fija `react-test-renderer` a la version de React instalada para aprovechar el runner Node existente sin agregar Jest. Este renderer emite un aviso de deprecacion; no se oculta. Es un limite de esta cobertura: al introducir una suite UI nativa completa, migrar a Testing Library, segun la [recomendacion de React](https://react.dev/warnings/react-test-renderer). No se considera validacion en Android/iOS.

La extraccion API conserva los tests existentes de contratos, guardado/cierre y auditoria; la suite HTTP/PostgreSQL vuelve a ejecutar el recorrido con snapshots. El detalle de responsabilidades y garantias esta en [MODULOS_MOBILE_PLANIFICACION.md](MODULOS_MOBILE_PLANIFICACION.md). El recorrido de dispositivo de etapa 3 sigue pendiente.

## Correccion de identidad App/ERP (2026-11-06)

Revision 2026-11-13: `tests/padrones-datos-maestros.test.js` comprueba relaciones por cliente, padres/unidades ausentes, superficies invalidas, valores null/cero y exclusion de precios/costos/monedas de la proyeccion maestra. `tests/integration/padrones-maestros.js` se registra en la suite HTTP: seis padrones por dos puntos de vinculacion (12 casos), datos ERP persistidos, consolidacion y aliases, preservacion de clasificaciones/importes/monedas propios, y refresco sin modificar provisorios ni otros clientes. El origen ERP de nombre/codigo no altera la prioridad del ID App canonico en selectores. Matriz y modulos en `AUDITORIA_VINCULACION_PADRONES.md`.

`tests/padrones-identidad.test.js` agrega cuatro regresiones: una sola opcion App/ERP por identidad conservando el nombre editado; IDs nuevos por cliente sin colisiones por separadores; reconocimiento de copias historicas/nuevas y respeto de ediciones; eliminacion de copia absorbida del estado visible. No se fusionan homonimos sin vinculo confirmado.

`tests/padrones-api-rutas.test.js` agrega dos pruebas de los adaptadores reales transpilados: los siete guardados web codifican el ID como un unico segmento de URL sin modificar JSON, y la consulta de ficha mobile conserva el ID escapado y el token. Evita que Express decodifique parte de un ID materializado como si fuera sintaxis de ruta. Los limites de red se sustituyen; los aliases y consultas HTTP reales se cubren en integracion. `pnpm check` completo repetido el 2026-11-10: 285 tests, 284 aprobados/1 omitido, lint/tipos/builds correctos.

La integracion agrega consolidacion y rollback de los siete padrones contra PostgreSQL real, aliases para pendientes offline/consultas con IDs anteriores, aislamiento por cliente, zona provisoria con sugerencia y copia materializada, aceptacion de notificacion y rechazo de copia editada. Tambien verifica idempotencia y ciclos de vinculacion con materializacion de dos clientes. Reproduce los defectos funcionales; no se limita a contar opciones ni a mocks de SQL.

La guia [IDENTIDAD_PADRONES_ERP.md](IDENTIDAD_PADRONES_ERP.md) documenta superficies revisadas, contratos, persistencia, transacciones, migracion, preflight y limites manuales. La instalacion operativa requiere aplicar la nueva migracion y reiniciar; los tests usan schemas temporales propios.

## Principio

Cada feature debe entregar cuatro cosas juntas:

- comportamiento funcionando;
- tests proporcionales al riesgo;
- codigo modular y reutilizable.
- documentacion funcional y tecnica actualizada.

No alcanza con que compile. Una funcionalidad queda realmente lista cuando puede evolucionar sin romper permisos, datos de otros clientes, flujos mobile/offline ni pantallas relacionadas.

## SOLID y limites de responsabilidad

- Responsabilidad unica: separar transporte HTTP, reglas de negocio, persistencia y presentacion. Extraer por motivo de cambio, no solo por cantidad de lineas.
- Abierto/cerrado: permitir variantes mediante composicion cuando hay una necesidad concreta; evitar modificar una cadena de condicionales en varios modulos por cada variante.
- Sustitucion: adaptadores intercambiables deben conservar contratos, reglas de errores y garantias de aislamiento e idempotencia.
- Segregacion de interfaces: definir dependencias pequenas por caso de uso; no obligar a un servicio a conocer toda la API de un proveedor.
- Inversion de dependencias: aislar infraestructura en limites utiles y permitir inyectar dependencias en servicios de riesgo. Los resolvers con dependencias explicitas existentes son una referencia.

Reutilizar contratos y helpers existentes antes de crear nuevos. Introducir abstracciones cuando reduzcan acoplamiento real o permitan validar reglas sin infraestructura; no crear capas vacias por uniformidad. Estas son pautas de evolucion: no implican que todo el codigo existente ya cumpla SOLID.

## Documentacion obligatoria por funcionalidad

Actualizar el documento existente del dominio; crear uno nuevo si el tema no tiene lugar claro. El README es el indice de entrada y `ARQUITECTURA_PROYECTO.md` describe el mapa vigente.

Cada cambio debe permitir entender:

1. Problema, usuarios y alcance de la funcionalidad.
2. Flujo principal, reglas de negocio, permisos y alcance por cliente/campo.
3. Modulos, contratos, endpoints y persistencia involucrados.
4. Configuracion, migraciones, errores, reintentos y recuperacion cuando apliquen.
5. Como verificarlo: pruebas, comandos, resultados y limitaciones pendientes.

Registrar decisiones relevantes con motivo y consecuencias en `DECISIONES.md`. Comentar el por que de restricciones no evidentes en el codigo; evitar repetir lo que ya expresa la implementacion. Un cambio solo esta terminado cuando su documentacion corresponde al comportamiento entregado y distingue lo probado de lo pendiente.

## Bloque de tests por feature

Toda feature nueva debe incluir un bloque de tests fuerte. Para features existentes, cada cambio relevante debe agregar o mejorar tests del modulo tocado.

El bloque minimo esperado es:

- tests de reglas puras en `utils`, helpers o servicios sin dependencias externas;
- tests de servicios backend cuando hay validaciones de dominio, permisos, alcance por cliente/campo, auditoria, idempotencia o transacciones;
- tests de contratos/serializacion cuando cambia una respuesta consumida por web o mobile;
- tests de componentes o hooks cuando una pantalla contiene estados complejos, filtros, acciones masivas o flujos de guardado;
- tests de sincronizacion/offline cuando el flujo acepta reintentos, adjuntos, errores parciales o registros pendientes.

Si una capa queda sin test automatico por limitacion tecnica momentanea, debe quedar documentado en el PR o en el doc del modulo con:

- que no se pudo automatizar;
- como se valido manualmente;
- que test debe agregarse despues.

## Documentacion de tests

Cada modulo debe documentar sus tests relevantes en el documento funcional/tecnico correspondiente o en una seccion de este documento si todavia no tiene doc propio.

El objetivo no es repetir el codigo del test, sino dejar claro que comportamiento protege. La documentacion debe permitir que una persona nueva entienda rapidamente:

- que regla se esta validando;
- por que importa;
- que entrada o escenario se usa;
- que resultado se espera;
- donde vive el test automatico.

Formato recomendado:

| Test | Archivo | Valida | Escenario | Resultado esperado |
| --- | --- | --- | --- | --- |
| `nombre del test` | `ruta/al/test` | Regla protegida | Datos o flujo probado | Resultado observable |

Ejemplo:

| Test | Archivo | Valida | Escenario | Resultado esperado |
| --- | --- | --- | --- | --- |
| `rechaza observacion fuera del campo asignado` | `apps/api/src/services/observaciones/*.test.ts` | Alcance por campo del operador | Usuario operador intenta crear observacion sobre lote no asignado | Backend responde error de permisos y no persiste nada |
| `calcula margen bruto de linea` | `apps/web/src/utils/planificacion/*.test.ts` | Formula economica de planificacion | Hectareas, rinde, precio, costo productivo y gastos comerciales conocidos | Margen bruto coincide con el valor esperado |
| `no duplica pendiente offline al reintentar` | `apps/mobile/src/services/*.test.ts` | Idempotencia mobile/offline | Registro con `registroMovilId` se sincroniza dos veces | El backend conserva un solo registro sincronizado |

Cuando se agrega un test por bug corregido, documentar el caso con una descripcion concreta del problema que evita. Ejemplo: "evita que un operador vea observaciones de otro cliente" es mejor que "test de permisos".

Los tests triviales no necesitan documentacion individual. Si un helper tiene muchos casos pequenos, se puede documentar el grupo:

| Test | Archivo | Valida | Escenario | Resultado esperado |
| --- | --- | --- | --- | --- |
| `formatters` | `apps/web/src/utils/formatters.test.ts` | Formato de fecha, moneda y numeros | Valores validos, vacios y decimales con coma | La UI muestra formatos consistentes sin duplicar logica |

### Catalogo inicial

| Test | Archivo | Valida | Escenario | Resultado esperado |
| --- | --- | --- | --- | --- |
| `admin conserva permisos criticos de configuracion, cierre y auditoria` | `tests/auth-permisos.test.js` | Matriz base de permisos del rol admin | Se consulta el set de permisos de `admin` | Incluye configurar ERP, gestionar usuarios, cerrar planificacion y leer auditoria |
| `operador_campo puede cargar registros operativos pero no configurar planificacion` | `tests/auth-permisos.test.js` | Separacion entre operacion de campo y administracion | Se consultan permisos de `operador_campo` | Puede crear/sincronizar registros operativos y no puede configurar planificacion ni leer auditoria |
| `rol desconocido cae a permisos de operador_campo` | `tests/auth-permisos.test.js` | Fallback seguro de rol | Se pide permisos para un rol inexistente | Devuelve los permisos de `operador_campo` |
| `requierePermiso bloquea a un operador sin permiso administrativo` | `tests/middleware-permisos.test.js` | Middleware de autorizacion backend | Operador intenta usar `planificacion:configurar` | Responde 403 y no ejecuta `next` |
| `requierePermiso permite avanzar a un admin con permiso requerido` | `tests/middleware-permisos.test.js` | Middleware de autorizacion backend | Admin usa `planificacion:configurar` | Ejecuta `next` sin respuesta de error |
| `requiereAlgunPermiso permite avanzar si el rol tiene al menos uno de los permisos` | `tests/middleware-permisos.test.js` | Autorizacion por permisos alternativos | Responsable de compras requiere `auditoria:leer` o `costos:gestionar` | Ejecuta `next` porque tiene `costos:gestionar` |
| `autenticacionBasica rechaza requests sin Bearer token` | `tests/middleware-autenticacion.test.js` | Barrera de autenticacion backend | Request sin header `Authorization` | Responde 401 y no ejecuta `next` |
| `autenticacionBasica rechaza token invalido o expirado` | `tests/middleware-autenticacion.test.js` | Validacion de JWT | Request con token invalido | Responde 401 y no ejecuta `next` |
| `autenticacionBasica carga usuario y permite avanzar con token valido` | `tests/middleware-autenticacion.test.js` | Propagacion de identidad autenticada | Request con JWT valido | Carga `req.user` y ejecuta `next` |
| `resolverRegistroEmail rechaza correo ya registrado sin hashear password` | `tests/auth-email.test.js` | Registro email ante duplicados | Email ya existente | Responde 400 sin hashear password ni crear usuario |
| `resolverRegistroEmail crea usuario, emite token y permisos` | `tests/auth-email.test.js` | Alta por email exitosa | Usuario nuevo con nombre y password | Hashea password, crea usuario y devuelve JWT/permisos |
| `resolverLoginEmail rechaza usuario inexistente sin comparar password` | `tests/auth-email.test.js` | Login email ante usuario inexistente | Email no registrado | Responde 401 sin comparar password |
| `resolverLoginEmail rechaza cuenta Microsoft sin password local` | `tests/auth-email.test.js` | Separacion de cuentas Microsoft/email | Usuario existente sin password local | Responde 401 indicando login Microsoft |
| `resolverLoginEmail rechaza password invalido` | `tests/auth-email.test.js` | Login email ante password incorrecto | Comparacion de password falla | Responde 401 sin emitir sesion |
| `resolverLoginEmail devuelve sesion con token y permisos si password es valido` | `tests/auth-email.test.js` | Login email exitoso | Password valido para usuario con cliente y rol | Devuelve JWT, usuario serializado y permisos del rol |
| `obtenerClientIdMicrosoft exige client id configurado` | `tests/microsoft-identity.test.js` | Configuracion obligatoria para login Microsoft | Falta `MICROSOFT_CLIENT_ID` | Lanza error operativo antes de validar tokens |
| `obtenerClientIdMicrosoft devuelve el client id del entorno` | `tests/microsoft-identity.test.js` | Lectura de configuracion Microsoft | `MICROSOFT_CLIENT_ID` definido | Devuelve el valor configurado |
| `validarIssuerMicrosoft reemplaza tenant dinamico y rechaza issuer distinto` | `tests/microsoft-identity.test.js` | Validacion de issuer por tenant | Issuer con `{tenantid}` y tokens de tenant correcto/incorrecto | Acepta solo el issuer esperado |
| `extraerIdentidadMicrosoft usa email, preferred_username o upn y conserva nombre` | `tests/microsoft-identity.test.js` | Normalizacion de identidad Microsoft | Payload verificado con distintos campos de email | Devuelve `microsoftId`, email y nombre esperados |
| `extraerIdentidadMicrosoft exige sub y email usable` | `tests/microsoft-identity.test.js` | Rechazo de payload incompleto | Payload sin `sub` o sin email | Lanza error controlado |
| `resolverLoginMicrosoft responde 400 si falta idToken` | `tests/auth-microsoft.test.js` | Contrato HTTP de login Microsoft | Solicitud sin token de Microsoft | Responde 400 y no valida identidad ni consulta usuarios |
| `resolverLoginMicrosoft normaliza email y rechaza usuarios no habilitados` | `tests/auth-microsoft.test.js` | Alta previa obligatoria para Microsoft | Identidad valida con email no registrado | Responde 403 y no enlaza identidad |
| `resolverLoginMicrosoft rechaza usuario existente sin cliente asociado` | `tests/auth-microsoft.test.js` | Aislamiento multi-cliente en login Microsoft | Usuario existe pero no tiene `clienteId` | Responde 403 y no emite sesion |
| `resolverLoginMicrosoft rechaza email enlazado a otra identidad Microsoft` | `tests/auth-microsoft.test.js` | Proteccion contra takeover de cuenta | Email existente con otro `microsoftId` | Responde 403 y no actualiza usuario |
| `resolverLoginMicrosoft actualiza identidad y devuelve token con permisos` | `tests/auth-microsoft.test.js` | Login Microsoft exitoso | Usuario habilitado con cliente e identidad compatible | Enlaza `microsoftId`, emite JWT y permisos del rol |
| `resolverLoginMicrosoft propaga errores del validador de Microsoft` | `tests/auth-microsoft.test.js` | Manejo de token Microsoft invalido | Falla la validacion criptografica/issuer/audience | Propaga error sin consultar ni actualizar usuarios |
| `manejadorErrores responde 413 controlado cuando el JSON supera el limite` | `tests/middleware-errores.test.js` | Respuesta controlada ante payload grande | Error `entity.too.large` de body parser | Responde 413 con mensaje operativo |
| `manejadorErrores no expone detalle interno para errores sin statusCode` | `tests/middleware-errores.test.js` | Fallback de errores no controlados | Error comun sin `statusCode` | Responde 500 con error generico |
| `manejadorErrores respeta statusCode y mensaje de errores controlados` | `tests/middleware-errores.test.js` | Respuestas de errores de dominio | Error con `statusCode = 403` | Responde 403 con mensaje controlado |
| `normalizarLimiteAuditoria aplica default, truncado y rango seguro` | `tests/auditoria-servicio.test.js` | Paginacion segura de auditoria | Limites vacios, no finitos, decimales, negativos y excesivos | Devuelve default 100 o limita el rango entre 1 y 300 |
| `construirWhereAuditoria solo incluye filtros presentes` | `tests/auditoria-servicio.test.js` | Filtros de lectura de auditoria | Cliente, entidad, accion, usuario y limite opcional | Construye `where` solo con filtros aplicables y no mezcla `limite` |
| `mapearEventoAuditoria enriquece usuario y omite nulos operativos` | `tests/auditoria-servicio.test.js` | Respuesta serializable de auditoria | Evento con usuario existente y valores nulos | Agrega email/nombre, omite nulos y serializa fecha ISO |
| `mapearEventoAuditoria tolera eventos sin usuario asociado` | `tests/auditoria-servicio.test.js` | Robustez de eventos historicos o sistemicos | Evento sin `usuarioId` | Devuelve evento valido sin datos de usuario |
| `listarEventosAuditoriaConCliente pagina, filtra por cliente y resuelve usuarios usados` | `tests/auditoria-servicio.test.js` | Consulta de auditoria con cliente Prisma inyectado | Eventos de un cliente con usuario repetido y un evento sin usuario | Usa filtro por cliente, `take` normalizado y consulta usuarios unicos |
| `resolverConsultaAuditoria responde 403 si no puede determinar cliente` | `tests/auditoria-ruta.test.js` | Borde HTTP multi-cliente de auditoria | Request autenticado sin `clienteId` | Responde 403 y no consulta el servicio de auditoria |
| `resolverConsultaAuditoria fuerza cliente autenticado y pasa filtros al servicio` | `tests/auditoria-ruta.test.js` | Contrato del endpoint `GET /auditoria` | Query con entidad, accion, usuario y limite | Usa el `clienteId` autenticado y pasa filtros saneados al servicio |
| `resolverFichaLoteOperativo pasa lote y usuario operativo al servicio` | `tests/rutas-operativas-smoke.test.js` | Smoke test de ruta operativa de ficha | Request con lote y usuario autenticado | Responde 200 y delega lote, cliente y rol al servicio |
| `resolverObtenerArchivosGeograficosLote exige cliente y delega listado` | `tests/rutas-operativas-smoke.test.js` | Smoke test de listado de archivos geograficos | Request sin y con `clienteId` | Sin cliente responde 401; con cliente delega lote y cliente |
| `resolverCrearUrlSubidaArchivoGeograficoLote pasa body y usuario auditoria` | `tests/rutas-operativas-smoke.test.js` | Smoke test de URL de subida geografica | Request con archivo y usuario autenticado | Responde 200 y delega body junto al usuario de auditoria |
| `resolverGuardarArchivoGeograficoLote responde 201 y delega guardado` | `tests/rutas-operativas-smoke.test.js` | Smoke test de guardado geografico | Request con archivo geografico y origen | Responde 201 y delega body junto al usuario de auditoria |
| `resolvers NDVI pasan usuario operativo y parametros correctos` | `tests/rutas-operativas-smoke.test.js` | Smoke tests de endpoints NDVI | Guardado, historial, ultimo y consulta por id | Responden status esperado y delegan parametros/usuario operativo |
| `limpiarTextoVisible recorta y colapsa espacios visibles` | `tests/usuarios-validaciones.test.js` | Normalizacion base de usuarios | Nombre con espacios repetidos | Devuelve texto visible consistente |
| `normalizarEmail recorta, colapsa espacios y pasa a minusculas` | `tests/usuarios-validaciones.test.js` | Normalizacion de identidad por email | Email con mayusculas y espacios | Devuelve email normalizado para evitar duplicados |
| `normalizarRol conserva roles validos y cae seguro a operador_campo` | `tests/usuarios-validaciones.test.js` | Fallback seguro de roles | Rol valido y rol desconocido | Conserva roles conocidos y transforma desconocidos a `operador_campo` |
| `rolTieneTodosLosCampos habilita acceso total solo a roles administrativos` | `tests/usuarios-validaciones.test.js` | Alcance operativo por rol | Roles admin, planificador, compras y operador | Solo roles administrativos tienen acceso global |
| `camposAsignadosPorDefecto devuelve null para roles globales y lista vacia para operador` | `tests/usuarios-validaciones.test.js` | Fallback de asignacion de campos | Usuario con rol global, operador o rol desconocido | Global devuelve `null`, operador/desconocido devuelve lista vacia |
| `validarPasswordTemporal recorta password y exige minimo ocho caracteres` | `tests/usuarios-validaciones.test.js` | Seguridad minima de alta de usuarios | Password vacio, valido o corto | Omite vacio, recorta valido y rechaza corto |
| `validarUsuarioRequest normaliza email, nombre, rol y password temporal` | `tests/usuarios-validaciones.test.js` | Preparacion de request de usuario admin | Request con datos espaciados | Devuelve datos normalizados antes de persistir |
| `validarUsuarioRequest rechaza email invalido y aplica fallback seguro de rol` | `tests/usuarios-validaciones.test.js` | Validacion de usuario admin | Email sin arroba y rol desconocido | Lanza error por email o cae a `operador_campo` |
| `mapearUsuarioAdmin serializa usuario y campos asignados` | `tests/usuarios-admin.test.js` | Contrato de resumen admin de usuarios | Usuario persistido con asignacion de campo | Serializa fechas y devuelve campos asignados |
| `guardarUsuarioAdminEnTransaccion exige sesion con cliente` | `tests/usuarios-admin.test.js` | Seguridad multi-cliente en ABM usuarios | Admin sin `clienteId` intenta guardar usuario | Responde error 401 antes de consultar o persistir |
| `guardarUsuarioAdminEnTransaccion bloquea modificar usuario de otro cliente` | `tests/usuarios-admin.test.js` | Aislamiento por cliente en edicion de usuarios | Usuario existente pertenece a otro cliente | Responde 403 sin upsert, hash ni auditoria |
| `guardarUsuarioAdminEnTransaccion rechaza email duplicado antes de hashear` | `tests/usuarios-admin.test.js` | Unicidad de email en ABM usuarios | Otro usuario ya usa el email normalizado | Responde 409 sin hashear ni guardar |
| `guardarUsuarioAdminEnTransaccion crea usuario, hashea password temporal y audita` | `tests/usuarios-admin.test.js` | Alta de usuario administrada | Usuario nuevo con password temporal | Hashea password, crea usuario y audita accion `crear` |
| `guardarUsuarioAdminEnTransaccion actualiza usuario sin pisar password si no hay temporal` | `tests/usuarios-admin.test.js` | Edicion segura de usuario | Usuario existente sin nueva password temporal | Actualiza datos, conserva password y audita accion `actualizar` |
| `mapearAsignacionUsuarioCampo serializa asignacion y omite asignadoPor nulo` | `tests/usuarios-asignacion-campos.test.js` | Contrato de asignacion campo-usuario | Fila persistida sin asignador | Serializa fecha y omite `asignadoPor` nulo |
| `reemplazarAsignacionesUsuarioConDeps rechaza usuario inexistente o de otro cliente` | `tests/usuarios-asignacion-campos.test.js` | Seguridad multi-cliente en asignacion de campos | Usuario no pertenece al cliente indicado | Responde 403 sin transaccion ni auditoria |
| `reemplazarAsignacionesUsuarioConDeps rechaza campos fuera del cliente` | `tests/usuarios-asignacion-campos.test.js` | Validacion de campos ERP asignables | Solicitud contiene campo no vinculado al cliente | Responde 403 antes de reemplazar asignaciones |
| `reemplazarAsignacionesUsuarioConDeps permite vaciar asignaciones y audita` | `tests/usuarios-asignacion-campos.test.js` | Limpieza de alcance operativo | Admin guarda lista vacia de campos | Borra asignaciones y audita `camposAsignados: 0` |
| `reemplazarAsignacionesUsuarioConDeps reemplaza campos validos dentro de transaccion` | `tests/usuarios-asignacion-campos.test.js` | Reemplazo atomico de campos asignados | Dos campos validos para el cliente | Borra anteriores, inserta nuevas y audita antes/despues |
| `obtenerSuperficieInicialLote usa la productiva sin superar la total` | `tests/planificacion-helpers.test.js` | Superficie inicial sugerida para planificacion | Lote con superficie productiva menor o mayor que total | Usa la productiva y nunca supera la total |
| `lineaPlanificacionEstaCompleta exige protocolo, destino, hectareas, rinde y precio positivos` | `tests/planificacion-helpers.test.js` | Criterio de linea completa | Linea completa y variantes con datos faltantes | Solo la linea con todos los campos requeridos queda completa |
| `obtenerClavesDuplicadas detecta duplicados por campania, campo, lote y actividad` | `tests/planificacion-helpers.test.js` | Regla de duplicados de planificacion | Dos lineas comparten lote/actividad en una campania | Devuelve la clave duplicada esperada |
| `calcularResumenPlanificacion suma margen, ingreso, costo y solo hectareas con protocolo` | `tests/planificacion-helpers.test.js` | Totales del resumen de planificacion | Lineas con y sin protocolo | Suma montos y solo cuenta hectareas planificadas con protocolo |
| `calcularGastosComercialesLinea combina items por tonelada y por hectarea` | `tests/planificacion-helpers.test.js` | Calculo de gastos comerciales | Items `Tn` y `Ha` sobre una linea con produccion conocida | Devuelve la suma esperada por tonelada y hectarea |
| `recalcularLineaPlanificacion recalcula ingreso neto, costo y margen con protocolo y gastos` | `tests/planificacion-helpers.test.js` | Formula economica de linea | Linea con rinde, precio, gasto comercial y costo de protocolo | Recalcula ingreso bruto, gasto, neto, costo y margen |
| `calcularCostoLaborProtocolo multiplica cantidad, costo unitario e indice` | `tests/planificacion-helpers.test.js` | Formula de costo de labor en protocolo | Labor con cantidad, costo unitario e indice conocidos | Devuelve costo por hectarea esperado |
| `calcularCostoInsumoProtocolo multiplica dosis, precio e indice` | `tests/planificacion-helpers.test.js` | Formula de costo de insumo en protocolo | Insumo con dosis, precio e indice conocidos | Devuelve costo por hectarea esperado |
| `calcularCostoProtocolo suma labores e insumos de todas las etapas` | `tests/planificacion-helpers.test.js` | Costo total de protocolo | Protocolo con varias etapas, labores e insumos | Devuelve la suma completa de costos por hectarea |
| `validarFechasProtocolo exige dias relativos enteros y siembra en dia cero` | `tests/protocolos-validaciones.test.js` | Reglas de fechas relativas de protocolos | Protocolo relativo con etapa Siembra, dias no enteros o siembra distinta de cero | Lanza error controlado o permite el protocolo valido |
| `validarFechasProtocolo exige fecha objetivo en protocolos absolutos` | `tests/protocolos-validaciones.test.js` | Reglas de fechas absolutas de protocolos | Protocolo absoluto con etapa sin `fechaObjetivo` | Lanza error controlado |
| `validarItemsProtocolo exige estadio e indices de aplicacion entre cero y uno` | `tests/protocolos-validaciones.test.js` | Integridad de etapas, labores e insumos | Etapa sin estadio o items con indice fuera de rango | Lanza error controlado |
| `validarProtocolo exige cabecera minima y delega fechas e items` | `tests/protocolos-validaciones.test.js` | Cabecera y reglas completas de protocolo | Protocolo sin cliente, campania, actividad o etapa invalida | Lanza error controlado |
| `aplicarCostosDesdePadrones actualiza labores e insumos y recalcula costo por hectarea` | `tests/protocolos-validaciones.test.js` | Recalculo de costos desde padrones app | Labor e insumo vinculados a padrones con costos actuales | Actualiza nombres, unidades, precios y costos por ha |
| `aplicarCostosDesdePadrones recalcula costos aun sin padron asociado` | `tests/protocolos-validaciones.test.js` | Fallback de costos manuales de protocolo | Labor sin servicio e insumo sin padron encontrado | Recalcula costo por ha con los datos del item |
| `validarCabeceraPlanificacion exige cliente y campania y bloquea estados finales por guardado comun` | `tests/planificacion-validaciones.test.js` | Guardado de planificacion por endpoint correcto | Planificacion sin cliente/campania o con estado final | Lanza error controlado |
| `validarLineasPlanificacion permite hectareas cero en borrador pero no en cierre` | `tests/planificacion-validaciones.test.js` | Regla de cierre vs borrador | Linea con cero hectareas | Borrador pasa, cierre falla |
| `validarLineasPlanificacion rechaza lote inexistente o hectareas mayores a superficie total` | `tests/planificacion-validaciones.test.js` | Integridad lote/superficie | Linea apunta a lote faltante o excede superficie | Lanza error controlado |
| `validarLineasPlanificacion rechaza valores economicos negativos o no finitos` | `tests/planificacion-validaciones.test.js` | Saneamiento economico antes de persistir | Rinde negativo o precio `NaN` | Lanza error controlado |
| `validarLineasPlanificacion rechaza duplicados por campania, campo, lote y actividad` | `tests/planificacion-validaciones.test.js` | Regla de duplicados del escenario | Dos lineas con misma clave productiva | Lanza error controlado |
| `validarPlanificacionTieneLineasParaCierre exige al menos una linea` | `tests/planificacion-validaciones.test.js` | Cierre de escenario no vacio | Planificacion sin lineas | Lanza error controlado |
| `recalcularLineaPlanificacionPersistida recalcula bruto, neto y margen preservando margen actualizado existente` | `tests/planificacion-validaciones.test.js` | Valores persistidos de linea | Linea con valores base y margen actualizado previo | Recalcula margen planificado y preserva margen actualizado |
| `congelarLineaPlanificacionParaCierre marca la linea cerrada y recalcula importes desde supuestos copiados` | `tests/planificacion-validaciones.test.js` | Freeze economico de linea al cierre | Linea aprobada con precio, rinde, gastos y costo copiados | Marca `cerrada` y recalcula bruto, neto y margen desde esos supuestos |
| `congelarPlanificacionParaCierre convierte el escenario en original y cierra todas las lineas` | `tests/planificacion-validaciones.test.js` | Freeze del escenario elegido | Planificacion aprobada con lineas en distintos estados | Devuelve planificacion `cerrada`, `escenarioOriginal = true` y lineas cerradas |
| `extraerSupuestosCongeladosLinea deja explicito el snapshot economico que no debe cambiar por padrones futuros` | `tests/planificacion-validaciones.test.js` | Contrato de datos congelados MVP | Linea cerrada con referencias ERP, precio, gasto, protocolo, rinde, hectareas y margenes | Expone el snapshot economico que debe permanecer estable aunque cambien padrones |
| `cerrarPlanificacionEnTransaccion congela lineas y audita el cierre con antes y despues` | `tests/planificacion-cierre-auditoria.test.js` | Flujo transaccional de cierre | Planificacion aprobada, usuario, origen y motivo | Congela lineas, cierra cabecera y registra auditoria `cerrar` con valores antes/despues |
| `cerrarPlanificacionEnTransaccion audita escenarios alternativos deshabilitados` | `tests/planificacion-cierre-auditoria.test.js` | Trazabilidad de escenarios alternativos | Cierre con otro escenario activo en la misma campania | Deshabilita alternativo y registra auditoria `deshabilitar_escenarios_alternativos` |
| `cerrarPlanificacionEnTransaccion rechaza planificacion ya cerrada sin auditar cambios` | `tests/planificacion-cierre-auditoria.test.js` | Idempotencia y bloqueo de cierre repetido | Planificacion ya cerrada | Lanza error 409 y no actualiza lineas ni registra auditorias nuevas |
| `guardarPlanificacionEnTransaccion audita y bloquea edicion de planificacion cerrada` | `tests/planificacion-guardado-auditoria.test.js` | Trazabilidad de intento de edicion bloqueado | Usuario intenta guardar cambios sobre planificacion cerrada | Registra auditoria `bloquear_edicion`, devuelve 409 y no toca cabecera ni lineas |
| `guardarPlanificacionEnTransaccion usa motivo default al bloquear edicion de planificacion deshabilitada` | `tests/planificacion-guardado-auditoria.test.js` | Auditoria de escenarios deshabilitados | Usuario intenta modificar un escenario deshabilitado por cierre de otro | Registra motivo default, conserva `escenarioBloqueadoPorId` y no persiste cambios |
| `prepararPrecioReferencia limpia destino y fuerza cliente del usuario autenticado` | `tests/comercial-validaciones.test.js` | Alcance por cliente y normalizacion de precio | Precio con cliente en payload y usuario autenticado con otro cliente | Usa el cliente autenticado y limpia el destino |
| `validarPrecioReferencia exige especie, destino, valor no negativo, moneda y unidad` | `tests/comercial-validaciones.test.js` | Datos minimos de precio de referencia | Precio sin especie, destino, moneda o con valor negativo | Lanza error controlado antes de persistir |
| `prepararDestinoReferencia normaliza nombre, clave y descripcion` | `tests/comercial-validaciones.test.js` | Normalizacion de destinos de venta | Destino con espacios extra y acentos | Genera nombre visible limpio y clave normalizada |
| `destinos con diferencias de tildes, mayusculas y espacios comparten clave sin perder su nombre visible` | `tests/comercial-validaciones.test.js` | Identidad del destino independiente del texto visible | Variantes de Bahia Blanca y clave enviada por cliente incorrecta | Conserva cada nombre limpio y recalcula la misma clave `BAHIA BLANCA` |
| `validarDestinoReferencia bloquea ERP, puerto y modificaciones de otro cliente` | `tests/comercial-validaciones.test.js` | Proteccion de padrones ERP y alcance por cliente | Destino ERP, puerto ERP o usuario de otro cliente | Lanza error 403 y evita la edicion |
| `prepararGastoComercial limpia cabecera e items y normaliza moneda` | `tests/comercial-validaciones.test.js` | Normalizacion de gastos comerciales | Gasto con textos espaciados, destino e item manual | Limpia cabecera, item, observaciones y moneda |
| `validarGastoComercial exige cabecera completa e items validos` | `tests/comercial-validaciones.test.js` | Datos minimos de gastos comerciales | Gasto sin cliente, empresa, campania, actividad, descripcion o items | Lanza error controlado |
| `validarItemGastoComercial rechaza concepto incompleto, valor negativo, unidad y moneda invalidos` | `tests/comercial-validaciones.test.js` | Integridad de items de gasto comercial | Item sin concepto, con valor negativo, unidad invalida o sin moneda | Lanza error controlado |
| `prepararConceptoGastoComercial genera codigo normalizado desde nombre` | `tests/comercial-validaciones.test.js` | Normalizacion de conceptos comerciales | Concepto sin codigo con nombre acentuado | Genera codigo y nombre normalizado sin acentos |
| `validarConceptoGastoComercial exige cliente, nombre, codigo, unidad y alcance por cliente` | `tests/comercial-validaciones.test.js` | Integridad y permisos de conceptos comerciales | Concepto incompleto o usuario de otro cliente | Lanza error controlado o 403 segun corresponda |
| `normalizarCodigo limpia espacios, acentos y mayusculas` | `tests/padrones-app-validaciones.test.js` | Normalizacion compartida de padrones propios | Codigo con espacios repetidos y acentos | Devuelve clave visible consistente para comparar |
| `prepararZonaApp fuerza empresa global, codigo y estado segun vinculacion ERP` | `tests/padrones-app-validaciones.test.js` | Preparacion de zonas propias | Zona manual o vinculada a ERP | Usa empresa global, codigo normalizado y estado correcto |
| `validarZonaAppBasica exige cliente, nombre, estado valido y mismo cliente` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de zonas | Zona incompleta, estado invalido o usuario de otro cliente | Lanza error controlado o 403 |
| `prepararCampoApp normaliza codigo y marca vinculado si tiene campo ERP` | `tests/padrones-app-validaciones.test.js` | Preparacion de campos propios | Campo con nombre/codigo espaciado y `campoErpId` | Limpia textos, normaliza codigo y marca `vinculado_erp` |
| `validarCampoAppBasico exige cliente, empresa, nombre y alcance por cliente` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de campos | Campo sin cliente, empresa, nombre o usuario de otro cliente | Lanza error controlado o 403 |
| `obtenerIdZonaDesdeErpId extrae id numerico de claves ERP de zona` | `tests/padrones-app-validaciones.test.js` | Comparacion campo ERP contra zona ERP | Clave ERP valida y clave sin patron esperado | Devuelve id numerico o `undefined` |
| `prepararLoteApp normaliza codigo, superficies numericas y estado ERP` | `tests/padrones-app-validaciones.test.js` | Preparacion de lotes propios | Lote con superficies string y `loteErpId` | Convierte superficies, limpia nombre y marca `vinculado_erp` |
| `validarLoteAppBasico exige cliente, campo, nombre y superficies consistentes` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de lotes | Lote sin campo, superficies invalidas o usuario de otro cliente | Lanza error controlado o 403 |
| `prepararEspecieApp fuerza empresa global, codigo y estado segun especie ERP` | `tests/padrones-app-validaciones.test.js` | Preparacion de especies propias | Especie con nombre acentuado y `especieErpId` | Usa empresa global, codigo normalizado y estado correcto |
| `validarEspecieAppBasica exige cliente, nombre y alcance por cliente` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de especies | Especie incompleta o usuario de otro cliente | Lanza error controlado o 403 |
| `prepararActividadApp normaliza codigo, omite catalogos vacios y marca vinculacion ERP` | `tests/padrones-app-validaciones.test.js` | Preparacion de actividades propias | Actividad con codigo espaciado, catalogos vacios y `actividadErpId` | Limpia nombre/codigo, omite valores vacios y marca `vinculado_erp` |
| `validarActividadAppBasica exige especie y catalogos validos` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de actividades | Actividad sin especie, catalogos invalidos o usuario de otro cliente | Lanza error controlado o 403 |
| `obtenerIdEspecieDesdeErpId extrae id numerico de claves ERP de especie` | `tests/padrones-app-validaciones.test.js` | Comparacion actividad ERP contra especie ERP | Clave ERP valida y clave sin patron esperado | Devuelve id numerico o `undefined` |
| `prepararInsumoApp normaliza codigo, tipo, unidad, moneda y estado ERP` | `tests/padrones-app-validaciones.test.js` | Preparacion de insumos propios | Insumo con nombre acentuado, tipo espaciado y moneda en minuscula | Normaliza codigo, tipo, unidad, moneda y estado |
| `validarInsumoAppBasico exige cliente, empresa, nombre, unidad y precio no negativo` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de insumos | Insumo incompleto, precio negativo o usuario de otro cliente | Lanza error controlado o 403 |
| `prepararServicioApp normaliza codigo, descripcion, unidad, origen y vinculacion` | `tests/padrones-app-validaciones.test.js` | Preparacion de labores propias | Labor sin codigo/unidad explicitos y con `servicioErpId` | Genera codigo, default de unidad, origen ERP y estado vinculado |
| `validarServicioAppBasico exige cliente, codigo, nombre, unidad y costo no negativo` | `tests/padrones-app-validaciones.test.js` | Integridad y alcance de labores | Labor incompleta, costo negativo o usuario de otro cliente | Lanza error controlado o 403 |
| `mapearPadronCampo arma erpId por empresa y normaliza nombre y fecha nula` | `tests/erp-mappers.test.js` | Mapper ERP de campos | Campo ALBOR con espacios y fecha nula | Genera `empresa:x:campo:id`, trimea nombre y usa fecha epoch |
| `mapearPadronLote vincula lote con campo ERP de la misma empresa` | `tests/erp-mappers.test.js` | Mapper ERP de lotes | Lote ALBOR con `idCampo` | Genera lote y `campoErpId` con la misma empresa |
| `mapearAgriculturaCultivo conserva empresa y arma referencias operativas` | `tests/erp-mappers.test.js` | Mapper ERP de cultivos | Cultivo con campo, lote, actividad, especie y campania | Genera referencias normalizadas para cada entidad |
| `mappers globales de actividad, insumo y servicio no duplican por empresa` | `tests/erp-mappers.test.js` | Padrones ERP tratados como globales | Actividad, insumo y servicio recibidos con empresa | Se guardan con `empresaErpId = global` e IDs globales |
| `mapearRespuestaPadronesCampos falla con mensaje ERP cuando succeeded es false` | `tests/erp-mappers.test.js` | Manejo de errores de respuesta ERP | Respuesta fallida de `Padrones/Campos` | Lanza error con mensaje del ERP |
| `cifrarSecreto no persiste texto plano y descifra con la misma clave` | `tests/erp-configuracion-seguridad.test.js` | Seguridad de credenciales ERP | Se cifra una API key con clave de entorno controlada | El valor cifrado no coincide con el texto plano y descifra correctamente |
| `descifrarSecreto rechaza formato invalido y entradas vacias` | `tests/erp-configuracion-seguridad.test.js` | Robustez de secretos cifrados | Se usan entradas vacias o sin formato `iv:tag:cifrado` | Devuelve nulos seguros o lanza error controlado |
| `obtenerConfiguracionErp normaliza defaults y lee overrides de entorno` | `tests/erp-configuracion-seguridad.test.js` | Configuracion ERP desde entorno | Variables ERP con bearer, timeout, paginacion y paths custom | Devuelve defaults y overrides esperados |
| `obtenerConfiguracionErp cae a mock ante authMode desconocido` | `tests/erp-configuracion-seguridad.test.js` | Fallback seguro de modo ERP | `ERP_AUTH_MODE` no soportado | Usa `mock` para evitar intentar autenticacion desconocida |
| `validarConfiguracionErp permite mock y exige baseUrl para modos reales` | `tests/erp-configuracion-seguridad.test.js` | Validacion minima de conexion ERP | Modo mock y modo real sin URL base | Mock pasa; modo real falla por `ERP_BASE_URL` |
| `validarConfiguracionErp exige credenciales segun modo de autenticacion` | `tests/erp-configuracion-seguridad.test.js` | Credenciales por modo ERP | Modos `apiKey`, `bearer`, `basic` y `login` incompletos/completos | Falla con mensaje especifico o permite configuracion completa |
| `normalizarItemsSincronizacionErp reutiliza dependencias de padrones solicitados` | `tests/erp-historial-sincronizacion.test.js` | Reutilizacion de dependencias ERP en historial | Solicitud parcial de cultivos y servicios | Expande campanias, actividades, especies, lotes, campos, zonas, unidades y tipos |
| `asegurarPadronesSincronizacionErp descarta valores desconocidos o no array` | `tests/erp-historial-sincronizacion.test.js` | Saneamiento de JSON historico de padrones | Items persistidos con strings validos, desconocidos y valores no string | Devuelve solo padrones soportados |
| `mapearDetalleSincronizacionErp serializa detalle y omite error nulo` | `tests/erp-historial-sincronizacion.test.js` | Respuesta de detalle de sincronizacion ERP | Detalle completado sin error | Serializa fecha y devuelve error `undefined` |
| `mapearSincronizacionErp filtra items invalidos y agrupa detalles mapeados` | `tests/erp-historial-sincronizacion.test.js` | Mapeo de historial ERP completo | Sincronizacion con items invalidos y detalles por padron | Filtra items, serializa fechas y adjunta detalles |
| `mapearSincronizacionErp tolera usuario, resultado y finalizacion ausentes` | `tests/erp-historial-sincronizacion.test.js` | Robustez ante historial incompleto o fallido | Sincronizacion en error sin usuario, resultado ni fecha final | Devuelve campos opcionales como `undefined` y conserva error |
| `resolverSincronizarErp responde 400 si el usuario no tiene cliente` | `tests/erp-ruta-sincronizar.test.js` | Borde HTTP multi-cliente de sincronizacion ERP | Usuario autenticado sin `clienteId` | Responde 400 y no inicia historial ni sincronizacion |
| `resolverSincronizarErp responde 409 si ya hay una sincronizacion del cliente en curso` | `tests/erp-ruta-sincronizar.test.js` | Lock por cliente para sincronizacion ERP | Cliente ya presente en set de sincronizaciones en curso | Responde 409 y no inicia otro proceso |
| `resolverSincronizarErp inicia sincronizacion, asegura padrones y finaliza historial` | `tests/erp-ruta-sincronizar.test.js` | Flujo exitoso de `POST /erp/sincronizar` | Solicitud con cliente, usuario e items | Inicia historial, sincroniza snapshot, asegura padrones y finaliza historial |
| `resolverSincronizarErp marca historial fallido y libera lock si falla la sincronizacion` | `tests/erp-ruta-sincronizar.test.js` | Manejo de error con historial creado | Falla `sincronizarSnapshot` despues de iniciar historial | Marca historial como fallido y libera lock |
| `resolverSincronizarErp libera lock aunque falle antes de crear historial` | `tests/erp-ruta-sincronizar.test.js` | Limpieza de concurrencia ante fallo temprano | Falla inicio de historial | Libera lock sin intentar marcar historial inexistente |
| `expandirPadronesSolicitados agrega dependencias operativas de cultivos, lotes e insumos` | `tests/erp-cliente.test.js` | Dependencias automaticas de sincronizacion ERP | Solicitud parcial de `cultivos` e `insumos` | Agrega campanias, actividades, especies, lotes, campos, zonas, unidades y tipos requeridos |
| `expandirPadronesSolicitados agrega unidades y tipos para servicios` | `tests/erp-cliente.test.js` | Dependencias de labores ERP | Solicitud parcial de `servicios` | Agrega `unidadesMedida` y `tiposServicio` |
| `crearRespuestaVacia devuelve respuesta ERP exitosa sin registros` | `tests/erp-cliente.test.js` | Fallback de padrones no solicitados | Se crea respuesta vacia generica | Devuelve estructura paginada exitosa y sin datos |
| `construirUrl y construirUrlConQuery normalizan barras y query params` | `tests/erp-cliente.test.js` | Construccion segura de URLs ERP | Base/path con barras extra y filtros con espacios | Genera URL consistente y query serializada |
| `crearHeadersAutenticacion arma headers para apiKey, bearer, basic y login` | `tests/erp-cliente.test.js` | Headers de autenticacion ERP | Configuraciones `apiKey`, `bearer`, `basic` y `login` | Devuelve headers esperados por cada modo |
| `crearHeadersConToken respeta prefijo configurable y obtenerIdEmpresaHeader remueve prefijo empresa` | `tests/erp-cliente.test.js` | Headers de token y empresa ERP | Token con prefijo custom/vacio y `empresa:42` | Respeta formato del token y envia id de empresa limpio |
| `extraerTokenLogin detecta tokens en respuesta plana o anidada y expiraEn valido` | `tests/erp-cliente.test.js` | Parsing de login ERP | Respuestas con token plano, anidado o body invalido | Extrae token/expiracion o devuelve objeto vacio |
| `leerErrorSeguro redacta secretos y limita detalle devuelto por ERP` | `tests/erp-cliente.test.js` | Seguridad en errores de integracion | Error remoto con token, refreshToken, password y payload largo | Redacta secretos y limita detalle a 500 caracteres |
| `deduplicarPorErpId conserva el primer registro y deduplicarZonasDeSnapshot solo zonas usadas` | `tests/erp-cliente.test.js` | Deduplicacion de snapshot ERP | Registros repetidos y zonas multiempresa | Conserva primer registro y normaliza zonas usadas a global |
| `validarDatosBasicosRecorrida normaliza titulo, defaults y observaciones` | `tests/operativo-validaciones.test.js` | Validacion pura de recorridas | Recorrida con textos espaciados y objetivo/estado omitidos | Normaliza textos y aplica defaults seguros |
| `validarDatosBasicosRecorrida rechaza objetivo y estado inicial invalidos` | `tests/operativo-validaciones.test.js` | Estados permitidos al crear recorrida | Recorrida con objetivo desconocido o estado `cerrada` | Lanza error controlado antes de persistir |
| `validarCierreRecorrida rechaza recorridas cerradas o canceladas y fecha invalida` | `tests/operativo-validaciones.test.js` | Regla de cierre de recorridas | Cierre sobre estado final o fecha invalida | Bloquea el cierre o devuelve fecha valida |
| `mappers de campo, lote y zona operativa serializan ficha base` | `tests/operativo-ficha-servicio.test.js` | Contrato base de ficha operativa | Lote con campo y zona vinculados a ERP | Devuelve campo, lote y zona con fechas ISO |
| `mappers de campo, lote y zona operativa omiten opcionales nulos` | `tests/operativo-ficha-servicio.test.js` | Limpieza de opcionales de ficha operativa | Lote/campo/zona con valores opcionales en `null` | Devuelve opcionales como `undefined` y zona ausente si esta incompleta |
| `mapearCultivoOperativo serializa cultivo y opcionales` | `tests/operativo-ficha-servicio.test.js` | Resumen de cultivos ERP en ficha de lote | Cultivo con campania, actividad y hectareas | Devuelve resumen con fecha ISO y opcionales limpios |
| `mapearLineaPlanificacionOperativa serializa planificacion relacionada` | `tests/operativo-ficha-servicio.test.js` | Resumen de planificaciones vinculadas al lote | Linea con actividad, protocolo, destino y margen | Devuelve datos economicos y opcionales limpios |
| `mapearGeografiaOperativa serializa archivo geografico principal` | `tests/operativo-ficha-servicio.test.js` | Resumen geografico de ficha de lote | Archivo principal procesado con geometria y superficie | Devuelve metadata geografica y `undefined` si no hay archivo |
| `validarAlcanceCampoOperativo permite admin sin consultar asignaciones` | `tests/operativo-ficha-servicio.test.js` | Bypass administrativo de ficha operativa | Usuario admin consulta lote sin `campoErpId` | No consulta asignaciones y permite continuar |
| `validarAlcanceCampoOperativo permite acceso global cuando asignaciones es null` | `tests/operativo-ficha-servicio.test.js` | Acceso global por rol operativo autorizado | Servicio de asignaciones devuelve `null` | Permite consultar ficha sin bloquear campo |
| `validarAlcanceCampoOperativo permite campo asignado y bloquea no asignado` | `tests/operativo-ficha-servicio.test.js` | Alcance por campo en ficha operativa | Operador con un campo asignado intenta consultar otro | Permite el asignado y responde 403 para el no asignado |
| `validarAlcanceCampoOperativo bloquea lotes sin campoErpId para operadores restringidos` | `tests/operativo-ficha-servicio.test.js` | Proteccion de lotes no vinculados ante usuarios restringidos | Operador con asignaciones consulta lote sin `campoErpId` | Responde 403 |
| `mapearRecorridaCampo serializa recorrida con opcionales y resumen` | `tests/recorridas-servicio.test.js` | Contrato de respuesta de recorridas | Recorrida con campo, lote, campania, resumen y severidad maxima | Devuelve opcionales, fechas ISO y resumen |
| `mapearRecorridaCampo omite nulos como undefined` | `tests/recorridas-servicio.test.js` | Limpieza de campos opcionales nulos | Recorrida persistida con nulos | Devuelve opcionales como `undefined` y fecha de cierre si existe |
| `mapearObservacionRecorrida serializa observacion de detalle sin adjuntos` | `tests/recorridas-servicio.test.js` | Contrato de detalle de recorrida | Observacion vinculada a una recorrida | Devuelve observacion serializada con `adjuntos: []` |
| `validarAlcanceCampoRecorrida permite acceso global cuando asignaciones es null` | `tests/recorridas-servicio.test.js` | Acceso global por rol operativo autorizado | Servicio de asignaciones devuelve `null` | Permite continuar sin bloquear campo |
| `validarAlcanceCampoRecorrida permite campo asignado y bloquea no asignado` | `tests/recorridas-servicio.test.js` | Alcance por campo en recorridas | Operador con un campo asignado intenta usar otro | Permite el asignado y responde 403 para el no asignado |
| `validarAlcanceCampoRecorrida bloquea campos sin erpId para operadores restringidos` | `tests/recorridas-servicio.test.js` | Proteccion de campos no vinculados ante usuarios restringidos | Operador con asignaciones intenta usar campo sin `campoErpId` | Responde 403 |
| `validarDatosBasicosObservacion normaliza textos y exige coordenadas completas` | `tests/operativo-validaciones.test.js` | Validacion pura de observaciones | Observacion con textos espaciados y coordenadas incompletas | Normaliza textos y exige latitud/longitud juntas |
| `validarDatosBasicosObservacion rechaza coordenadas, severidad, origen y fecha invalidos` | `tests/operativo-validaciones.test.js` | Sanitizacion de observaciones operativas | Valores fuera de rango o catalogo | Lanza error controlado antes de consultar DB |
| `validarAdjuntosObservacion normaliza bucket, nombre, mime y estado default` | `tests/operativo-validaciones.test.js` | Metadata segura de adjuntos | Imagen valida sin bucket/estado explicito | Aplica bucket default, MIME normalizado y estado `disponible` |
| `validarAdjuntosObservacion rechaza rutas peligrosas, mime no permitido y checksum invalido` | `tests/operativo-validaciones.test.js` | Seguridad de adjuntos | Path traversal, MIME no imagen o checksum mal formado | Lanza error controlado antes de guardar metadata |
| `mapearAdjuntoObservacion serializa adjunto y omite checksum nulo` | `tests/observaciones-servicio.test.js` | Contrato de adjuntos de observacion | Adjunto persistido sin checksum | Serializa fechas y devuelve checksum `undefined` |
| `mapearObservacionCampo serializa observacion con opcionales y adjuntos` | `tests/observaciones-servicio.test.js` | Contrato de respuesta de observaciones | Observacion con lote, recorrida, registro movil y adjunto | Devuelve opcionales, fecha ISO y adjuntos mapeados |
| `validarAlcanceCampoObservacion permite admin sin consultar asignaciones` | `tests/observaciones-servicio.test.js` | Bypass administrativo de alcance por campo | Usuario admin carga sobre cualquier campo | No consulta asignaciones y permite continuar |
| `validarAlcanceCampoObservacion permite acceso global cuando asignaciones es null` | `tests/observaciones-servicio.test.js` | Acceso global por rol operativo autorizado | Servicio de asignaciones devuelve `null` | Permite continuar sin bloquear campo |
| `validarAlcanceCampoObservacion permite campo asignado y bloquea no asignado` | `tests/observaciones-servicio.test.js` | Alcance por campo en carga de observaciones | Operador con un campo asignado intenta usar otro | Permite el asignado y responde 403 para el no asignado |
| `validarAlcanceCampoObservacion bloquea campos sin erpId para operadores restringidos` | `tests/observaciones-servicio.test.js` | Proteccion de campos no vinculados ante usuarios restringidos | Operador con asignaciones intenta usar campo sin `campoErpId` | Responde 403 |
| `validarArchivo de adjunto acepta imagen valida y normaliza nombre y mime` | `tests/storage-validaciones.test.js` | Validacion de subida de adjuntos | Imagen valida con nombre y MIME espaciados | Normaliza nombre visible y MIME |
| `validarArchivo de adjunto rechaza path traversal, mime, tamano y checksum invalidos` | `tests/storage-validaciones.test.js` | Seguridad de subida de adjuntos | Nombre con path traversal, MIME no permitido, tamano invalido o checksum mal formado | Lanza error controlado |
| `helpers de storage de adjuntos resuelven extension, path y URL firmada` | `tests/storage-validaciones.test.js` | Construccion segura de storage path y URLs | Nombre/MIME, path con espacios y respuesta Supabase con URL relativa/absoluta | Devuelve extension/path/URL esperados o error 502 |
| `validarArchivo geografico detecta tipo por extension o mime y normaliza datos` | `tests/storage-validaciones.test.js` | Validacion de KML/KMZ de lotes | Archivo geografico valido por extension o MIME | Detecta `kml`/`kmz` y normaliza nombre/MIME |
| `validarArchivo geografico rechaza nombre, tipo, tamano y checksum invalidos` | `tests/storage-validaciones.test.js` | Seguridad de archivos geograficos | Path traversal, tipo no permitido, tamano invalido o checksum mal formado | Lanza error controlado |
| `helpers de KML parsean coordenadas, cierran anillos y calculan superficie` | `tests/storage-validaciones.test.js` | Procesamiento geografico KML | Poligono KML con coordenadas validas | Genera GeoJSON y superficie positiva |
| `extraerKmlDesdeKmz lee KML interno sin compresion y con deflate` | `tests/storage-validaciones.test.js` | Lectura de KMZ | ZIP con KML almacenado o comprimido | Extrae el KML interno o rechaza ZIP invalido |
| `helpers de storage geografico codifican paths y normalizan URL firmada` | `tests/storage-validaciones.test.js` | Construccion segura de URLs para archivos geograficos | Path con espacios y respuesta Supabase relativa | Devuelve path codificado y URL absoluta |
| `mapearArchivoGeograficoLote serializa archivo procesado` | `tests/storage-geografico-servicio.test.js` | Contrato de respuesta de archivos geograficos | Registro persistido con geometria, superficie y observaciones | Devuelve archivo serializado con fechas ISO |
| `mapearArchivoGeograficoLote omite opcionales nulos` | `tests/storage-geografico-servicio.test.js` | Limpieza de opcionales de archivo geografico | Registro persistido con geometria, superficie y observaciones nulas | Devuelve opcionales como `undefined` |
| `prepararArchivoGeograficoParaGuardar respeta geometria ya informada` | `tests/storage-geografico-servicio.test.js` | Guardado de archivo con geometria preprocesada | Request con GeoJSON y superficie ya calculados | No reprocesa, fuerza cliente/lote autenticado y normaliza archivo |
| `prepararArchivoGeograficoParaGuardar procesa automaticamente y redondea superficie` | `tests/storage-geografico-servicio.test.js` | Procesamiento automatico antes de persistir | Archivo sin geometria con procesamiento exitoso | Marca `procesado`, guarda GeoJSON y redondea superficie a dos decimales |
| `prepararArchivoGeograficoParaGuardar marca rechazado si falla el procesamiento` | `tests/storage-geografico-servicio.test.js` | Tolerancia a errores de KML/KMZ | Procesamiento automatico lanza error controlado | Marca `rechazado` y conserva el motivo en observaciones |
| `normalizarParaComparar limpia espacios, acentos y mayusculas` | `tests/vinculaciones-sugeridas.test.js` | Normalizacion para matching ERP | Texto con espacios repetidos y acentos | Devuelve clave comparable en mayusculas sin acentos |
| `calcularPuntaje prioriza codigo, nombre y similitudes controladas` | `tests/vinculaciones-sugeridas.test.js` | Scoring de candidatos ERP | Coincidencias por codigo, nombre, similitud y sin match | Devuelve puntajes esperados segun la regla |
| `describirPuntaje clasifica fuerte, media y baja` | `tests/vinculaciones-sugeridas.test.js` | Etiqueta de confianza de sugerencia | Puntajes altos, medios y bajos | Devuelve motivo de confianza esperado |
| `buscarMejorCandidato devuelve solo coincidencias desde umbral medio` | `tests/vinculaciones-sugeridas.test.js` | Umbral minimo de sugerencia | Candidatos bajo y medio | Elige solo puntajes desde 60 o devuelve `undefined` |
| `buscarMejorCandidato desempata por nombre del candidato` | `tests/vinculaciones-sugeridas.test.js` | Determinismo de sugerencias | Dos candidatos con mismo puntaje | Selecciona por orden alfabetico estable |
| `obtenerIdDesdeErpId extrae ids para zona y especie segun prefijo esperado` | `tests/vinculaciones-sugeridas.test.js` | Vinculacion jerarquica ERP | Claves zona/especie validas, prefijo incorrecto o ausente | Extrae id o devuelve `undefined` |
| `zonaErpIdDesdeIdZona y especieErpIdDesdeIdEspecie generan claves ERP o undefined` | `tests/vinculaciones-sugeridas.test.js` | Construccion de claves ERP | IDs presentes o vacios | Genera claves `zona:x`/`especie:x` o `undefined` |
| `toJsonValue remueve valores undefined y conserva datos serializables` | `tests/vinculaciones-sugeridas.test.js` | Serializacion segura para Prisma JSON | Objeto con valores `undefined` y anidados | Devuelve JSON serializable sin `undefined` |
| `validarDatosBasicosPrecipitacion normaliza fecha y observaciones` | `tests/precipitaciones-validaciones.test.js` | Validacion pura de precipitaciones | Lluvia con fecha valida y observaciones espaciadas | Devuelve fecha normalizada y observaciones limpias |
| `validarDatosBasicosPrecipitacion acepta precipitacion sin observaciones` | `tests/precipitaciones-validaciones.test.js` | Carga simple de precipitacion | Lluvia sin observaciones | Devuelve observaciones `null` |
| `validarDatosBasicosPrecipitacion rechaza origen o campo faltante` | `tests/precipitaciones-validaciones.test.js` | Datos minimos de precipitacion | Origen desconocido o campo vacio | Lanza error controlado |
| `validarDatosBasicosPrecipitacion rechaza milimetros no finitos, cero, negativos o extremos` | `tests/precipitaciones-validaciones.test.js` | Rango de lluvia manual | Valores `NaN`, cero, negativos o mayores a 1000 mm | Lanza error controlado |
| `validarDatosBasicosPrecipitacion rechaza fecha invalida` | `tests/precipitaciones-validaciones.test.js` | Fecha de evento de lluvia | Fecha no parseable | Lanza error controlado |
| `mapearPrecipitacionCampo serializa precipitacion con opcionales` | `tests/precipitaciones-servicio.test.js` | Contrato de respuesta de precipitaciones | Precipitacion con campo, lote, registro movil y observaciones | Devuelve opcionales y fecha ISO |
| `mapearPrecipitacionCampo omite nulos como undefined` | `tests/precipitaciones-servicio.test.js` | Limpieza de campos opcionales nulos | Precipitacion persistida con nulos | Devuelve opcionales como `undefined` |
| `validarAlcanceCampoPrecipitacion permite admin sin consultar asignaciones` | `tests/precipitaciones-servicio.test.js` | Bypass administrativo de alcance por campo | Usuario admin carga lluvia sobre cualquier campo | No consulta asignaciones y permite continuar |
| `validarAlcanceCampoPrecipitacion permite acceso global cuando asignaciones es null` | `tests/precipitaciones-servicio.test.js` | Acceso global por rol operativo autorizado | Servicio de asignaciones devuelve `null` | Permite continuar sin bloquear campo |
| `validarAlcanceCampoPrecipitacion permite campo asignado y bloquea no asignado` | `tests/precipitaciones-servicio.test.js` | Alcance por campo en carga de precipitaciones | Operador con un campo asignado intenta usar otro | Permite el asignado y responde 403 para el no asignado |
| `validarAlcanceCampoPrecipitacion bloquea campos sin erpId para operadores restringidos` | `tests/precipitaciones-servicio.test.js` | Proteccion de campos no vinculados ante usuarios restringidos | Operador con asignaciones intenta usar campo sin `campoErpId` | Responde 403 |
| `esOrigenMapaNdvi y esEstadoMapaNdvi aceptan solo catalogos soportados` | `tests/ndvi-validaciones.test.js` | Catalogos permitidos de mapas NDVI | Origenes y estados validos e invalidos | Solo acepta valores soportados por contrato |
| `validarNumeroOpcional acepta indefinido y rechaza no finitos o fuera de rango` | `tests/ndvi-validaciones.test.js` | Helper numerico compartido de NDVI | Valores indefinidos, `NaN`, menores y mayores al rango | Permite indefinido y lanza error controlado para datos invalidos |
| `validarRangosNdvi protege rangos de nubosidad, NDVI y superficie` | `tests/ndvi-validaciones.test.js` | Rangos de indicadores NDVI | Nubosidad, NDVI, desvio y superficie fuera de rango | Lanza error controlado |
| `prepararMapaNdviParaGuardar recorta proveedor y devuelve fechas parseadas` | `tests/ndvi-validaciones.test.js` | Preparacion previa al guardado NDVI | Mapa con proveedor espaciado y fechas validas | Recorta proveedor y devuelve fechas parseadas |
| `prepararMapaNdviParaGuardar rechaza fechas, proveedor, origen y estado invalidos` | `tests/ndvi-validaciones.test.js` | Validacion de cabecera NDVI | Fecha invalida/futura, proveedor vacio, origen o estado no soportados | Lanza error controlado |
| `mapearMapaNdvi serializa mapa con indicadores y storage` | `tests/ndvi-servicio.test.js` | Contrato de respuesta de mapas NDVI | Mapa persistido con indicadores, storage, bbox y metadata | Devuelve fechas ISO, indicadores y rutas esperadas |
| `mapearMapaNdvi omite nulos como undefined` | `tests/ndvi-servicio.test.js` | Limpieza de campos opcionales nulos | Mapa persistido con opcionales en `null` | Devuelve opcionales como `undefined` |
| `seleccionarUltimoMapaNdvi prioriza procesado sobre primer historial` | `tests/ndvi-servicio.test.js` | Regla de ultimo mapa visible por lote | Historial con mapa pendiente primero y procesado despues | Selecciona el primer mapa `procesado` |
| `seleccionarUltimoMapaNdvi usa primer mapa cuando no hay procesados` | `tests/ndvi-servicio.test.js` | Fallback de ultimo mapa visible por lote | Historial sin mapas procesados y lista vacia | Usa el primer mapa o `undefined` si no hay historial |
| `validarAlcanceCampoNdvi permite acceso global cuando asignaciones es null` | `tests/ndvi-servicio.test.js` | Acceso global por rol operativo autorizado | Servicio de asignaciones devuelve `null` | Permite consultar NDVI sin bloquear campo |
| `validarAlcanceCampoNdvi permite campo asignado y bloquea no asignado` | `tests/ndvi-servicio.test.js` | Alcance por campo en consulta/guardado NDVI | Operador con un campo asignado intenta usar otro | Permite el asignado y responde 403 para el no asignado |
| `validarAlcanceCampoNdvi bloquea campos sin erpId para operadores restringidos` | `tests/ndvi-servicio.test.js` | Proteccion de campos no vinculados ante usuarios restringidos | Operador con asignaciones intenta usar lote sin `campoErpId` | Responde 403 |
| `procesarSincronizacion deja pendiente un tipo no soportado sin marcarlo como sincronizado` | `tests/offline-sync.test.js` | Sincronizacion offline ante tipos desconocidos | Mobile envia un registro con `tipo = registro-campo` | Queda pendiente con error controlado y no se marca sincronizado |
| `procesarSincronizacion deja pendiente una observacion con payload invalido` | `tests/offline-sync.test.js` | Validacion de payload offline antes de persistir | Mobile envia observacion sin campos obligatorios | Queda pendiente con error controlado y no toca persistencia |

## Casos que siempre requieren tests

No se debe cerrar una feature sin tests cuando toca:

- autenticacion, permisos o roles;
- filtros por `clienteId`, campos asignados o empresas ERP;
- altas, ediciones, cierres, vinculaciones o bajas logicas;
- planificacion, costos, precios, gastos, protocolos o calculos economicos;
- sincronizacion ERP;
- mobile offline, idempotencia o adjuntos;
- migraciones Prisma con reglas de negocio nuevas;
- auditoria;
- endpoints usados por mas de una superficie, por ejemplo web y mobile.

## Reutilizacion antes de duplicar

Antes de crear codigo nuevo, revisar si ya existe una pieza reutilizable:

- contratos en `packages/tipos`;
- cliente HTTP en `apps/web/src/services/api.ts`;
- componentes base como `DataTable`, `Panel`, `PageHeader`, `Button`, `IconButton`, inputs especializados y modales existentes;
- hooks de dominio en `apps/web/src/hooks`;
- helpers en `apps/web/src/utils`;
- servicios backend en `apps/api/src/services`;
- middleware de autenticacion, permisos, validacion y errores;
- funciones de auditoria, formateo, normalizacion y vinculacion sugerida.

Duplicar codigo solo es aceptable como paso transitorio chico y documentado. Si se detecta la segunda copia de una regla o patron, se debe extraer una abstraccion simple.

## Modularizacion esperada

La feature debe respetar esta separacion:

- `packages/tipos`: contratos compartidos entre API, web y mobile.
- `apps/api/src/routes`: endpoints delgados, sin reglas de negocio largas.
- `apps/api/src/services`: reglas de dominio, Prisma, auditoria, integraciones y transacciones.
- `apps/web/src/services`: llamadas HTTP centralizadas.
- `apps/web/src/hooks`: estado, carga, permisos locales y handlers.
- `apps/web/src/components`: piezas visuales reutilizables o componentes especificos del modulo.
- `apps/web/src/utils`: calculos puros, formateo, normalizacion y helpers sin efectos.
- `apps/mobile/src/services` y `apps/mobile/src/store`: API, persistencia local y sincronizacion.

Una screen no deberia acumular formularios, tablas, filtros, calculos, requests y reglas de negocio al mismo tiempo. Si una pantalla supera aproximadamente 350-450 lineas o mezcla responsabilidades claras, debe dividirse.

## Checklist para nueva feature

- [ ] Contratos compartidos definidos o reutilizados.
- [ ] Servicio backend con reglas de negocio fuera de la route.
- [ ] Permisos y alcance validados en backend.
- [ ] Auditoria agregada si modifica datos.
- [ ] Cliente HTTP centralizado.
- [ ] Hook o modulo de estado en frontend cuando hay carga o handlers.
- [ ] Componentes reutilizables o especificos bien separados.
- [ ] Helpers puros extraidos cuando hay calculos o normalizacion.
- [ ] Tests automaticos agregados en las capas de mayor riesgo.
- [ ] Validacion manual documentada solo para lo que no se puede automatizar todavia.
- [ ] `pnpm build` o builds parciales relevantes ejecutados.

## Checklist para feature existente

Al modificar una feature existente:

- [ ] Revisar si hay codigo duplicado que pueda extraerse sin agrandar el cambio innecesariamente.
- [ ] Agregar tests sobre el bug, regla o flujo tocado.
- [ ] No aumentar el tamano de una screen grande si el cambio permite extraer un componente/hook/helper.
- [ ] No crear tipos locales si el contrato cruza API, web o mobile.
- [ ] No crear llamadas `fetch` nuevas fuera del cliente API compartido.
- [ ] Actualizar el documento del modulo si cambia el flujo funcional.

## Estrategia de adopcion sobre lo existente

Borradores de cambios: dominio sin I/O con pruebas de formulas, residuos propios, moneda, superficies, actividades y partidas; API/repositorio con integracion PostgreSQL para permisos/versiones/concurrencia y fotos historicas intactas. El hook web real se prueba con React renderer y frontera HTTP sustituida: cambio de sesion, recarga fallida despues de guardar e invalidacion de simulacion al editar. La transpilacion del hook queda aislada al proceso de ese archivo de tests; no se modifica el cliente de produccion. El renderer fijado emite su aviso de deprecacion, como los tests React existentes. Navegador/UX real mantienen checklist manual en [CAMBIOS_PLANIFICACION_BORRADORES.md](CAMBIOS_PLANIFICACION_BORRADORES.md).

El envoltorio de transacciones de planificacion agrega pruebas de medicion por etapas/confirmacion, aislamiento de trazas concurrentes, errores temporales prudentes y ausencia de reintentos. Un escenario PostgreSQL fuerza expiracion y verifica rollback de una escritura previa. La observabilidad no sustituye las reglas de negocio ni las aserciones del recorrido completo; ver [TIMEOUT_PLANIFICACION.md](TIMEOUT_PLANIFICACION.md).

La consulta externa de primera foto (2026-11-27) separa constructor/ETag, credenciales, caso de uso transaccional y routers. Tiene pruebas de permisos/aliases/foto historica con cliente transaccional sustituido y aserciones sobre la foto guardada al cerrar. El recorrido HTTP/PostgreSQL aprobo tras reactivar la base y corregir dos detalles del test: descripcion obligatoria del protocolo ficticio y encabezado de revalidacion de fetch. Verifica persistencia, trigger, vinculacion real, ciclo de credenciales y respuestas 200/304 segun Cache-Control. Contrato y operacion en [API_PLANIFICACION_EXTERNA.md](API_PLANIFICACION_EXTERNA.md).

No hace falta detener el producto para refactorizar todo. La adopcion debe ser incremental:

1. Cada feature nueva nace con tests y modularizacion.
2. Cada cambio sobre un modulo existente mejora un punto concreto de test o reutilizacion.
3. Los modulos de mayor riesgo tienen prioridad: permisos, planificacion, ERP, mobile offline, adjuntos, auditoria y recorridas.
4. Los archivos grandes se achican cuando se los toca por una razon funcional real.

La meta no es refactorizar por estetica. La meta es bajar riesgo, facilitar cambios y evitar que el costo de agregar features crezca cada sprint.
