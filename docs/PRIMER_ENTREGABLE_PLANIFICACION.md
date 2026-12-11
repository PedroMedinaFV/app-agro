# Primer entregable: planificacion, anexos, cambios y consulta externa

Fecha de alcance: 2026-11-27. Planificacion/anexos y consulta externa implementados; regresion previa de 26/26 aprobados despues de mejorar timeout. Avance siguiente: base de gestion y preparacion de borradores estructurados con simulacion y editor web implementados; comunicacion y confirmacion de cambios en ALBOR siguen pendientes. Instalacion operativa de las migraciones, consumidor externo real y recorrido manual pendientes. No hay escritura en ALBOR.

## Resultado esperado

Cerrar un recorrido usable: planificar una campania, cerrar la original, incorporar nuevas unidades mediante anexos, comunicar y seguir modificaciones posteriores, evaluar su impacto economico y exponer informacion estructurada para una aplicacion externa. Mantener la historia aprobada y distinguir lo que esta propuesto de lo confirmado en gestion.

La primera entrega de cambios mantiene ejecucion manual en ALBOR: se notifica al responsable de gestion agricola, quien modifica el ERP y confirma los valores efectivamente aplicados. La escritura directa App → ALBOR pertenece a la segunda etapa ya acordada. La consulta externa de esta entrega es lectura; no implica que la App ya ejecute cambios en ERP.

## Bloques y criterio de cierre

| Bloque | Incluye | Criterio de cierre |
| --- | --- | --- |
| Planificacion base | Escenarios, actividades por lote, superficies, protocolos y supuestos economicos | Guardado fiable, retiro explicito de pendientes, cierre valido, snapshots y auditoria; validacion con datos reales |
| Anexos | Nuevas unidades fuera del alcance aprobado, editor compartido y consolidado | Original intacta, lotes sin doble reserva, cierre y consulta/exportacion coherentes |
| Solicitudes de cambio | Modificaciones del planteo existente y su impacto | Antes/despues trazable, version de referencia, comunicacion al responsable, seguimiento y confirmacion de ejecucion manual ERP |
| Consulta externa | Primera foto aprobada de la original y de cada anexo, con el mismo esquema | Respuesta `data.planificacion` y `data.anexos`, snapshots historicos, autenticacion y prueba de consumo externo; los cambios posteriores se consultan en ALBOR |
| Validacion y entrega | Pruebas, documentacion y preparacion del ambiente | Migraciones verificadas, controles automaticos y recorrido manual completo; limites conocidos explicitos |

Planificacion/anexos y la consulta externa tienen implementacion/pruebas previas, con instalacion/recorrido operativo por comprobar. La preparacion de cambios agrega carga inicial declarada, base versionada y borradores comparativos; el circuito completo aun requiere comunicar al responsable y confirmar lo efectivamente aplicado. No marcar el entregable completo por la existencia de un borrador o del endpoint externo.

## Alcance minimo estructurado de las solicitudes

Los siguientes cambios, mencionados por el usuario, deben tener representacion y calculo de impacto en el primer entregable; una nota libre o un Excel adjunto no bastan para darlos por terminados:

- Cambiar actividad/cultivo planificado de un lote y su protocolo asociado.
- Cambiar la superficie planificada de una linea, validando limites, alcance y unidad de medida. Una modificacion del planteo no sobrescribe por si sola la superficie maestra gobernada por ERP.
- Agregar, quitar o sustituir insumos de un cultivo/planteo, indicando objetivo, unidad, dosis, cantidad y precio de referencia utilizado cuando corresponda.
- Cambiar dosis, indice de aplicacion y cantidades de insumos/labores, manteniendo separados sus significados y aplicando las reglas de calculo del dominio.
- Cambiar rendimiento estimado y supuestos economicos del planteo, incluidos costos/precios de labores e insumos cuando integren la modificacion.

El alcance es el planteo del lote/cultivo/documento indicado. No confundirlo con editar un protocolo maestro para todos sus usos ni propagar un cambio silenciosamente a otras campanias. Un grupo puede contener varias modificaciones relacionadas; debe mostrar impacto conjunto y ejecucion por item cuando sea parcial.

Para otras categorias no modeladas aun, se conserva la posibilidad prevista de comunicar contexto/adjuntos con limitaciones visibles. Su calculo automatico se prioriza por separado. No declarar impacto cero si no esta disponible.

Las solicitudes no reabren ni alteran la original/anexos cerrados: construyen revisiones de gestion. Nuevas unidades siguen el proceso de anexos; cambios sobre unidades ya aprobadas siguen el de solicitudes/revisiones. Ver [SOLICITUDES_CAMBIO_Y_NOTIFICACIONES.md](SOLICITUDES_CAMBIO_Y_NOTIFICACIONES.md).

