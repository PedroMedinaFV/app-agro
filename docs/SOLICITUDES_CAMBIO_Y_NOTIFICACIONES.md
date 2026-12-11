# Gestion de cambios de campania y ejecucion en ALBOR

Fecha de diseno: 2026-11-16. Avance 2026-11-27: primer bloque implementado (base de gestion por documento, carga inicial declarada, borradores, calculo comparativo y editor web). Comunicacion al responsable, bandeja, confirmacion manual de cambios y ejecutor integrado siguen pendientes. Sustituye la propuesta anterior de avisos/aprobaciones genericas entre roles. Contratos, permisos, migracion y evidencia del bloque implementado en [CAMBIOS_PLANIFICACION_BORRADORES.md](CAMBIOS_PLANIFICACION_BORRADORES.md).

Prioridad del 2026-11-27: este modulo integra el primer entregable junto con planificacion, anexos y consulta externa. Actividad por lote, superficies, dosis, indice de aplicacion e insumos deben tener representacion estructurada e impacto calculable en ese corte, segun [PRIMER_ENTREGABLE_PLANIFICACION.md](PRIMER_ENTREGABLE_PLANIFICACION.md). Aclaracion del usuario: la API externa entrega solo la primera foto de original/anexos (`data.planificacion` y `data.anexos`). No exporta solicitudes ni fotos modificadas por cambios; el consumidor obtiene la evolucion desde ALBOR. Las comparaciones de impacto y la trazabilidad de cambios se mantienen dentro de App.

## Necesidad de negocio

La planificacion cerrada se carga en ALBOR. Durante la campania, el operador del campo o el gerente de agricultura necesitan introducir modificaciones y comunicarlas al responsable de gestion agricola, que las ejecuta en el ERP. Hoy el intercambio ocurre mediante Excel y avisos separados.

Agro App debe centralizar ese trabajo: registrar el cambio, mostrar su impacto productivo/economico, comunicarlo al responsable, seguir su ejecucion en ALBOR y conservar toda la trazabilidad. La notificacion es una parte del proceso; abrirla o marcarla como leida no significa haber efectuado el cambio en el ERP. No se incorpora una aprobacion jerarquica obligatoria como supuesto del requerimiento.

## Evolucion acordada: ejecucion manual y luego integrada

El usuario confirma dos etapas del mismo proceso. La escritura integrada en ERP es el objetivo de evolucion, no una alternativa descartada; requiere verificar los contratos tecnicos antes de habilitarla.

| Etapa | Quien ejecuta en ALBOR | Notificacion al responsable de gestion agricola |
| --- | --- | --- |
| 1. Comunicacion y ejecucion manual | El responsable recibe el detalle, modifica ALBOR y confirma lo realizado en App | Tarea pendiente que requiere su intervencion; incluye cambios e impacto |
| 2. Ejecucion integrada App → ALBOR | La App envia y ejecuta los cambios soportados mediante la integracion | Resultado de la ejecucion: aplicado, parcial, fallido o pendiente de conciliacion; incluye detalle, impacto y referencias ERP |

En la segunda etapa el responsable deja de ser el ejecutor manual habitual y pasa a supervisar los resultados y resolver excepciones. No se agrega por defecto un paso de aprobacion suya antes de cada envio: el cambio lo inicia un usuario autorizado segun la politica de negocio. La App debe registrar al usuario que lo solicito y al proceso de integracion que lo ejecuto, sin atribuir una accion automatica al responsable notificado.

Se reutilizan el registro de cambio, items, simulacion, revisiones e historial de la primera etapa. El modo de ejecucion queda explicitado por cambio/item (`manual` o `integracion`) y no se modifica retroactivamente. Un tipo de cambio no soportado por el conector puede seguir el circuito manual, indicado expresamente; no se presenta como integrado ni se envia a gestion una tarea duplicada para un item ya ejecutado automaticamente.

## Tres vistas que deben distinguirse

