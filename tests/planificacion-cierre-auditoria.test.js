const test = require('node:test');
const assert = require('node:assert/strict');
const {
  cerrarPlanificacionEnTransaccion,
} = require('../apps/api/dist/services/planificacion/planificacionesPrisma');

const fechaBase = new Date('2026-10-01T12:00:00.000Z');

function crearLinea(overrides = {}) {
  return {
    id: 'linea-1',
    planificacionId: 'plan-1',
    empresaErpId: 'empresa-1',
    campoAppId: 'campo-1',
    campoErpId: 'empresa:1:campo:1',
    loteAppId: 'lote-1',
    loteErpId: 'empresa:1:lote:1',
    actividadAppId: 'actividad-1',
    actividadErpId: 'actividad:1',
    cultivoErpId: 'empresa:1:cultivo:1',
    destinoReferenciaId: 'destino-1',
    destinoVenta: 'Puerto Norte',
    destinoVentaManual: false,
    precioReferenciaId: 'precio-1',
    precioVentaEstimado: 200,
    precioVentaManual: false,
    hectareasPlanificadas: 10,
    rindeEstimado: 3,
    gastosComercialesReferenciaId: 'gasto-1',
    gastosComercialesEstimados: 600,
    protocoloId: 'protocolo-1',
    ingresoBrutoEstimado: 1,
    ingresoNetoEstimado: 1,
    costoProduccionEstimado: 1500,
    margenBrutoEstimado: 1,
    margenBrutoActualizado: null,
    estado: 'aprobada',
    createdAt: fechaBase,
    updatedAt: fechaBase,
    ...overrides,
  };
}

function crearPlanificacion(overrides = {}) {
  return {
    id: 'plan-1',
    clienteId: 'cliente-1',
    campaniaErpId: 'campania-26',
    nombre: 'Plan campania 26',
    descripcion: null,
    estado: 'aprobada',
    escenarioOriginal: false,
    escenarioBloqueadoPorId: null,
    cerradaPor: null,
    cerradaAt: null,
    motivoCierre: null,
    createdAt: fechaBase,
    updatedAt: fechaBase,
    lineas: [crearLinea()],
    ...overrides,
  };
}