## API externa: primera foto aprobada

El objetivo confirmado por el usuario es obtener la primera foto de la planificacion y la primera foto de cada anexo. La aplicacion externa consulta los cambios posteriores directamente desde ALBOR; no los obtiene por esta API de Agro App. Las solicitudes y sus impactos siguen formando parte del proceso interno de App.

Ya existen `GET /planificacion/resumen`, `GET /planificacion/:id/snapshot` y `GET /planificacion/:id/consolidado`, protegidos por sesion y permisos. Se pueden reutilizar sus repositorios, mappers y controles mediante un adaptador. El contrato externo debe leer datos congelados al cerrar, no mezclar referencias actuales ni adoptar automaticamente la respuesta interna de consolidado.

Endpoint principal implementado en codigo; disponible en cada ambiente despues de instalar la migracion y desplegar la API. Operacion y contrato completo en [API_PLANIFICACION_EXTERNA.md](API_PLANIFICACION_EXTERNA.md):

```http
GET /integraciones/v1/planificaciones/:originalId
```

Estructura de respuesta acordada:

```json
{
  "data": {
    "planificacion": {
      "id": "planificacion-original",
      "tipoDocumento": "base",
      "planificacionOriginalId": null,
      "numeroAnexo": null,
      "campaniaErpId": "campania-26-27",
      "estado": "cerrada",
      "lineas": []
    },
    "anexos": [
      {
        "id": "anexo-1",
        "tipoDocumento": "anexo",
        "planificacionOriginalId": "planificacion-original",
        "numeroAnexo": 1,
        "campaniaErpId": "campania-26-27",
        "estado": "cerrada",
        "lineas": []
      }
    ]
  }
}
```

El ejemplo muestra cabeceras abreviadas; las lineas se completan en el contrato tecnico con el detalle productivo/economico. `planificacion` y cada elemento de `anexos` usan el mismo DTO, con metadatos de parentesco/numero nulos cuando no correspondan. `anexos` siempre es un arreglo, incluso cuando esta vacio, ordenado por numero de anexo. No se suman las lineas de anexos dentro de `planificacion`: cada documento mantiene su foto y su origen.

### Contenido de cada foto

- Cabecera: ID, tipo, original asociada, numero de anexo, campania, estado, nombre y fechas de cierre/incorporacion que correspondan.
- Lineas por campo/lote/actividad, superficies y rendimientos aprobados; identificadores App y referencias ERP conocidas en esa foto. Una referencia ERP ausente debe ser explicita, sin inventar IDs para provisorios.
- Protocolo y detalle copiado al cierre: etapas, labores, insumos, unidades, dosis, indices de aplicacion, cantidades y costos/precios utilizados.
- Supuestos comerciales, ingresos, costos, gastos, margen y totales propios del documento; moneda y denominadores explicitos.

La fuente es el snapshot aprobado de cada documento. No reemplazar nombres, dosis, superficies, rendimientos, precios o costos por sus valores actuales en maestros o por valores provenientes de solicitudes. Las referencias tecnicas que requieran resolucion de identidad no deben modificar los valores historicos aprobados ni confundirse con un cambio del planteo.

Un anexo que cierre despues aparece como otra foto independiente en `anexos`; la foto de la original y de los anexos ya publicados permanece igual. Los borradores no se exportan como fotos aprobadas. Una original inexistente, ajena o aun no cerrada no produce una respuesta que parezca planificacion publicada.

### Lo que no incluye esta respuesta

No agregar solicitudes, pendientes, simulaciones, revisiones con cambios aplicados, vigente de gestion ni una version consolidada alterada por cambios posteriores. Esos conceptos pueden consultarse y compararse dentro de la app, pero no pertenecen a este contrato externo. El consumidor obtiene la evolucion real del planteo desde el ERP.

La disponibilidad de esta primera foto no depende de confirmar su carga inicial en ALBOR ni de implementar todo el modulo de cambios. Puede consumirse para hacer esa primera carga. La futura escritura App -> ALBOR tampoco cambia este proposito de lectura historica.

Si el consumidor necesita descubrir IDs sin depender de la pantalla, se puede agregar el listado auxiliar `GET /integraciones/v1/planificaciones?campaniaErpId=...`, autenticado y paginado. Su alcance es descubrir originales publicables y nuevos anexos, no publicar cambios de gestion. El listado es complementario; el contrato principal solicitado es el detalle con `data.planificacion` y `data.anexos`.

### Seguridad y consistencia del contrato

