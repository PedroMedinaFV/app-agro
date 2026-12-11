# Decisiones Tecnicas

## 2026-11-27 - Base de gestion y borradores estructurados

Se separa la foto historica aprobada de la base de gestion declarada y de las propuestas. La carga inicial en ALBOR se registra por documento (original o anexo), con referencia, fecha, actor y moneda expresamente declarada; copia la foto y crea version 1 inmutable. Las siguientes versiones se reservaran a confirmaciones de cambios efectivamente aplicados. No se considera esta declaracion una consulta/conciliacion automatica del ERP ni una conversion de moneda.

Los borradores usan operaciones tipadas por linea y partidas, calculador puro y contratos compartidos. Copian antes/despues y costos de referencia sin editar maestros. Se preservan componentes propios del costo/gastos y se reutilizan las formulas del dominio. Actividad cambia mediante un protocolo validado; nuevas unidades siguen anexos. Alcance economico del calculo: lineas modificadas, con moneda/denominadores explicitados. Ambiguedades monetarias se bloquean en vez de asumir USD.

Permisos y asignaciones se aplican a cada lectura/escritura. El operador ve solo sus campos y sus propios borradores; el registro inicial completo requiere administrador/planificador. Edicion optimista, lock por cliente y alta separada de update impiden pisar revisiones o apropiarse de un ID concurrente de otro cliente. La repeticion exacta del ultimo guardado devuelve lo ya persistido sin duplicar ediciones/auditoria. El bloque termina en borrador: no genera tareas ni notificaciones de aplicacion. Guia y evidencia en [CAMBIOS_PLANIFICACION_BORRADORES.md](CAMBIOS_PLANIFICACION_BORRADORES.md).

## 2026-11-27 - Presupuesto y diagnostico de transacciones de planificacion

El P2028 de una corrida completa no identifica la causa del retraso: dos corridas aisladas aprobaron. Se conservan 60s de transaccion y 10s de adquisicion; se centraliza el envoltorio de guardado/cierre/alta de anexo y se miden conexion, etapas y confirmacion. Se elimina una lectura redundante de original al guardar anexos y la validacion de politica proyecta solo los atributos de integridad, sin snapshots completos. Los controles y la unidad de rollback permanecen en la transaccion.

Un timeout confirmado se devuelve como HTTP 503 con codigo y referencia correlacionable, despues del rechazo transaccional. Errores ambiguos no prometen rollback y no se implementan reintentos automaticos. Los logs excluyen payloads/SQL/secretos y no afectan el resultado si falla el logger. La prueba PostgreSQL fuerza una expiracion y demuestra rollback de una escritura previa. Muestras de tiempos, limites, diagnostico y evidencia en [TIMEOUT_PLANIFICACION.md](TIMEOUT_PLANIFICACION.md). Reducir trabajo y manejar la disponibilidad no prueba que se elimino la causa historica; la regresion completa se valida por separado.

## 2026-11-27 - Primera foto externa y credenciales de lectura

La aplicacion consumidora recibe exclusivamente la primera foto aprobada de la original y de cada anexo cerrado, con el mismo DTO y sin fusionar documentos. Obtiene cambios posteriores desde ALBOR. El cierre persiste `FotoPlanificacion` en su transaccion; el trigger rechaza UPDATE/DELETE. Las vinculaciones pueden mover FK pero nunca reescriben los IDs/datos copiados dentro de la foto. Historicos sin foto se materializan desde snapshots suficientes; si faltan se rechaza con 409, sin consultar maestros para inventar historia.

Se eligen credenciales aleatorias de 256 bits, digest SHA-256, revocacion/rotacion y alcance por cliente/campos. Su alta requiere autorizacion economica explicita y sesion administrativa; el consumidor no usa JWT humano. La lectura entrega la familia completa o responde 403, incluidos los campos de anexos. Los aliases de campo resuelven permisos actuales sin alterar la respuesta historica. Consultas y cierres comparten el lock por cliente y la consulta revalida el token dentro de la transaccion. ETag canonico permite revalidar despues de autorizar. La serializacion por cliente prioriza consistencia; carga/latencia deben medirse antes de aumentar volumen.

No hay escritura App -> ERP, provision automatica de credenciales ni aplicacion operativa de la migracion en este desarrollo. Monedas y unidades se copian cuando existen, sin asignar una moneda global inexistente ni convertir valores manuales ambiguos. Guia, contrato, pendientes de PostgreSQL/consumidor y ejemplos en [API_PLANIFICACION_EXTERNA.md](API_PLANIFICACION_EXTERNA.md).

## 2026-11-13 - Anexos y alcance aprobado de planificacion

Se reutiliza `PlanificacionAgricola` diferenciando base/anexo; los anexos solo se crean mediante el caso de uso asociado a una original cerrada del mismo cliente/campania. Se conserva `escenarioOriginal` exclusivamente para la base elegida. Cada anexo guarda snapshots propios y se agrega al consolidado al cerrar, sin deshabilitar documentos previos.

El alcance se persiste por lote y las reservas aprobadas tienen clave unica cliente/campania/lote. Se comparte el lock de padrones por cliente para serializar guardados/cierres y consolidaciones ERP. La numeracion se asigna al cerrar bajo ese lock; un cierre fallido revierte reservas, numero y snapshots. FK y aliases mantienen la reserva ante consolidacion de lotes.

Un borrador puede tener lineas sin actividad/protocolo. El cierre exige que todas sean validas, incluso una segunda linea del mismo lote; el usuario debe completar o quitar explicitamente los pendientes. No se eliminan automaticamente. El editor actualiza el alcance al quitar la ultima linea y guarda antes de cerrar para usar el estado visible. Originales historicas incompletas requieren revision explicita; no se reescriben para habilitar anexos.

El consolidado reutiliza valores congelados y filtra campos autorizados antes de totalizar. Se separan hectareas de cultivo y superficie maxima planificada por lote; margen por ha usa hectareas de cultivo. No se introducen conversiones monetarias nuevas. El CSV conserva documento de origen y la ficha operativa identifica anexos. Contratos, migracion, instalacion y limites en [ANEXOS_PLANIFICACION.md](ANEXOS_PLANIFICACION.md).