| Vista | Contenido | Uso |
| --- | --- | --- |
| Original aprobada | Planificacion cerrada y sus snapshots originales; anexos identificados como incorporaciones posteriores | Conservar la decision inicial y su historia |
| Vigente confirmado en gestion | Situacion derivada de la base de gestion confirmada y los cambios registrados como efectivamente aplicados en ALBOR | Consultar el ultimo estado confirmado y sus diferencias con la original |
| Propuesta / simulacion | Vigente confirmado mas los cambios seleccionados que todavia no se ejecutaron | Evaluar impacto antes de comunicar o ejecutar |

Un cambio propuesto no modifica la vista vigente confirmada. Una confirmacion manual en la app tampoco equivale a una verificacion automatica contra ALBOR: mostrar fuente, fecha y responsable de la confirmacion y, si existe, fecha de conciliacion por integracion. Si la app no dispone de todos los datos ERP necesarios, indicar que la vista es la ultima situacion confirmada registrada, sin prometer una replica completa ni actualizacion en tiempo real.

La carga inicial en ALBOR debe dejar un punto de partida identificable: documento/version App, referencia ERP cuando exista, quien lo cargo y cuando. Registrar tambien el traslado de anexos para no sumarlos dos veces a la base vigente. No se presupone que el envio inicial ni los cambios puedan automatizarse hoy con los endpoints disponibles.

## Alcance de los cambios

El alcance funcional no se limita a tres atributos: debe permitir registrar modificaciones de cualquier componente relevante del planteo, con detalle estructurado cuando la app pueda representarlo.

Ejemplos: cultivo/actividad, lotes o superficie, protocolo, labores e insumos, dosis, cantidades, momentos/fechas, rendimientos, precios, costos, moneda, destino y gastos comerciales. Una comunicacion puede agrupar cambios relacionados sobre varias lineas/lotes, presentando su detalle y su impacto conjunto.

Cada modificacion debe identificar el cliente, campania, campo/lote, actividad y documento de origen cuando correspondan, el objeto concreto que se cambia, valor anterior, nuevo valor, unidad/moneda y motivo. No confundir un cambio puntual de dosis en un planteo ya cargado con editar un protocolo maestro reutilizable, ni un precio de labor de ese planteo con actualizar el padron general. El usuario debe declarar el alcance y ver los documentos afectados.

La implementacion se organiza por tipos/adaptadores y puede entregarse por etapas. Una categoria todavia no modelada puede comunicarse con descripcion y adjuntos, dejando explicito que no tiene calculo automatico de impacto ni aplicacion automatizada. No representar un impacto desconocido como cero. El mecanismo extensible no habilita actualizaciones arbitrarias de tablas/columnas por nombre enviado desde el cliente.

## Flujo propuesto

1. **Preparar cambio.** Desde el planteo vigente de una campania, el operador o gerente selecciona el alcance y propone las modificaciones. La app conserva la version usada como referencia, el antes/despues y el motivo. El borrador puede incluir comentarios y adjuntos como evidencia; Excel deja de ser el registro principal.
2. **Evaluar impacto.** La app calcula el escenario propuesto y compara ingresos, costos y margen contra el vigente y contra la original. La pantalla distingue cambios pendientes de los ya confirmados en gestion.
3. **Comunicar a gestion.** El usuario envia una revision inmutable del cambio al responsable configurado. Se genera una tarea y su notificacion, con autor, contexto, diferencias, impacto y prioridad. El borrador deja de ser una edicion silenciosa del planteo aprobado.
4. **Tomar y revisar.** El responsable de gestion agricola toma la tarea, puede pedir aclaraciones o devolverla con motivo. Esto organiza la ejecucion; una aprobacion agronomica adicional solo se agrega si el negocio la solicita.
5. **Ejecutar en ALBOR.** En la primera entrega, el responsable realiza la modificacion manualmente en ALBOR siguiendo el detalle de la tarea. La app muestra instrucciones/diferencias aplicables y conserva la referencia al planteo/version a modificar.
6. **Confirmar lo ejecutado.** El responsable registra que cambios aplico, valores finales, fecha, referencia ERP y observaciones/evidencia disponible. Si tuvo que efectuar algo diferente de lo solicitado, se registra la diferencia y se comunica al autor; no se cambia retrospectivamente la propuesta enviada.
7. **Actualizar y notificar.** La app registra una nueva revision vigente confirmada con los valores efectivamente ejecutados, conserva el estado anterior y notifica al autor/interesados. La original y sus snapshots permanecen intactos.

