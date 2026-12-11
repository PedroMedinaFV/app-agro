# Base de gestion y preparacion de cambios

Fecha: 2026-11-27. Primer bloque implementado del modulo de solicitudes de cambio: carga inicial declarada, base versionada y borradores con simulacion. Comunicacion, bandeja del responsable, aclaraciones y confirmacion de cambios ejecutados quedan para el bloque siguiente. No hay envios ni escrituras en ALBOR en este corte. Evidencia de pruebas al final.

## Recorrido funcional

En **Planificacion**, abrir **Preparar cambios** sobre una original o un anexo cerrado. Cada documento mantiene su propia base: registrar la original no registra automaticamente los anexos ni fusiona sus lotes.

1. Un administrador o planificador registra que la foto aprobada fue cargada en ALBOR: referencia, fecha/hora y moneda USD/ARS. Debe declarar que todos sus importes estan en esa moneda y el precio de venta por tonelada. Es una confirmacion manual de carga, no una comprobacion contra ERP ni una conversion monetaria.
2. El registro crea la version 1 de gestion, copiada de la foto aprobada y protegida contra modificaciones/borrados. Si faltan snapshots historicos suficientes, el registro se bloquea. No se completa una historia con maestros actuales.
3. Un usuario con permiso de propuesta elige lineas del documento, indica el motivo y modifica superficie, rendimiento, precio de venta, gastos comerciales, protocolo/actividad o partidas de insumos/labores.
4. **Evaluar impacto** compara original, base usada y propuesta. **Guardar borrador y evaluar** conserva el motivo, operaciones, entradas copiadas, calculo y numero de edicion. Cada guardado se audita con antes/despues.
5. El autor puede reabrir sus ultimos 50 borradores de ese documento. La pantalla identifica los guardados y advierte si el borrador usa una base anterior. Para trabajar sobre otra base se crea uno nuevo; no se reemplaza silenciosamente la referencia historica.

Una propuesta guardada no modifica la base, la planificacion cerrada, sus maestros, la foto externa ni ALBOR. No se genera aun una tarea/notificacion para gestion. El boton de comunicacion se incorporara con la revision enviada inmutable y su responsable en el bloque siguiente.

## Alcance y permisos

| Rol actual | Preparar/ver impacto | Registrar carga inicial |
| --- | --- | --- |
| Administrador | Todos los campos del cliente | Si |
| Planificador | Todos los campos del cliente | Si |
| Operador de campo | Solo campos ERP asignados | No |
| Responsable de compras | Sin acceso al modulo en este corte | No |

Capacidades: `cambios:leer`, `cambios:proponer`, `cambios:registrar-base`. Se aplican en router y servicio. No se crea ni se interpreta un rol nuevo por su nombre; la configuracion del responsable de gestion corresponde al bloque de comunicacion. La politica general existente para roles desconocidos se conserva.

El servidor deriva cliente/autor del JWT y vuelve a consultar asignaciones en cada operacion. Un operador sin campos visibles recibe 403. Si tiene una parte del documento, la respuesta indica `alcance: campos_asignados`, contiene solo esas lineas y recalcula sus totales despues de filtrar. Los campos/costos de otras unidades no se incluyen. Esta politica interna difiere intencionalmente del contrato externo, que entrega la familia completa o rechaza el acceso.

Los borradores son propios del autor. Un administrador no puede editar el borrador de otro usuario usando su ID. Si se revoca el acceso a un campo, se oculta cualquier borrador que incluya ese campo y se bloquea su modificacion; no se filtra una parte de su impacto como si fuera completo. Los IDs actuales de las relaciones determinan permisos/limites, mientras los valores e identidades copiados conservan su sentido historico.

## Moneda, unidades y calculos

La planificacion historica puede carecer de moneda en precios manuales o en costos copiados del protocolo. Por eso la carga inicial exige una declaracion explicita del usuario responsable: todos los importes del documento deben pertenecer a una misma moneda. Si las referencias de venta o los gastos identifican otra moneda, se rechaza la carga y se requiere conciliacion; no se etiqueta ARS como USD ni se usa un tipo de cambio implicito. Esta declaracion queda auditada separada de la foto original, que no se modifica.