## 2026-11-06 - Identidad operativa App/ERP y consolidacion explicita

Un registro materializado de ERP no es una segunda opcion de seleccion ni una vinculacion decidida por el usuario. Los selectores conservan App por ID ERP; nombres/codigos parecidos solo sirven para sugerir, nunca para fusionar automaticamente.

Se expone `vinculoAutomatico` calculado en servidor y se distingue copia intacta de registro manual/editado. Confirmar un vinculo conserva el ID del provisorio, traslada referencias, audita y absorbe solo la copia intacta en una transaccion. Materializacion y vinculacion comparten exclusion por cliente; indices unicos protegen cliente/ERP. IDs materializados nuevos incluyen cliente sin recodificar los anteriores.

Los aliases por cliente/tipo preservan referencias de requests y pendientes mobile anteriores a la consolidacion, conservando ID movil e idempotencia. Los snapshots historicos permanecen intactos. No se absorben copias editadas ni se resuelven colisiones de referencias borrando informacion.

Notificaciones comprueba vigencia al generar/listar/aceptar y conserva historial de avisos obsoletos. Aceptacion y guardados indirectos usan el contexto Prisma compartido existente; se agrega nombre generico `conTransaccionCompartida` conservando el alias ERP. Guardados web autenticados de insumos/labores ya no simulan exito local frente a rechazos del servidor.

Detalle de contratos, modulos, migracion y verificacion en [IDENTIDAD_PADRONES_ERP.md](IDENTIDAD_PADRONES_ERP.md). Se prepara una migracion de tabla/indices; no se confirman sugerencias ni se limpian datos operativos automaticamente.

## 2026-11-06 - Modularizacion y entrega verificable

La entrada mobile compone pantallas y hooks por responsabilidad; el nucleo offline conserva sus contratos y adaptadores. Una version numerica de sesion fuerza el desmontaje del panel, evitando una lista manual de resets que se vuelve incompleta al agregar formularios. La referencia compartida invalida callbacks antes del render; no se usan tokens como claves de componentes. La lectura local de pendientes no condiciona la consulta remota del snapshot.

Planificacion API separa conversiones sin I/O y reemplazo de lineas del caso de uso. El helper de escritura exige la transaccion del caller, conservando atomicidad de cabecera, lineas y auditoria. No se crean capas genericas sin necesidad ni cambian tablas/contratos.

Node/pnpm y dependencias de lint quedan declarados. `pnpm check` encadena ESLint, tipos, tests y builds; integracion permanece separada porque requiere PostgreSQL. CI configura ambos en jobs independientes con PostgreSQL temporal, sin secretos de proveedores ni despliegue. Su primera corrida hospedada queda pendiente de subir cambios. Las protecciones de rama y el ambiente productivo requieren configuracion posterior.

El CLI Prisma deja de depender de un shell y propaga fallos de inicio/terminacion; el entorno, incluso vacio, prevalece sobre `.env`. Las nuevas regresiones prueban esa garantia y el ciclo de React con adaptadores sustituidos. El renderer de test se fija a React 19.2.4 para la suite Node actual; su deprecacion queda documentada como limite y futura migracion de la suite UI, sin atribuirle validacion nativa.

Mapa, contratos y limites en [MODULOS_MOBILE_PLANIFICACION.md](MODULOS_MOBILE_PLANIFICACION.md); controles, CI y runbook en [ENTREGA_Y_RECUPERACION.md](ENTREGA_Y_RECUPERACION.md). El recorrido real de dispositivo de etapa 3 sigue pendiente.

## Web separada de mobile

Se crea `apps/web` con React + Vite para validar rapido pantallas y flujos desde navegador. Expo queda enfocado en mobile, donde aporta mas valor para uso de campo y offline-first.

## Web y mobile no son replicas exactas

Web queda orientada a administracion, configuracion, planificacion, analisis, auditoria y trabajo de escritorio.

Mobile queda orientada a operacion diaria de campo: georreferenciacion, recorridas, observaciones, precipitaciones, fotos, comentarios y captura rapida sobre lotes asignados.

La informacion generada desde mobile debe poder consultarse y analizarse desde web. Algunas acciones operativas tambien pueden existir en web cuando aporten comodidad, revision o control.

Para el MVP, mobile debe concentrarse en funcionalidades operativas propias de Agro App y en funcionalidades de campo comparables a SIMA, adaptadas al flujo real del usuario en terreno. Web queda como superficie principal para planificacion, seteo de usuarios, asignacion de campos, padrones, integracion ERP, precios, gastos, protocolos, auditoria y reportes.

La regla practica es:

- si la tarea requiere recorrido, ubicacion, foto, observacion rapida o uso offline, nace en mobile;
- si la tarea requiere pantalla amplia, grilla compleja, parametrizacion, permisos, revision o cierre, nace en web;
- si una tarea aporta valor en ambos entornos, se implementa con flujos distintos y permisos compartidos desde backend.

El detalle del acuerdo queda en `docs/ESTRATEGIA_WEB_MOBILE.md`.

## Precipitaciones operativas

La carga de precipitaciones se considera parte del modulo operativo mobile. El registro principal es por campo asignado, con lote opcional, valor en milimetros, fecha/hora del evento, usuario, origen y auditoria. Web debe poder consultarlo y eventualmente cargar o corregir datos cuando el permiso lo habilite.

## Login demo como desbloqueo

Mientras la base PostgreSQL y Microsoft Entra ID no esten disponibles, usamos un modo demo documentado y aislado. No reemplaza la autenticacion final; permite avanzar en UX, contratos y navegacion.

## Contratos compartidos

Los tipos que cruzan web, mobile y backend viven en `packages/tipos`. Esto reduce divergencias entre clientes y API a medida que crecen las pantallas.

## Tests y modularizacion como criterio de cierre

Una feature no se considera cerrada solo porque compile o se vea funcionando manualmente.