Un cambio informado como aplicado fuera de la app tambien debe poder registrarse y conciliarse con evidencia de origen, sin inventar una solicitud previa ni atribuir a un usuario una accion que no realizo.

## Estados y responsabilidades

Estados iniciales propuestos del cambio comunicado: `borrador`, `comunicado`, `en_gestion`, `devuelto`, `aplicado_en_erp`, `cancelado` y `requiere_conciliacion`. La lectura de la notificacion es un estado individual independiente. Conservar cada revision enviada, devolucion, comentario, asignacion y transicion en el historial.

- Operador de campo / gerente de agricultura: prepara, evalua, comunica y aclara cambios dentro de su ambito.
- Responsable de gestion agricola: recibe/toma, revisa la aplicabilidad, ejecuta en ALBOR y confirma los valores finales.
- Integracion futura: ejecuta los cambios soportados, registra las respuestas de ALBOR y notifica al responsable de gestion para seguimiento o intervencion ante excepciones. En ese modo no se exige una confirmacion manual rutinaria para un resultado ya confirmado por ERP.
- Interesados autorizados: reciben el resultado o avisos de impacto segun configuracion de cliente/campo/campania.

Estos son perfiles funcionales; el enum actual de roles no incluye todos esos nombres. Al implementar se deben definir capacidades y su asignacion a roles existentes o nuevos. No ampliar permisos por interpretar el nombre de un rol ni exigir que el ejecutor sea necesariamente un administrador o responsable de compras.

Si hay varios responsables, la tarea tiene un responsable activo y reasignaciones auditadas. La ausencia de responsable debe quedar visible y resolverse antes de comunicar; no generar pendientes huerfanos. El registro mantiene autor y ejecutor reales aun si excepcionalmente una misma persona cumple ambos perfiles; no introducir una prohibicion de autoejecucion como regla no solicitada.

Para grupos de cambios con ejecucion parcial, conservar el estado de cada item y el avance del conjunto. No marcar el conjunto completo como aplicado si faltan items. Si la confirmacion parcial no se incluye en el primer corte tecnico, el sistema debe bloquear el cierre total hasta completar todos los items, sin perder el detalle de lo ya efectuado.

## Impacto economico y comparacion

Mostrar por cambio, lote/campo y campania: situacion original, vigente confirmada, propuesta y diferencias absolutas/porcentuales cuando sean calculables. Incluir hectareas, produccion estimada, ingreso bruto/neto, costos productivos, gastos comerciales, margen total y margen por ha, con denominadores explicitos. Evitar sumar dos veces un cambio agrupado y sus items o computar varias veces la misma superficie por doble cultivo.

Reutilizar los calculos y reglas de Agro App. Una dosis puede modificar el costo del protocolo/planteo; el rinde, la produccion e ingresos; una labor, los costos y margen. Las dependencias se recalculan en la simulacion correspondiente, sin modificar silenciosamente otros documentos o maestros.

Conservar las versiones de precios, costos, protocolos, reglas de calculo, moneda y tipo de cambio que fundamentan cada comparacion. No mezclar importes de monedas distintas ni cambiar una moneda como si fuera solo una etiqueta. Si no puede normalizarse una comparacion, mostrar la limitacion y los importes en sus monedas. Son estimaciones del planteo; no presentarlas como resultado economico real de ejecucion si no se importaron consumos/producciones reales.

## Inmutabilidad, versiones y concurrencia

La original cerrada se mantiene como base historica. Los cambios posteriores se representan en revisiones/snapshots de gestion, no reabriendo ni sobrescribiendo la original. Un anexo conserva su funcion de incorporar unidades no planificadas: este modulo cubre modificaciones del planteo existente y puede referenciar anexos cuando el cambio afecte unidades incorporadas por ellos.