- Identidad propia de la aplicacion consumidora, con credencial revocable, rotacion y permiso de lectura; cliente y alcance se obtienen de esa identidad. No compartir un JWT de administrador, crear acceso anonimo ni aceptar un `clienteId` arbitrario para cambiar de organizacion. Elegir el mecanismo concreto al implementar y documentar provision/revocacion.
- Aplicar permisos de campo y visibilidad economica a detalle y totales. No presentar una vista filtrada como foto completa sin indicar su alcance al consumidor. No exponer schema Prisma, credenciales ni datos secretos ERP.
- Respuestas JSON versionadas mediante la ruta, errores controlados y ejemplos de consumo. Conservar la envoltura `data` y el mismo esquema para base/anexos.
- Leer cabeceras, lineas y snapshots de manera consistente; no completar una cabecera historica con costos actuales ni con revisiones de gestion.
- Si se ofrece revision de exportacion, ETag o lectura incremental, cambia por incorporacion de nuevas fotos publicables, como el cierre de un anexo. Una solicitud, una confirmacion de cambios ERP o una actualizacion de maestros no altera por si sola el contenido ni la revision de estas fotos.
- Conservar IDs estables para que el consumidor no duplique cargas. Si se incorpora un listado incremental, detectar cierres de anexos sin depender solo de `updatedAt` de la original, que permanece inmutable.
- Registrar uso de la integracion sin almacenar credenciales en logs y establecer limites/paginacion. Este endpoint no ejecuta cambios en ERP.

Implementacion del bloque de consulta (2026-11-27): foto JSON persistida al cerrar cada documento y protegida contra UPDATE/DELETE; recuperacion de historicos solo desde snapshots suficientes; credenciales externas de alta/rotacion/revocacion administradas con sesion de admin, alcance por cliente/campos y autorizacion economica explicita. La familia se entrega completa o se rechaza; ETag cambia al aparecer otro anexo cerrado. No hay listado externo auxiliar ni cambios publicados. Tras reactivar PostgreSQL, el recorrido nuevo aprobo con 37 migraciones en un esquema temporal eliminado al finalizar. Esto no aplica la migracion al schema operativo ni reemplaza probar un consumidor externo real.

## Orden de ejecucion

Bloque de preparacion implementado: [CAMBIOS_PLANIFICACION_BORRADORES.md](CAMBIOS_PLANIFICACION_BORRADORES.md). Version 1 inmutable por documento, declaracion de referencia/fecha/moneda ERP, borradores propios con edicion optimista e impacto sobre las lineas modificadas. El proximo paso de codigo es comunicar una revision inmutable a un responsable configurado, con tarea/notificacion y seguimiento; luego confirmar valores finales por item y avanzar el vigente. La lectura externa conserva las fotos iniciales.

1. Reconciliar estado real de planificacion/anexos: migraciones instaladas, problemas pendientes y recorrido con datos reales. Validar cierre incompleto, retiro de lotes, anexos y consolidado.
2. Definir base/version vigente de gestion y casos de cambio estructurados del alcance minimo. Mantener esa evolucion interna separada de las fotos aprobadas que publica la API externa.
3. Implementar cambios y simulacion economica, comunicacion al responsable y confirmacion manual de lo realizado en ALBOR. Verificar conflictos, ejecucion parcial y preservacion de historia.
4. Publicar y documentar la API externa versionada de primera foto, con su autenticacion/alcance. Este bloque puede avanzar en paralelo al modulo de cambios y no depende de sus revisiones confirmadas.
5. Ejecutar pruebas completas y una prueba de consumo externo: misma estructura base/anexos, snapshots sin cambios ante nuevas solicitudes o cambios ERP/maestros, incorporacion de un nuevo anexo cerrado y permisos. Registrar evidencia y entregar guia funcional/tecnica y de operacion.

## Fuera del foco de esta entrega

Completar nuevos modulos de recorridas/monitoreos, automatizacion NDVI, ordenes de trabajo y escritura directa en ALBOR no es el siguiente objetivo de este entregable. Se mantienen en el roadmap posterior. La segunda etapa de cambios integrados App → ERP se disena compatible desde el inicio y se implementa despues del circuito manual.

No se postergan controles necesarios de seguridad, auditoria, pruebas, recuperacion y documentacion. Los pendientes generales de CI/validacion mobile se mantienen visibles y se resuelven segun el alcance efectivamente entregado; no se declaran aprobados por cambiar la prioridad funcional.

## Aceptacion integral

Se debe demostrar: original cerrada inmutable; anexo incorporado una sola vez; solicitud con actividad/superficie/dosis/indice/insumos y diferencia economica verificable; notificacion al responsable; confirmacion manual ERP con resultado real; comparacion de cambios dentro de App; consulta externa con `data.planificacion` y `data.anexos` usando exclusivamente la primera foto de cada documento cerrado; ningun cambio posterior altera esas fotos; nuevos anexos aparecen por separado; rechazo de acceso ajeno; trazabilidad antes/despues y documentacion suficiente para otro programador y para el consumidor de la API. El consumidor obtiene los cambios posteriores desde ALBOR.