Cada feature nueva debe sumar tests automaticos proporcionales al riesgo del cambio. Para features existentes, cada modificacion relevante debe mejorar el bloque de tests del modulo tocado, especialmente si afecta permisos, alcance por cliente/campo, planificacion, sincronizacion ERP, mobile offline, auditoria o calculos economicos.

Tambien es obligatorio revisar reutilizacion antes de agregar codigo nuevo. Se deben preferir contratos compartidos, componentes base, hooks, helpers, servicios backend, middleware y clientes HTTP existentes. La duplicacion solo se acepta como paso transitorio chico y documentado; cuando aparece una segunda copia de una regla o patron, se debe extraer una pieza comun.

La guia operativa queda en `docs/CALIDAD_TESTS_MODULARIZACION.md`.

## Snapshot ERP separado del modelo operativo

Los datos importados del ERP se guardan en tablas `Erp*` separadas. Esto evita confundir datos maestros externos con datos operativos propios de Agro App y deja abierta la sincronizacion futura hacia el ERP.

## Secretos por entorno

Las credenciales del ERP se guardan cifradas por cliente en base de datos. Las variables de entorno quedan como fallback de desarrollo y para claves tecnicas globales, como `SECRETS_ENCRYPTION_KEY`.

El backend expone solamente el estado de configuracion, nunca los valores secretos.

## Permisos declarativos

El MVP usa tres roles principales: `admin`, `planificador` y `operador_campo`. Cada usuario tiene un solo rol principal. Los permisos siguen siendo declarativos para evitar acoplar rutas a comparaciones de rol y permitir sumar permisos especiales o roles multiples en una etapa posterior sin reescribir toda la autorizacion.

## Avance en tres capas

Cada funcionalidad nueva debe dejar una huella en las tres capas del producto:

- Backend: contrato, endpoint, persistencia o servicio necesario.
- Web: pantalla o estado visible para validar desde navegador.
- Mobile: experiencia equivalente, aunque inicialmente sea una version demo o de lectura.

Si una capa queda diferida, debe quedar documentada como pendiente explicito.

## Screens y componentes web

En web, una `Screen` representa una vista completa de negocio conectada a la navegacion principal o a un flujo de pantalla completa. Una `Screen` puede orquestar datos, permisos y acciones de una funcionalidad concreta.

Un `Component` representa una pieza reutilizable o transversal, por ejemplo layout, tabla, toast, spinner, modal o controles compartidos.

Regla de mantenimiento:

- `App.tsx` debe quedar como composicion de layout, hooks y rutas/vistas principales.
- Cada funcionalidad nueva debe vivir en una screen propia.
- Si una screen crece por contener subflujos claros, se divide en sub-screens o componentes especificos.
- Las tablas deben usar `DataTable` salvo que haya una necesidad puntual de grilla editable.

## Bloqueo global de acciones backend

Toda llamada de la web al backend debe mostrar un bloqueo global de pantalla con spinner centrado hasta recibir respuesta.

El bloqueo se activa desde el cliente HTTP compartido de la web, no desde cada boton individual. Esto asegura consistencia entre pantallas, evita dobles envios accidentales y mejora la percepcion de estado cuando una accion impacta datos persistidos.

Los spinners locales pueden mantenerse como refuerzo visual puntual, pero la garantia transversal es el overlay bloqueante.

## Sincronizacion ERP por empresa

Los padrones operativos del ERP requieren `x-company`. Por eso no se consulta una unica vez de forma global: se consulta por cada empresa ERP asociada al cliente.

Los IDs internos importados incluyen la empresa, por ejemplo `empresa:1:campo:241`. Esto evita colisiones cuando distintas empresas devuelven el mismo identificador numerico y permite auditar la procedencia con `empresaErpId`.

La sincronizacion se administra desde una pantalla propia, separada de `Empresas ERP`. La pantalla permite seleccionar todos los padrones o solo algunos. El backend agrega dependencias tecnicas cuando corresponda para mantener relaciones consistentes, por ejemplo lotes requiere campos, campos requiere zonas, cultivos requiere lotes/campos/campanias/actividades/especies, e insumos o servicios requieren unidades de medida.

Los padrones que ALBOR devuelve iguales para todas las empresas se tratan como globales: zonas, actividades, especies, campanias, insumos, servicios, unidades de medida, monedas y puertos. Para reducir tiempo de sincronizacion, se consultan una sola vez usando la primera empresa AGRO seleccionada como `x-company`, se guardan con `empresaErpId = global` y se deduplican por `erpId`.

La pantalla `Empresas ERP` queda enfocada en elegir que empresas pertenecen a AGRO. La pantalla `Sincronizacion ERP` queda enfocada en importar o refrescar informacion desde ALBOR.

## Seguridad como requisito transversal

La seguridad no se trata como mejora posterior. Toda funcionalidad administrativa debe validar autenticacion, permisos, no exponer secretos y dejar preparada la trazabilidad de cambios sensibles.

## Supabase como base remota de pruebas

Se usara Supabase PostgreSQL para comenzar pruebas reales de persistencia sin depender de PostgreSQL local ni Docker.

Prisma sigue siendo la capa de acceso a datos del backend. Web y mobile no deben conectarse directo a Supabase para datos sensibles; consumen la API propia.

La conexion se configura en `.env` mediante `DATABASE_URL`, usando la cadena `Session pooler` del boton `Connect` de Supabase. Las migraciones existentes se aplican con `pnpm --filter agro-app-api db:deploy`.

La guia operativa queda documentada en `docs/SUPABASE.md`.

## Auditoria obligatoria

Toda edicion de datos realizada por un usuario debe generar un registro de auditoria desde backend.

La auditoria debe indicar quien hizo el cambio, cuando, sobre que entidad, que accion ejecuto y que valores cambiaron cuando corresponda. No se deben guardar secretos completos en los valores auditados.

Esta decision aplica a administracion, planificacion agricola, protocolos, asignaciones, configuracion ERP y futuras cargas operativas.

## Alcance de usuario por campos