La superficie se expresa en ha, el rendimiento en tn/ha y el precio de venta por tn. Un protocolo de reemplazo requiere confirmar su moneda igual a la base. Agregar o sustituir insumos/labores exige cantidad/dosis y precio/costo explicitos en las unidades seleccionadas y en esa moneda; el servidor toma del padron solo identidad, nombre y unidad. No importa automaticamente el precio actual del maestro ni supone una conversion.

Se reutilizan `calcularCostoInsumoProtocolo`, `calcularCostoLaborProtocolo` y `calcularCostoProtocolo`:

- Insumo por ha = dosis por ha x precio unitario x indice de aplicacion.
- Labor por ha = cantidad por ha x costo unitario x indice de aplicacion.
- Produccion estimada = ha x rinde; ingreso bruto = produccion x precio; neto = bruto - gastos; margen = neto - costo productivo.

Para editar partidas del protocolo aprobado, se aplica la diferencia entre detalle nuevo y anterior al costo por ha usado en la base. Esto conserva componentes/costos propios que ya integraban la linea, sin sustituirlos por el total actual de un maestro. Si solo cambia superficie, se escala el costo por ha aprobado. Elegir otro protocolo toma su costo por ha y copia sus etapas como entrada de la propuesta; no lo edita.

Los gastos referenciados respetan `Tn` o `Ha`. Las diferencias entre el total aprobado y sus items se conservan como componente propio por ha. Un total de gastos ingresado explicitamente es manual y reemplaza esos items para la simulacion. No se convierten gastos desconocidos en cero ni se redondea silenciosamente la base para forzar diferencias.

El resultado incluye original, vigente de referencia, propuesta y diferencia absoluta. Se calcula solo sobre las **lineas modificadas**, con alcance indicado. Margen/ha usa hectareas de cultivo (suma de lineas, no superficie fisica unica); con doble cultivo puede superar el area del lote. Valores no finitos, superficies cero/excesivas y actividades duplicadas en un lote se rechazan. No se suman borradores independientes como si ya fueran un unico cambio aplicado. Porcentajes, comparaciones de campania consolidada y otras monedas/conversiones quedan fuera de este corte.

La simulacion guarda `versionCalculo: 1` junto con sus entradas. Una modificacion futura de reglas debe versionar el calculo y conservar las simulaciones historicas, sin reinterpretarlas silenciosamente.

Cambiar actividad se hace eligiendo un protocolo compatible con campania/campo/zona; la actividad deriva del protocolo validado. Se separa la referencia del cultivo ERP anterior cuando cambia la actividad. Nuevos lotes siguen el circuito de anexos; este modulo no elimina ni agrega lineas aprobadas. Quitar una linea del borrador solo retira esa propuesta.

## Modelo y responsabilidades

- `VersionGestionPlanificacion`: numero por documento, foto JSON inmutable, moneda declarada, referencia/fecha ERP y usuario/instante de registro App. En este corte la unica creacion operativa es la version 1, por carga inicial. Las siguientes versiones se crearan al confirmar cambios en la etapa de gestion; no existe un endpoint generico para inventarlas.
- `BorradorCambioPlanificacion`: autor, documento/cliente, version base, motivo, operaciones tipadas, simulacion copiada y `versionEdicion`. Su estado admitido por esta API es solo `borrador`.
- `AuditoriaEvento`: alta de base y cada alta/edicion de borrador con valores antes/despues. La base y fotos cerradas no se sobrescriben.
- `simulacion.ts`: validacion y adaptadores de cambios/calculo sin I/O. Solo admite operaciones expresamente modeladas; no recibe tabla/columna SQL ni resultados economicos arbitrarios del cliente.
- `cambiosPrisma.ts`: propiedad/asignaciones actuales, fuentes de referencia, transaccion, versiones, persistencia e historial. Reutiliza la captura de fotos, el lock por cliente y el envoltorio de diagnostico de planificacion.
- Routers: transporte/autenticacion/capacidades, respuestas no cacheables. Cliente web: API compartida, hook del borrador y componentes separados de partidas/impacto/panel.