Una propuesta se basa en una revision vigente identificada. Si otro cambio fue confirmado antes de ejecutarla, el responsable debe ver el conflicto y revisar/recalcular; no se aplica una propuesta obsoleta sobre valores diferentes sin confirmacion expresa. Los cambios independientes pueden combinarse segun sus dependencias; los que afectan el mismo alcance requieren orden explicito. Corregir una comunicacion enviada genera otra revision, conservando la anterior.

La confirmacion en la app y la escritura manual en ALBOR no son una transaccion atomica entre sistemas. Prever los casos de ALBOR actualizado pero app aun pendiente, errores o valores discrepantes: recuperar/confirmar/conciliar con evidencia, sin repetir automaticamente una operacion en ERP. Reintentos de confirmacion App deben ser idempotentes y no duplicar revisiones ni notificaciones.

Si ALBOR cambia por fuera del circuito, registrar la diferencia y su conciliacion. Una futura lectura de ERP solo puede validar los campos efectivamente disponibles y mapeados; las sincronizaciones actuales de padrones no prueban que todo un planteo, sus dosis, costos o su ejecucion hayan sido conciliados.

## Auditoria y permisos

Registrar quien propuso, que valores y alcance uso, por que, a quien se comunico, quien tomo/reasigno, que aclaraciones hubo, quien confirmo la ejecucion, que se aplico realmente y cuando. Distinguir fecha declarada de ejecucion ERP de fecha de registro en App. Mantener referencias ERP y evidencia, sin almacenar credenciales ni datos ajenos al proceso.

El historial confirmado no se reescribe: errores se corrigen con eventos/revisiones posteriores. Consultar la diferencia entre lo solicitado y lo ejecutado, y el efecto economico antes/despues. Leer un aviso no resuelve una tarea; completar una tarea no borra las comunicaciones anteriores.

Validar cliente, campos/campania y capacidades en cada acceso y accion. Quien puede proponer un dato no obtiene automaticamente visibilidad sobre todos los costos de la organizacion. Notificaciones, simulaciones, adjuntos y exportaciones deben respetar esos mismos alcances; se necesitan reglas explicitas para quien puede ver el impacto economico completo.

## Propuesta tecnica

Separar el proceso de negocio de la notificacion, reutilizando `NotificacionUsuario` y auditoria donde correspondan. El modelo orientativo comprende:

- Base/revision de gestion por cliente y campania, con documentos App de origen y estado de carga/confirmacion inicial en ERP.
- Cambio de gestion: autor, motivo, alcance, revision de referencia, estado, responsable y revisiones enviadas.
- Items de cambio: objetivo concreto, operacion propuesta, antes/despues, unidades, dependencias y estado de ejecucion.
- Simulacion de impacto: entradas/versiones, calculos, resultados y limitaciones.
- Confirmacion/conciliacion ERP: ejecutor, fecha, referencias, valores efectivamente aplicados y evidencias.
- Eventos de historial, comentarios/adjuntos y notificaciones por destinatario con deduplicacion.

Crear adaptadores tipados por dominio y un calculador de impacto reutilizable. Extender tipos de cambio sin duplicar el flujo de tareas ni permitir SQL arbitrario. Los servicios existentes de edicion de maestros no deben utilizarse para sobrescribir indiscriminadamente snapshots del planteo aprobado.

Confirmar una ejecucion y actualizar revision App, auditoria y notificaciones internas en una transaccion local. Para futuros canales externos, usar eventos persistidos con reintentos y deduplicacion. El envio automatico a ALBOR requiere primero verificar contratos/endpoints y reglas de negocio; no se presume disponible ni forma parte del primer corte manual.

### Preparacion del ejecutor integrado

Separar desde la primera etapa el caso de uso del adaptador que ejecuta/confirma el cambio. La primera implementacion usa el ejecutor manual; la segunda agrega el conector ALBOR sin duplicar el calculador de impacto ni reemplazar el historial.