El operador de campo no se asigna a una empresa ERP completa. Se le asignan campos ERP especificos.

La empresa queda asociada de forma implicita porque cada campo importado guarda `empresaErpId`. Esto permite:

- dar acceso granular por campo;
- evitar que un usuario vea toda una empresa por error;
- soportar usuarios que trabajan campos de mas de una empresa AGRO;
- conservar trazabilidad para sincronizacion con `x-company`.

El backend es responsable de aplicar este filtro antes de responder datos operativos.

## Protocolos como plantillas

Los protocolos productivos se modelan como plantillas reutilizables con descripcion, etapas, labores e insumos.

Cuando un protocolo se asigna a una fila de planificacion, se copia a una version editable dentro de esa planificacion. Esto evita que cambios posteriores en el protocolo base alteren planificaciones ya revisadas o aprobadas.

Los insumos deberan venir idealmente del ERP mediante un padron especifico pendiente de integrar.

## Precios App y supuestos congelados

Agro App tendra una entidad transversal `PrecioApp` por actividad/cultivo y destino de venta. No pertenece exclusivamente a planificacion.

La planificacion agricola consumira esa entidad para proponer precios.

Al crear una linea de planificacion, el sistema propone un precio desde esa tabla, pero copia el valor a la linea para conservar el supuesto original. El usuario puede modificar el precio manualmente.

Los cambios posteriores en la tabla de precios no deben reescribir planificaciones aprobadas. Sirven para calcular margen bruto actualizado y comparar contra el margen bruto planificado.

El nombre tecnico de la tabla es `PrecioApp`. El endpoint principal es `/precios-app`; `/precios-referencia` queda solo como alias de compatibilidad mientras terminamos de limpiar nombres historicos del front y contratos compartidos.

## Gastos comerciales App

Agro App tendra entidades propias `ConceptoGastoComercialApp` y `GastoComercialApp` para modelar flete, acondicionamiento, comisiones y otros gastos de venta.

La planificacion agricola consumira esa entidad para proponer gastos segun campania, actividad, destino y alcance. Al crear una linea se copia el resultado calculado para conservar el supuesto original.

Los gastos comerciales pertenecen a una campania agricola porque los costos comerciales pueden cambiar entre campanias. Pueden aplicar a todas las zonas, a una zona especifica o a un campo especifico; campo tiene prioridad sobre zona.

Los conceptos de gastos comerciales se administran como maestro propio por cliente. En la carga normal se seleccionan desde un listado, no como texto libre, para evitar variantes de escritura y facilitar reportes consistentes. Cada concepto define unidad de calculo `Tn` o `Ha`; al armar un gasto, cada item copia concepto, unidad, moneda y valor para conservar el supuesto aplicado.

El backend no debe completar conceptos comerciales con datos demo si la tabla esta vacia. Si se necesitan conceptos iniciales, deben existir como seed real en `ConceptoGastoComercialApp`; si no hay filas persistidas, la pantalla debe mostrarse vacia y el usuario con permisos carga lo necesario.

La administracion web se realiza desde una tabla con alta/edicion en modal. Toda alta o modificacion debe persistirse desde backend y auditarse.

## Destino de venta sugerido

La planificacion agricola usara una tabla de destinos sugeridos por zona/campo/actividad/cultivo.

Al crear una linea de planificacion, el sistema propone un destino de venta segun la coincidencia mas especifica disponible. Ese destino se copia a la linea y el usuario puede modificarlo manualmente.

Los cambios posteriores en la tabla de destinos sugeridos no deben modificar planificaciones aprobadas sin accion explicita.

Esta decision se toma por experiencia de usuario: evita cargar el destino cereal por cereal o lote por lote cuando existe una regla repetible, reduciendo fatiga y errores de carga.

## Padrones base provisorios

La planificacion agricola no debe depender de que todos los padrones base existan previamente en el ERP.

Agro App permitira crear zonas, campos, lotes, especies, actividades e insumos provisorios para planificar o armar protocolos. Cuando el ERP devuelva esos registros, se podran vincular con auditoria.

Esta decision evita frenar la planificacion por demoras administrativas o de carga en el ERP.

La regla no aplica a datos operativos importados desde endpoints como `Agricultura/Cultivos`.

Los padrones operativos propios de Agro App se nombran con sufijo `App`: `ZonaApp`, `CampoApp`, `LoteApp`, `EspecieApp`, `ActividadApp` e `InsumoApp`. El sufijo indica que son entidades editables, auditables y transversales a web, mobile, planificacion, protocolos, precios, gastos y cargas operativas. No son exclusivos del modulo de planificacion.

Las tablas `Erp*` se mantienen como cache tecnica del ERP y no deben editarse desde la aplicacion. Toda personalizacion, dato provisorio o enriquecimiento funcional debe vivir en las entidades `*App` y vincularse al ERP mediante los campos `*ErpId`.

El snapshot operativo de planificacion debe priorizar datos reales. Si existen padrones ERP sincronizados, el backend los materializa como registros propios vinculados en las tablas operativas de Agro App antes de responder. Asi la web no trabaja con mocks ni con IDs virtuales: trabaja con `CampoApp`, `LoteApp`, `ActividadApp`, `EspecieApp`, `InsumoApp`, `ServicioApp` y `ZonaApp` persistidos, aptos para relaciones, validaciones y auditoria. El mock queda reservado para desarrollo cuando no hay base/cache disponible.

En lotes provisorios, la web permite copiar un lote propio existente para acelerar altas repetitivas. La copia conserva campo y superficies, pero se guarda como un registro nuevo con estado `provisorio` y sin `loteErpId`; la vinculacion ERP sigue siendo una accion posterior, propuesta y auditada.

La vinculacion manual de lotes se permite desde el padron web solamente sobre lotes propios en estado `provisorio`. El usuario selecciona el lote provisorio y confirma contra que lote ERP disponible debe quedar enlazado. El backend valida que el lote ERP exista, que no este usado por otro lote del mismo cliente y que pertenezca al mismo campo ERP cuando el campo propio ya este vinculado. La accion se registra en auditoria. Una vez vinculado, el lote propio deja de mostrarse como fila independiente y queda visible el lote ERP como referencia principal.