## Concurrencia y recuperacion

La base y las escrituras se coordinan con el lock transaccional por cliente ya utilizado en cierres y consolidaciones. Dos registros iniciales identicos devuelven la misma version; datos diferentes no sobrescriben una carga previa.

Cada guardado exige la version de edicion leida. Dos cambios diferentes desde la misma edicion producen un ganador y un 409. Repetir exactamente el ultimo request, con el mismo ID/counter y contenido, devuelve lo ya guardado sin otra edicion/auditoria ni recapturar precios. Esto permite recuperar una respuesta perdida; no es un reintento automatico de escritura en ERP.

El alta usa INSERT separado de UPDATE. Una colision del ID global entre clientes nunca habilita actualizar el registro de otro cliente; se rechaza. El UPDATE comprueba propietario, documento, cliente y version. Una base vigente distinta de la indicada bloquea guardado/simulacion con 409. Guardar un borrador no avanza la version de gestion ni vuelve obsoletos otros borradores.

Las transacciones conservan 60s de ejecucion y 10s de adquisicion. Diagnostico y respuesta temporal ante expiracion confirmada en [TIMEOUT_PLANIFICACION.md](TIMEOUT_PLANIFICACION.md). La UI conserva la version devuelta antes de refrescar listados, para que un fallo de recarga no haga repetir un guardado con un contador antiguo. Las respuestas de cargas anteriores se descartan al desmontar/cambiar de sesion.

El panel se monta con identidad de documento/sesion y los IDs locales usan un generador compartido que funciona tambien por LAN cuando el navegador no ofrece randomUUID. El fallback genera identidades de entidades, no credenciales; la autorizacion depende siempre del servidor. Las referencias nuevas de padrones pasan por el resolvedor de aliases existente; los snapshots guardados no se reescriben.

## Contrato HTTP interno

Todas las rutas requieren JWT humano, usan el cliente de sesion y llevan `Cache-Control: no-store`. Las credenciales de lectura externa no habilitan este modulo.

| Metodo y ruta | Uso |
| --- | --- |
| `GET /gestion-planificacion/:documentoId` | Foto de referencia segun campos, version, limites actuales y ultimos 50 borradores propios visibles |
| `GET /gestion-planificacion/:documentoId/catalogos` | Protocolos compatibles disponibles, insumos y labores del cliente |
| `POST /gestion-planificacion/:documentoId/base` | Declarar carga inicial en ALBOR, idempotente para la misma declaracion |
| `POST /gestion-planificacion/:documentoId/simular` | Evaluar operaciones contra la version indicada sin guardarlas |
| `PUT /gestion-planificacion/:documentoId/borradores/:id` | Crear/editar y calcular, con version de edicion |

Tipos compartidos en `packages/tipos/src/cambiosPlanificacion.ts`. Ejemplo de carga inicial:

```json
{
  "referenciaErp": "Carga inicial campania 26/27 - documento 123",
  "fechaCargaErp": "2026-11-27T12:00:00Z",
  "moneda": "USD",
  "confirmoMoneda": true
}
```

Ejemplo de guardado (para simular omitir `versionEdicion`):

```json
{
  "versionBaseId": "VERSION_DEVUELTA_POR_EL_SERVIDOR",
  "versionEdicion": 0,
  "motivo": "Ajustar rendimiento y dosis del planteo",
  "items": [{
    "lineaId": "LINEA_DEL_DOCUMENTO",
    "rindeEstimado": 3.8,
    "insumos": [{
      "accion": "editar",
      "etapaId": "ETAPA_COPIADA",
      "id": "PARTIDA_COPIADA",
      "dosisPorHa": 55,
      "indiceAplicacion": 1.2
    }]
  }]
}
```