La integracion debe persistir la intencion de envio y procesarla con una cola de trabajo durable. Registrar por item: identificador de operacion/correlacion, revision de referencia, solicitud enviada, respuesta/referencia ERP, intentos, tiempos y resultado. Los estados de transporte (en cola, enviando, error de envio, resultado incierto) son distintos del estado de negocio confirmado del cambio.

Una respuesta de aceptacion o un envio en cola no significan cambio aplicado. Actualizar la vista vigente solo con evidencia suficiente de ejecucion ERP, segun el contrato verificado. Si hay timeout despues de enviar y el resultado es incierto, consultar/conciliar antes de reenviar; usar idempotencia del ERP si existe y no asumirla si no esta soportada. Una aplicacion parcial conserva resultados por item y solo reintenta lo que corresponda. Si otro usuario modifico el mismo planteo, detectar el conflicto y revisar la propuesta en lugar de sobrescribir valores a ciegas.

Notificar al responsable tanto el exito como las excepciones que requieren accion. El aviso exitoso identifica que la App realizo el cambio, quien lo inicio, que valores quedaron, impacto y referencia ALBOR. Un fallo no genera un aviso de exito; una notificacion no entregada no autoriza repetir la escritura ERP. La lectura del aviso sigue siendo independiente de la ejecucion.

## Roadmap propuesto

1. Validar el proceso con operador/gerente y responsable de gestion: como se carga inicialmente el planteo en ALBOR, identificadores disponibles, cambios habituales, responsabilidades y permisos de impacto economico.
2. Modelar base historica, revisiones vigentes de gestion, cambios agrupados, items e historial. Reutilizar los snapshots/calculos existentes sin debilitar la inmutabilidad de originales/anexos.
3. Implementar preparacion de cambios y simulacion comparativa en App, con contratos extensibles y limitaciones visibles para categorias no calculables aun.
4. Implementar comunicacion, bandeja de gestion, aclaraciones, asignacion y confirmacion manual de ejecucion en ALBOR, con valores realmente aplicados y avance por item.
5. Segunda etapa acordada: verificar endpoints/permisos y mapeos ALBOR, agregar el ejecutor integrado con cola durable, idempotencia/conciliacion y resultados por item, y notificar al responsable de gestion el resultado de los cambios ejecutados por la App. Mantener circuito manual explicito para tipos no soportados.
6. Probar web/mobile y acceso por rol/campo, ejecucion parcial, revisiones concurrentes, fallo despues de ejecutar en ERP, idempotencia, trazabilidad e impacto comparativo.

Criterios de aceptacion: original intacta; un pendiente no modifica el vigente confirmado; se identifican solicitante, responsable y ejecutor; cualquier cambio puede comunicarse sin simular un calculo que no existe; diferencias entre propuesta/ejecucion visibles; costos/ingresos/margen recalculados con entradas trazables; conflictos no sobrescriben revisiones; confirmaciones no duplican efectos; anulaciones/correcciones preservan historia; notificaciones no reemplazan estados de gestion; aislamiento entre clientes y campos; no prometer sincronizacion automatica completa del planteo cuando solo hay padrones importados.

Para la etapa integrada agregar pruebas de envio exitoso con aviso al responsable, respuesta asincrona, timeout con resultado incierto, reintento idempotente, aplicacion parcial, conflicto con cambios externos, recuperacion de trabajos tras reinicio y fallo de notificacion posterior a una escritura confirmada. El responsable no debe tener que repetir manualmente lo que la App ya ejecuto.

Este documento conserva el diseno del circuito completo. El primer bloque implementado requiere `20261127140000_base_gestion_borradores_cambio`; mantiene intactas planificacion/anexos cerrados y no comunica ni ejecuta los borradores. La version vigente inicial es una declaracion manual de carga en ALBOR, no una conciliacion automatica. El proximo bloque incorpora revision enviada inmutable, responsable/tarea y notificacion; despues, confirmacion de valores realmente aplicados y nuevas versiones de gestion.