La vinculacion manual de padrones provisorios sigue el mismo criterio para zonas, campos, lotes, especies, actividades, insumos y labores: solo nace desde un registro propio de Agro App en estado `provisorio` y se confirma contra un registro ERP disponible. El backend valida que la referencia ERP exista, que no este usada por otro registro del mismo cliente y que respete las relaciones necesarias, por ejemplo campo-zona, lote-campo o actividad-especie. Una vez vinculado, el registro propio deja de mostrarse como fila independiente y queda visible el registro ERP como referencia operativa.

La web ordena los candidatos de vinculacion con una sugerencia simple por codigo y nombre normalizados. Esta sugerencia solo mejora la busqueda del usuario: no vincula automaticamente, no reemplaza la confirmacion manual y no modifica las validaciones de backend.

Las vinculaciones confirmadas no son irreversibles. La web debe ofrecer un listado transversal de vinculaciones para revisar, editar o desvincular relaciones ERP de zonas, campos, lotes, especies, actividades, insumos y labores. Toda correccion debe pasar por backend, respetar las mismas validaciones de integridad y registrar auditoria con motivo.

La edicion de una vinculacion debe usar el mismo criterio asistido que la vinculacion inicial: candidatos ERP disponibles, filtros de compatibilidad por relacion cuando correspondan y ordenamiento por coincidencia de codigo/nombre. El registro ERP actualmente vinculado sigue disponible para no forzar cambios innecesarios, pero los ERP usados por otros registros del mismo cliente quedan excluidos.

Luego de una sincronizacion ERP, el backend genera sugerencias persistidas de vinculacion para padrones provisorios cuando encuentra coincidencias fuertes o medias. Cada sugerencia crea una notificacion interna pendiente para usuarios con permisos de configuracion. La vinculacion sigue siendo manual: la notificacion informa, pero no modifica registros ni reemplaza la auditoria de confirmacion.

La web tambien permite regenerar sugerencias manualmente desde la pantalla de notificaciones usando la cache ERP existente. Esto evita tener que volver a sincronizar ALBOR cuando solo se necesita recalcular coincidencias sobre datos ya importados.

Las sugerencias se resuelven desde `Notificaciones` con dos acciones:

- `Aceptar`: el backend aplica la vinculacion sobre el padron propio correspondiente, reutilizando las validaciones de cada entidad para evitar vinculos duplicados o incompatibles.
- `Descartar`: la sugerencia queda cerrada sin modificar el padron propio.

En ambos casos se actualiza el estado de `VinculacionErpSugerida` y `NotificacionUsuario`, y se registra auditoria con usuario, decision y valores principales. La vinculacion nunca se aplica solo desde frontend; la decision visual dispara una accion de backend que vuelve a validar permisos, cliente y consistencia.

## Escenarios de planificacion

Una campania puede tener varias planificaciones abiertas para simular distintos escenarios. Al cerrar una, esa planificacion queda como escenario final elegido y se marca `escenarioOriginal = true`. Las demas planificaciones del mismo cliente y campania quedan `deshabilitada`, con `escenarioBloqueadoPorId` apuntando al escenario cerrado.

La palabra "original" se usa como bandera de escenario elegido para la campania, no como "primer registro creado". La regla vive en backend y se ejecuta en transaccion junto con auditoria para evitar dos escenarios originales activos de la misma campania.

La carga inicial de un escenario parte de todos los lotes activos disponibles y propone la superficie productiva como superficie planificada. En la grilla, el protocolo funciona como selector principal del planteo productivo: al elegir protocolo se define la actividad de la linea. La copia de linea existe para casos de doble cultivo sobre el mismo lote, y la copia de escenario existe para simular alternativas sin recargar toda la planilla.

Crear o copiar un escenario debe persistir inmediatamente un borrador real en backend. La UI no debe mostrar como creado un escenario que no pudo guardarse en la base, porque eso genera una falsa sensacion de seguridad y rompe la auditoria. El boton `Guardar borrador` queda para modificaciones posteriores dentro del editor.

## Administracion de padrones maestros

Los padrones maestros propios de Agro App deben tener pantallas administrativas en web cuando el usuario tenga permisos suficientes.

Esto incluye, como minimo:

- zonas App;
- campos App;
- lotes App;
- especies App;
- actividades App;
- insumos App;
- destinos de venta;
- conceptos de gastos comerciales;
- servicios App, visibles para el usuario como labores;
- estadios fenologicos de referencia cuando se administren localmente.

Cada pantalla debe permitir listar, crear, editar, activar/desactivar y vincular contra ERP cuando corresponda. Las altas y modificaciones deben persistirse desde backend, validar `clienteId`, aplicar permisos declarativos y registrar auditoria.

Las pantallas no deben reemplazar la sincronizacion ERP: son herramientas para administrar datos propios, datos provisorios y reglas internas que permiten operar aunque el ERP todavia no tenga todo cargado.

## Vinculacion de servicios/labores con ERP

Las labores propias de Agro App se guardan tecnicamente como `ServicioApp`, porque el ERP expone esa informacion como servicios en `Padrones/Servicios`. En la interfaz se mantiene el termino "labores" cuando resulte mas natural para el usuario agricola.

Proceso acordado:

- Si una labor todavia no existe en el ERP, un usuario autorizado puede crearla en Agro App como provisoria.
- La labor provisoria puede usarse inmediatamente en protocolos.
- Cuando la sincronizacion ERP trae un servicio compatible, el sistema no debe reemplazar la labor en silencio.
- El sistema debe generar una sugerencia de vinculacion y una notificacion para usuarios autorizados.
- La sugerencia debe mostrar labor Agro App, servicio ERP, empresa ERP, codigo, descripcion, unidad, precio y nivel de confianza.
- La vinculacion se confirma o rechaza manualmente.
- Al confirmar, se guarda `servicioErpId` y metadatos ERP en `ServicioApp`, se cambia el estado a `vinculado_erp` y se audita el cambio.
- Al rechazar, la sugerencia queda cerrada y la labor sigue como provisoria.
- Protocolos y planificaciones ya cerradas conservan los valores copiados originalmente.