function crearTx({ existente = crearPlanificacion(), alternativos = [] } = {}) {
  const auditorias = [];
  const lineasActualizadas = [];
  const planificacionesActualizadas = [];
  const updateManyCalls = [];
  const fotos = [];

  const tx = {
    fotoPlanificacion: { create: async (args) => { fotos.push(args.data); return args.data; } },
    $queryRaw: async () => [],
    planificacionLoteAprobado: { createMany: async () => ({count: 1}) },
    loteApp: {
      count: async () => new Set(existente.lineas.map((l) => l.loteAppId)).size,
      findMany: async () => existente.lineas.map((linea) => ({
        id: linea.loteAppId,
        clienteId: existente.clienteId,
        campoAppId: linea.campoAppId,
        loteErpId: linea.loteErpId,
        nombre: `Lote ${linea.loteAppId}`,
        codigoInterno: `LOT-${linea.loteAppId}`,
        superficieTotal: 100,
        superficieProductiva: 95,
        estadoVinculacion: 'vinculado_erp',
        createdAt: fechaBase,
        updatedAt: fechaBase,
      })),
    },
    campoApp: {
      findMany: async () => [{
        id: 'campo-1',
        clienteId: 'cliente-1',
        empresaErpId: 'empresa-1',
        campoErpId: 'empresa:1:campo:1',
        nombre: 'Campo Norte',
        codigoInterno: 'CAM-1',
        zonaAppId: 'zona-1',
        zonaErpId: 'zona-erp-1',
        estadoVinculacion: 'vinculado_erp',
        createdAt: fechaBase,
        updatedAt: fechaBase,
      }],
    },
    actividadApp: {
      findMany: async () => [{
        id: 'actividad-1',
        clienteId: 'cliente-1',
        empresaErpId: 'empresa-1',
        actividadErpId: 'actividad:1',
        especieAppId: 'especie-1',
        especieErpId: 'especie:1',
        nombre: 'Soja primera',
        codigoInterno: 'SOJA-1',
        tipoGrano: 'gruesa',
        tipoCultivo: 'primera',
        epocaSiembra: 'verano',
        estadoVinculacion: 'vinculado_erp',
        createdAt: fechaBase,
        updatedAt: fechaBase,
      }],
    },
    erpCultivo: {
      findMany: async () => [{
        empresaErpId: 'empresa-1',
        erpId: 'empresa:1:cultivo:1',
        idCultivo: 1,
        codigo: 'CULT-1',
        nombre: 'Cultivo soja',
        idCampo: 1,
        campoErpId: 'empresa:1:campo:1',
        idLote: 1,
        loteErpId: 'empresa:1:lote:1',
        idActividad: 1,
        actividadErpId: 'actividad:1',
        idEspecie: 1,
        especieErpId: 'especie:1',
        idCampania: 26,
        campaniaErpId: 'campania-26',
        hectareas: 10,
        hectareasSembradas: 10,
        hectareasCosechadas: 0,
        idPuerto: null,
        distanciaPuerto: null,
        idPersonalResponsable: null,
        esAgriculturaIntensiva: true,
        socioEnFuncionAportes: false,
        activo: true,
        actualizadoEn: fechaBase,
      }],
    },
    gastoComercialApp: {
      findMany: async () => [{
        id: 'gasto-1',
        clienteId: 'cliente-1',
        campaniaErpId: 'campania-26',
        empresaErpId: 'empresa-1',
        zonaAppId: null,
        zonaErpId: null,
        campoAppId: null,
        campoErpId: null,
        actividadAppId: 'actividad-1',
        actividadErpId: 'actividad:1',
        destinoVenta: 'Puerto Norte',
        descripcion: 'Gastos puerto norte',
        items: [{
          conceptoGastoComercialId: 'concepto-1',
          conceptoNombre: 'Flete',
          valorPorTonelada: 20,
          unidadCalculo: 'Tn',
          moneda: 'USD',
        }],
        activo: true,
        createdAt: fechaBase,
        updatedAt: fechaBase,
      }],
    },
    destinoApp: {
      findMany: async () => [{
        id: 'destino-1',
        clienteId: 'cliente-1',
        empresaErpId: 'empresa-1',
        zonaErpId: null,
        campoAppId: null,
        campoErpId: null,
        actividadAppId: 'actividad-1',
        actividadErpId: 'actividad:1',
        especieErpId: null,
        cultivoErpId: 'empresa:1:cultivo:1',
        destinoVenta: 'Puerto Norte',
        destinoVentaNormalizado: 'PUERTO NORTE',
        descripcion: 'Destino comercial base',
        activo: true,
        createdAt: fechaBase,
        updatedAt: fechaBase,
      }],
    },
    precioApp: {
      findMany: async () => [{
        id: 'precio-1',
        clienteId: 'cliente-1',
        empresaErpId: 'empresa-1',
        actividadAppId: 'actividad-1',
        actividadErpId: 'actividad:1',
        especieAppId: null,
        especieErpId: null,
        cultivoErpId: 'empresa:1:cultivo:1',
        destinoVenta: 'Puerto Norte',
        valor: 200,
        moneda: 'USD',
        unidad: 'tn',
        fuente: 'Pizarra',
        observaciones: 'Referencia semanal',
        activo: true,
        createdAt: fechaBase,
        updatedAt: fechaBase,
      }],
    },
    protocoloProductivo: {
      findMany: async () => [{
        id: 'protocolo-1',
        clienteId: 'cliente-1',
        nombre: 'Protocolo soja',
        descripcion: 'Paquete base',
        protocoloOrigenId: null,
        empresaErpId: 'empresa-1',
        campaniaErpId: 'campania-26',
        actividadAppId: 'actividad-1',
        actividadErpId: 'actividad:1',
        tipoFecha: 'relativa_siembra',
        fechaSiembra: null,
        zonaAppId: null,
        campoAppId: null,
        costoEstimadoPorHa: 150,
        activo: true,
        createdAt: fechaBase,
        updatedAt: fechaBase,
        etapas: [{
          id: 'etapa-1',
          protocoloId: 'protocolo-1',
          estadioReferenciaId: 'estadio-1',
          estadioCodigo: 'VE',
          orden: 1,
          nombre: 'Siembra',
          descripcion: null,
          fechaObjetivo: null,
          diasDesdeSiembra: 0,
          observaciones: null,
          labores: [{
            id: 'labor-1',
            etapaId: 'etapa-1',
            servicioAppId: 'servicio-1',
            indiceAplicacion: 1,
            nombre: 'Siembra directa',
            descripcion: null,
            unidad: 'ha',
            cantidadPorHa: 1,
            costoUnitario: 80,
            costoPorHa: 80,
            momentoEstimado: null,
          }],
          insumos: [{
            id: 'insumo-1',
            etapaId: 'etapa-1',
            indiceAplicacion: 1,
            insumoAppId: 'insumo-app-1',
            insumoErpId: 'insumo-erp-1',
            nombre: 'Semilla soja',
            tipo: 'Semilla',
            unidad: 'kg',
            dosisPorHa: 50,
            precioUnitarioEstimado: 1.4,
            costoPorHa: 70,
            momentoEstimado: null,
          }],
        }],
      }],
    },
    planificacionAgricolaLinea: {
      update: async (args) => {
        lineasActualizadas.push(args);
        return args.data;
      },
    },
    planificacionAgricola: {
      findUnique: async () => existente,
      findUniqueOrThrow: async () => existente,
      findMany: async () => alternativos,
      updateMany: async (args) => {
        updateManyCalls.push(args);
        return { count: alternativos.length };
      },
      update: async (args) => {
        planificacionesActualizadas.push(args);
        const lineasCerradas = existente.lineas.map((linea) => ({
          ...linea,
          ...lineasActualizadas.find((a) => a.where.id === linea.id)?.data,
          ingresoBrutoEstimado: linea.hectareasPlanificadas * linea.rindeEstimado * linea.precioVentaEstimado,
          ingresoNetoEstimado: (linea.hectareasPlanificadas * linea.rindeEstimado * linea.precioVentaEstimado) - linea.gastosComercialesEstimados,
          margenBrutoEstimado: ((linea.hectareasPlanificadas * linea.rindeEstimado * linea.precioVentaEstimado) - linea.gastosComercialesEstimados) - linea.costoProduccionEstimado,
          margenBrutoActualizado: ((linea.hectareasPlanificadas * linea.rindeEstimado * linea.precioVentaEstimado) - linea.gastosComercialesEstimados) - linea.costoProduccionEstimado,
          estado: 'cerrada',
          updatedAt: fechaBase,
        }));

        return {
          ...existente,
          ...args.data,
          cerradaAt: fechaBase,
          lineas: lineasCerradas,
          updatedAt: fechaBase,
        };
      },
    },
    auditoriaEvento: {
      create: async (args) => {
        auditorias.push(args.data);
        return args.data;
      },
    },
  };

  return {
    tx,
    auditorias,
    lineasActualizadas,
    planificacionesActualizadas,
    updateManyCalls,
    fotos,
  };
}