`items` admite hasta 200 lineas y 500 operaciones de partidas en total. Una linea aparece una sola vez en el grupo. Las operaciones de insumo/labor son `agregar`, `editar` o `quitar`; agregar requiere un ID nuevo estable y padron propio. Quitar solo lleva accion, etapa e ID. Se rechazan campos desconocidos y valores no finitos/negativos. El ID del borrador lo genera el cliente y se conserva ante una respuesta perdida. Las respuestas contienen `version`, `borrador` o `simulacion`, segun la operacion; errores controlados usan `error/detalle`, con 400 de validacion, 401 de sesion, 403 de alcance, 404 de propiedad y 409 de version/conflicto.

## Instalacion y pruebas

Nueva migracion: `20261127140000_base_gestion_borradores_cambio` (38 migraciones en el repositorio). Depende del trigger inmutable de la migracion de fotos anterior. Detener API, verificar ambiente y ejecutar desde la raiz:

```powershell
pnpm --filter agro-app-api db:deploy
pnpm --filter agro-app-api prisma:generate
pnpm --filter agro-app-api db:status
```

Reiniciar API/web y volver a iniciar sesion para renovar la lista de permisos de la interfaz. Esta implementacion no aplica la migracion operativa ni registra cargas reales en ALBOR.

Pruebas automaticas: `pnpm check` y `pnpm test:integration`. Diagnostico del bloque, despues de compilar API:

```powershell
node scripts/run-integration-tests.js '--test-name-pattern=cambios HTTP'
```

La suite usa un esquema aleatorio, 38 migraciones reales y fixtures ficticios; elimina el esquema al finalizar. Pruebas de dominio en `tests/cambios-planificacion.test.js`, permisos en `tests/auth-permisos.test.js` y HTTP/PostgreSQL en `tests/integration/cambios-planificacion.js`.

Recorrido manual pendiente de navegador:

1. Abrir un documento cerrado sin base; confirmar que solo administrador/planificador puede registrar la carga.
2. Declarar referencia/fecha/moneda correctas; verificar que aparece la base y no se reabre la original.
3. Como operador con campos asignados, comprobar que no aparecen lineas/importe de otros campos.
4. Modificar superficie/rinde; editar dosis/indice/costos; agregar/quitar/sustituir partidas; probar cambio de actividad mediante protocolo.
5. Evaluar y comparar el detalle. Guardar, cerrar y reabrir el borrador; comprobar la edicion y conservacion de los valores.
6. Editar en dos pestañas; verificar conflicto de edicion y ausencia de perdida silenciosa. Revocar un campo y comprobar el rechazo.
7. Consultar la API externa antes/despues: fotos de original y anexos iguales. Verificar auditoria del borrador y que no aparezcan tareas ni resultados ERP como si ya se hubiera comunicado/aplicado.

La evidencia automatica vigente se registra en [ESTABILIDAD_MVP.md](ESTABILIDAD_MVP.md). No declarar el circuito completo de solicitudes terminado: faltan revision enviada inmutable, destinatario/tarea, comunicacion, aclaraciones, ejecucion manual por item, confirmacion y nuevas versiones vigentes con lo realmente aplicado.

Validacion automatica del bloque: `pnpm check` aprobado (**316 casos: 315 aprobados, 0 fallidos, 1 PostgreSQL opcional omitido**), tipos/lint y builds completos. Regresion HTTP/PostgreSQL **28/28 aprobados**, aproximadamente 1.160 segundos de tests, 38 migraciones aplicadas y schema `agro_integration_test_b684ce869edd40fb83b2a10564174e6c` eliminado. Despues de un ajuste final de metadatos tecnicos, se repitieron los controles locales y la integracion dirigida: **2/2 aprobados**, unos 130 segundos de tests y limpieza confirmada de `agro_integration_test_6885bce94bff405eab794937e9a540b0`. Incluye catalogos por campo/cliente, precio explicito independiente del maestro y tipo tecnico del insumo agregado/sustituido. No se aplico la migracion operativa ni se realizo el recorrido manual de navegador.