Criterios de sugerencia:

- coincidencia fuerte: mismo codigo normalizado dentro de la empresa ERP;
- coincidencia media: descripcion normalizada muy similar y unidad compatible;
- coincidencia baja: descripcion parcial o tipo de servicio compatible, requiere revision cuidadosa.

Para el MVP no se hara auto-vinculacion. La confirmacion manual reduce errores y mantiene trazabilidad.

Primer padron implementado:

- conceptos de gastos comerciales;
- pantalla web `Padrones`;
- alta/edicion en modal;
- baja logica mediante campo `activo`;
- persistencia backend en `/conceptos-gastos-comerciales/:id`;
- auditoria obligatoria por backend.

Segundo padron implementado:

- destinos de venta;
- pantalla web `Padrones > Destinos`;
- alta/edicion en modal;
- baja logica mediante campo `activo`;
- persistencia backend en `/destinos-venta/:id`;
- auditoria obligatoria por backend.

La pantalla y el endpoint `/destinos-venta` muestran destinos propios de Agro App mas puertos importados desde `Padrones/Puertos`. Los puertos se exponen como candidatos ERP globales, sin crear automaticamente registros propios, y se deduplican contra destinos propios por nombre normalizado. Si el usuario crea o edita un destino propio, queda materializado en `DestinoApp` con auditoria. Los destinos de origen ERP no se pueden editar desde Agro App en el MVP.

Las reglas para sugerir destino por zona, campo, actividad o cultivo se implementaran como una capa posterior que referencie el destino maestro, sin duplicar nombres de destino.

El padron maestro de destinos no expone prioridad. Si mas adelante se necesita resolver empates o reglas multiples, ese orden pertenecera a la regla de sugerencia y no al destino.

Tercer padron implementado:

- servicios App, visibles como labores;
- pantalla web `Padrones > Labores`;
- alta/edicion en modal;
- baja logica mediante campo `activo`;
- estados `provisorio` y `vinculado_erp`;
- origen `provisorio`, `semilla` o `erp`;
- persistencia backend en `/servicios-app/:id`;
- auditoria obligatoria por backend;
- mapper ERP preparado para `Padrones/Servicios`.

## Atributos Agro App sobre actividades ERP

Las actividades sincronizadas desde ERP pueden tener atributos propios de Agro App: tipo de grano, tipo de cultivo y epoca de siembra.

Estos campos no modifican el ERP. Se guardan en `ActividadApp` vinculada por `actividadErpId`, con nombre, codigo y especie tomados del ERP, y atributos editables desde web. Esto permite enriquecer el padron importado para planificacion, protocolos, precios y gastos sin romper la cache `ErpActividad`.

Toda edicion de estos atributos debe pasar por backend, validar permiso `planificacion:configurar` y registrar auditoria.

## Precios propios en insumos y labores

Los precios/costos que vienen desde ERP para insumos y servicios son una referencia inicial, no el valor definitivo de Agro App.

Cuando el usuario autorizado edita el precio de un insumo ERP o el costo de una labor/servicio ERP, el sistema materializa o actualiza el registro propio vinculado:

- `InsumoApp` vinculado por `insumoErpId`;
- `ServicioApp` vinculada por `servicioErpId`.

La cache `ErpInsumo` y `ErpServicio` no se modifica. El valor editable vive en Agro App para poder ajustar supuestos comerciales, costos estimados y protocolos sin alterar la informacion importada desde ALBOR.

Toda edicion debe pasar por backend, validar permisos, cliente y vinculacion ERP, y registrar auditoria con valores anteriores y nuevos.

## Insumos como padron global

Los insumos se consideran un padron global del cliente, igual que zonas, actividades, especies, campanias, servicios/labores, unidades de medida, monedas y puertos.

Aunque `Padrones/Insumos` requiera `x-company`, ALBOR devuelve un catalogo comun para las empresas AGRO seleccionadas. Por eso Agro App guarda los insumos propios y vinculados con `empresaErpId = global`.

La pantalla `Padrones > Insumos` no debe pedir empresa al crear un insumo. El backend fuerza este criterio para evitar registros duplicados por empresa y mantener una unica fuente operativa para protocolos y planificacion.

## Estados de vinculacion en padrones propios

Todo registro de padron creado manualmente desde Agro App nace en estado `provisorio`.

El usuario no elige el estado en el formulario. El estado cambia a `vinculado_erp` solamente cuando se ejecuta una accion explicita de vinculacion contra un registro ERP valido y auditada por backend.

El estado `archivado` no forma parte del contrato del MVP. Si mas adelante se necesita baja logica o desuso operativo, se definira como un flujo separado con permisos, impacto funcional y auditoria propios.

## Estadios fenologicos semilla

Hasta contar con un endpoint ERP para estadios, Agro App mantiene `EstadioFenologicoReferencia` como padron semilla persistido por cliente.

El backend debe asegurar esa semilla al consultar snapshots de planificacion/protocolos y antes de guardar un protocolo. Motivo: las etapas de protocolo tienen una FK real contra `EstadioFenologicoReferencia`, por lo que no deben guardar IDs que solo existan en memoria o en datos demo.

## Limpieza de modelo legacy

Se eliminan las tablas iniciales `Campo`, `Lote`, `Pais`, `Cultivo`, `Labor`, `AnalisisSuelo`, `AvanceSiembra`, `AvanceCosecha` y `Monitoreo`.

Motivo:

- el MVP ya usa padrones propios `*App` como fuente operativa editable;
- la cache del ERP queda en tablas `Erp*`;
- mantener `Campo`/`Lote` viejos generaba doble fuente de verdad;
- las futuras funcionalidades operativas, como precipitaciones, recorridas, monitoreos y adjuntos mobile, deben vincularse a `CampoApp` y `LoteApp`.