test('cerrarPlanificacionEnTransaccion congela lineas y audita el cierre con antes y despues', async () => {
  const { tx, auditorias, lineasActualizadas, planificacionesActualizadas, fotos } = crearTx();

  const respuesta = await cerrarPlanificacionEnTransaccion(tx, 'plan-1', {
    origen: 'web',
    motivo: 'Escenario aprobado por direccion',
  }, {
    id: 'usuario-1',
    clienteId: 'cliente-1',
    email: 'admin@agro.test',
  });

  assert.equal(respuesta.auditado, true);
  assert.equal(respuesta.planificacion.estado, 'cerrada');
  assert.equal(respuesta.planificacion.escenarioOriginal, true);
  assert.equal(respuesta.planificacion.lineas[0].estado, 'cerrada');
  assert.equal(respuesta.planificacion.lineas[0].ingresoBrutoEstimado, 6000);
  assert.equal(respuesta.planificacion.lineas[0].ingresoNetoEstimado, 5400);
  assert.equal(respuesta.planificacion.lineas[0].margenBrutoEstimado, 3900);
  assert.equal(fotos.length, 1);
  assert.equal(fotos[0].origen, 'cierre');
  assert.equal(fotos[0].documento.lineas[0].protocolo.etapas[0].insumos[0].dosisPorHa, 50);
  assert.equal(fotos[0].documento.lineas[0].margenBrutoActualizado, undefined);

  assert.equal(lineasActualizadas.length, 1);
  assert.equal(lineasActualizadas[0].where.id, 'linea-1');
  assert.equal(lineasActualizadas[0].data.estado, 'cerrada');
  assert.equal(lineasActualizadas[0].data.ingresoBrutoEstimado, 6000);
  assert.equal(lineasActualizadas[0].data.ingresoNetoEstimado, 5400);
  assert.equal(lineasActualizadas[0].data.margenBrutoEstimado, 3900);
  assert.equal(lineasActualizadas[0].data.margenBrutoActualizado, 3900);
  assert.equal(lineasActualizadas[0].data.padronesSnapshot.campo.nombre, 'Campo Norte');
  assert.equal(lineasActualizadas[0].data.padronesSnapshot.lote.nombre, 'Lote lote-1');
  assert.equal(lineasActualizadas[0].data.padronesSnapshot.actividad.nombre, 'Soja primera');
  assert.equal(lineasActualizadas[0].data.padronesSnapshot.cultivo.nombre, 'Cultivo soja');
  assert.equal(lineasActualizadas[0].data.destinoVentaSnapshot.destinoVenta, 'Puerto Norte');
  assert.equal(lineasActualizadas[0].data.precioVentaSnapshot.valor, 200);
  assert.equal(lineasActualizadas[0].data.precioVentaSnapshot.moneda, 'USD');
  assert.equal(lineasActualizadas[0].data.protocoloSnapshot.protocoloId, 'protocolo-1');
  assert.equal(lineasActualizadas[0].data.protocoloSnapshot.etapas[0].labores[0].nombre, 'Siembra directa');
  assert.equal(lineasActualizadas[0].data.protocoloSnapshot.etapas[0].insumos[0].nombre, 'Semilla soja');

  assert.equal(planificacionesActualizadas.length, 1);
  assert.equal(planificacionesActualizadas[0].data.estado, 'cerrada');
  assert.equal(planificacionesActualizadas[0].data.escenarioOriginal, true);
  assert.equal(planificacionesActualizadas[0].data.cerradaPor, 'usuario-1');
  assert.equal(planificacionesActualizadas[0].data.motivoCierre, 'Escenario aprobado por direccion');

  assert.equal(auditorias.length, 1);
  assert.equal(auditorias[0].accion, 'cerrar');
  assert.equal(auditorias[0].usuarioId, 'usuario-1');
  assert.equal(auditorias[0].origen, 'web');
  assert.equal(auditorias[0].motivo, 'Escenario aprobado por direccion');
  assert.equal(auditorias[0].valoresAntes.estado, 'aprobada');
  assert.equal(auditorias[0].valoresDespues.estado, 'cerrada');
  assert.equal(auditorias[0].valoresDespues.lineas[0].estado, 'cerrada');
});