Las rutas CRUD antiguas asociadas a esas tablas se retiran del backend. Si en el futuro se implementan monitoreos o avances reales, se crearán modelos nuevos alineados al alcance por cliente, usuario, campo/lote asignado, auditoria y seguridad.
## Carga diferida y cache frontend

La web no debe cargar snapshots pesados al iniciar sesion si la primera pantalla no los necesita.

Criterio acordado para el MVP:

- el login solo debe resolver autenticacion, permisos y datos livianos de navegacion;
- `planificacion/snapshot` se carga bajo demanda al entrar en pantallas que usan planificacion, precios, gastos, protocolos o padrones propios;
- protocolos se cargan bajo demanda al entrar en la pantalla de protocolos;
- padrones ERP importados consultados desde frontend usan cache por token y deduplicacion de requests en vuelo;
- al sincronizar padrones ERP se invalida la cache de importados para no mostrar datos viejos;
- pantallas con formularios pesados deben cargar padrones auxiliares al abrir el modal de alta/edicion, no al ingresar a la pantalla de listado.

Motivo: mantener el inicio de sesion y la navegacion principal rapidos, evitar solicitudes repetidas y reducir bloqueos del overlay global de carga.

La materializacion de padrones propios desde la cache ERP no debe ejecutarse al abrir `planificacion/snapshot`. Ese trabajo se realiza despues de una sincronizacion ERP, porque navegar a Planificacion debe ser una lectura rapida y no una operacion de escritura/preparacion masiva.

## Edicion performante en pantallas pesadas

Los editores con muchas filas, etapas, selects o calculos derivados no deben escribir en estado global en cada tecla.

Patron acordado:

- el listado mantiene estado global liviano;
- el modal o pantalla de edicion abre un borrador local;
- cada input modifica ese borrador local;
- los calculos necesarios para la vista se recalculan dentro del borrador;
- al guardar, el borrador se envia al backend y recien ahi se refresca o reemplaza el estado global;
- cancelar cierra el editor sin ensuciar el estado compartido.

Este criterio se aplica primero al editor de protocolos para evitar renders globales por cada cambio en etapas, labores e insumos.

El patron queda establecido como base para todo el frontend en `docs/PATRONES_FRONTEND.md`.

## 2026-11-06 - Nombre visible y clave de destinos

Se conserva la escritura del nombre visible, limpiando solo extremos y espacios repetidos. La comparacion y unicidad usan por separado `destinoVentaNormalizado`, recalculado por backend sin tildes y en mayusculas.

Motivo: el test existente y la lectura de puertos ERP distinguen presentacion e identidad. Aplicar la clave normalizada al nombre destruia informacion visible sin mejorar la deduplicacion.

Consecuencias: no cambian contratos ni indices; variantes de escritura siguen representando la misma identidad por cliente. No se realiza migracion de datos ni reconstruccion de tildes en nombres historicos. El detalle del flujo y su verificacion esta en `PLANIFICACION_AGRICOLA.md`, seccion de destinos de venta.

## 2026-11-06 - Documentacion y calidad por etapa

Cada etapa del plan de estabilizacion entrega implementacion, validaciones y documentacion funcional/tecnica juntas. La arquitectura vigente se mantiene en `ARQUITECTURA_PROYECTO.md`; el archivo raiz remite a ella para evitar duplicacion.

Aplicamos SOLID separando responsabilidades y dependencias en limites utiles, reutilizando contratos y helpers existentes. No se agregan capas sin una necesidad concreta. La guia detallada y el criterio de cierre estan en `CALIDAD_TESTS_MODULARIZACION.md` y `PLAN_ACCION_ESTABILIZACION.md`.

## 2026-11-06 - Configuracion JWT explicita y errores seguros

JWT comparte una configuracion de clave obligatoria (minimo 32 bytes), HS256 y ocho horas. Firma/verificacion se extraen a un servicio comun y la API valida antes de abrir el puerto. Prisma reutiliza el cargador `.env` respetando valores del proceso, incluso vacios, para no sustituir silenciosamente secretos de despliegue o pruebas.

Los resolvers de auth validan entradas desconocidas antes de usar datos o bcrypt. Se conserva el password exacto y se limita a 72 bytes para evitar truncacion; el minimo de ocho caracteres solo se aplica al registro para conservar logins historicos cortos. No se habilitan campos de rol/cliente en el alta publica.

Las rutas usan un adaptador async reutilizable compatible con Express 4. El middleware conserva mensajes controlados 4xx, maneja JSON malformado y oculta mensajes y detalles en todos los 5xx. Se prueba HTTP real con dependencias de infraestructura sustituidas para verificar el limite de transporte sin requerir datos operativos.

Consecuencias: claves cortas impiden el arranque y rotar una clave invalida sesiones. No se rota el `.env` automaticamente porque el cifrado ERP existente puede usar JWT como fallback; revisar el material de cifrado antes de actualizar. Se mantienen contratos de sesion y persistencia. Operacion, limitaciones y pruebas en `AUTENTICACION.md`.

## 2026-11-06 - Cola offline por propietario y guardado previo al envio

La cola activa se particiona por cliente/usuario con formato versionado. Se guardan los registros antes de iniciar solicitudes y se conserva su ID durante los reintentos, reutilizando la idempotencia del backend. Motivo: un timeout posterior a un alta no debe originar otra carga con un ID distinto.

Las mutaciones y sincronizaciones se excluyen por propietario dentro de un runtime, compartiendo la misma instancia de adaptador. El coordinador de sincronizacion depende de contratos pequenos de almacenamiento/red y persiste cada foto confirmada antes de enviar el registro. Un cambio de sesion detiene nuevas solicitudes; las ya iniciadas solo pueden actualizar la cola capturada del propietario original.

Los registros legacy globales quedan preservados sin reasignacion automatica: no contienen evidencia suficiente del propietario. Para futuras recuperaciones se necesita un proceso controlado. No se implementan ahora coordinacion entre pestanas, login offline ni limpieza de fotos/objetos huerfanos. Detalles y limites en `OFFLINE.md`; recorrido de dispositivo pendiente en `MOBILE_TESTING.md`.