test('cerrarPlanificacionEnTransaccion audita escenarios alternativos deshabilitados', async () => {
  const alternativo = crearPlanificacion({
    id: 'plan-alt',
    nombre: 'Plan alternativo',
    lineas: [crearLinea({ id: 'linea-alt', planificacionId: 'plan-alt', loteAppId: 'lote-2', actividadAppId: 'actividad-2' })],
  });
  const { tx, auditorias, updateManyCalls } = crearTx({ alternativos: [alternativo] });

  const respuesta = await cerrarPlanificacionEnTransaccion(tx, 'plan-1', {
    origen: 'api',
    motivo: 'Cierre final',
  }, { id: 'usuario-2', clienteId: 'cliente-1' });

  assert.match(respuesta.mensaje, /Se deshabilitaron 1 escenario/);
  assert.equal(updateManyCalls.length, 1);
  assert.equal(updateManyCalls[0].data.estado, 'deshabilitada');
  assert.equal(updateManyCalls[0].data.escenarioBloqueadoPorId, 'plan-1');

  assert.deepEqual(auditorias.map((evento) => evento.accion), [
    'cerrar',
    'deshabilitar_escenarios_alternativos',
  ]);
  assert.equal(auditorias[1].valoresAntes[0].id, 'plan-alt');
  assert.deepEqual(auditorias[1].valoresDespues, {
    escenarioOriginalId: 'plan-1',
    escenariosDeshabilitados: ['plan-alt'],
  });
});

test('cerrarPlanificacionEnTransaccion rechaza planificacion ya cerrada sin auditar cambios', async () => {
  const { tx, auditorias, lineasActualizadas } = crearTx({
    existente: crearPlanificacion({ estado: 'cerrada', escenarioOriginal: true }),
  });

  await assert.rejects(
    () => cerrarPlanificacionEnTransaccion(tx, 'plan-1', { origen: 'web' }, { id: 'usuario-1', clienteId: 'cliente-1' }),
    /ya esta cerrada/,
  );

  assert.equal(auditorias.length, 0);
  assert.equal(lineasActualizadas.length, 0);
});