## 2026-11-06 - Rotacion autorizada del JWT de desarrollo

El usuario autorizo actualizar el JWT en desarrollo antes del primer lanzamiento. Se genero una clave aleatoria propia y se comprobo localmente que el material efectivo de cifrado ERP se mantiene, con cifrado/descifrado antes y despues. No se imprimieron secretos ni se modificaron datos de base; `.env` no se versiona. Las sesiones emitidas con la clave anterior requieren volver a autenticarse tras reiniciar la API.

## 2026-11-06 - Reserva ERP persistente y transaccion protegida

Se reemplaza la coordinacion en memoria por reserva PostgreSQL por cliente, token de propietario, historial y vencimiento. HTTP y ambos CLI usan el mismo coordinador. La adquisicion y recuperacion son atomicas y una liberacion vieja no elimina una reserva nueva.

El vencimiento solo no impide que un trabajador pausado vuelva a escribir. Se eligio una transaccion con tiempo maximo y contexto AsyncLocalStorage que alcanza los servicios indirectos; los bloques transaccionales anidados se unen a esa unidad. Al expirar no hay fallback a un cliente global. La reserva inicial/historial se confirman antes del trabajo para conservar trazabilidad aun si este se revierte.

La cache actual contiene maestros globales y refrescos destructivos. Se agrega una puerta de escritura compartida entre clientes para evitar carreras; una fuente ERP independiente por cliente requerira particionar esa cache. La transaccion incluye lecturas remotas y mantiene una conexion: es una solucion acotada con TTL, que debe evolucionar a descarga/aplicacion separadas para jobs largos y mayor paralelismo.

La primera prueba PostgreSQL no pudo conectar porque la base estaba pausada. Tras reactivarla se aprobo el test real en un schema temporal, que se elimino al terminar. El usuario aplico la migracion al schema agro_app y db:status confirmo 33 migraciones actualizadas; se verifico la corrida 45e3e349-6943-48df-bb8a-0081909c0948 completada y sin reserva restante para su cliente. La etapa 4 queda completada. Ver `ERP_CONCURRENCIA.md` para operacion y evidencia.

## 2026-11-06 - Integracion HTTP con PostgreSQL aislado

Se separa composicion Express (`crearApp`) del servidor para ejecutar los mismos routers/middleware/servicios por HTTP sin lanzar la API al importar. Las pruebas usan un schema aleatorio por corrida, migraciones reales y fixtures ficticios, con configuracion TEST_DATABASE_URL explicita y sin fallback a la base operativa. El entorno temporal se elimina al terminar, tambien ante fallos. La separacion es por schema; en CI se puede apuntar a una base/rol dedicados.

El replay detecto diferencias de nombres en migraciones historicas y consultas de catalogo sin alcance de schema. Se agrega compatibilidad antes del paso afectado, sin editar checksums aplicados. Si ese paso ya fue completado, la compatibilidad retorna sin modificar objetos. Se probaron ambas ramas y se registro la migracion en agro_app con deploy normal. Hay 34 migraciones versionadas.

El pooler produjo un timeout del advisory lock global de Prisma durante una repeticion. Solo el subproceso que migra un schema nuevo/exclusivo deshabilita ese lock; los despliegues operativos y bloqueos de negocio lo conservan. No se usa esta excepcion sobre un schema compartido.

Las regresiones HTTP demostraron que permisos de admin no bastaban para aislar rutas parametrizadas por cliente y escrituras de planificacion. Se exige cliente de sesion, se valida el propietario persistido y las referencias de linea. No existe un rol superadmin implicito. El cierre de recorridas valida origen y el cierre de planificacion reutiliza el timeout transaccional de 60s del guardado, conservando rollback.

Resultado: 14 recorridos de integracion aprobados y suite rapida en verde. El proveedor ERP de la suite se mantiene mock para no consumir credenciales reales; las pruebas de dispositivo, UI y proveedores externos conservan su alcance separado. Guia de operacion y limites en `PRUEBAS_INTEGRACION.md`.

## 2026-11-13 - Zonas vinculadas: datos maestros ERP

Al confirmar una vinculacion, conservar el ID App y sus relaciones no implica conservar el nombre/codigo provisorios. Para zonas, `ErpZona` gobierna ambos atributos: se proyectan en el guardado transaccional compartido por Padrones y Notificaciones y se refrescan al materializar despues de sincronizar. La proyeccion se centraliza en `services/zonas/datosZonaErp.ts`. Las diferencias se auditan; los provisorios sin vinculo permanecen editables. Las zonas ya vinculadas se corrigen en la siguiente sincronizacion, sin migracion ni cambio de IDs. No se extiende esta decision a atributos propios de otros padrones.

## 2026-11-13 - Revision de los seis padrones restantes

La revision posterior aplica proyecciones tipadas de datos maestros a campos, lotes, especies, actividades, insumos y labores, compartidas por guardado y sincronizacion. Los padres se resuelven por cliente/ID ERP. Los atributos agronomicos exclusivos de actividades se conservan al aceptar sugerencias. El usuario confirma que precios/costos de insumos y labores siguen siendo propios; se conserva tambien su moneda al vincular, desvincular y refrescar. El backend preserva los importes persistidos al cambiar de vinculo, incluso si una pantalla envia valores ERP. La edicion explicita posterior del importe sobre el mismo vinculo continua habilitada.

El refresco carga fuentes/catalogos en lotes, escribe solo diferencias y audita dentro de la transaccion/lock existentes. No se modifican snapshots historicos ni provisorios sin ERP. Una copia nueva solo inicializa importes ERP si puede resolver su moneda; nunca presupone USD. Matriz, responsabilidades, limites y operacion en [AUDITORIA_VINCULACION_PADRONES.md](AUDITORIA_VINCULACION_PADRONES.md). Esta ampliacion reemplaza la conservacion indiscriminada de los nombres/codigos App de padrones vinculados, manteniendo sus IDs y atributos propios.
