const test = require('node:test');
const assert = require('node:assert/strict');
const ejemplo = require('../docs/ejemplos/planificacion-externa-v1.json');
const { simularCambios, validarPreparacion, validarMonedaBase } = require('../apps/api/dist/services/cambiosPlanificacion/simulacion');
const copiar = (x) => JSON.parse(JSON.stringify(x));
function fixture() {
  const foto = copiar(ejemplo.data.planificacion); const l = foto.lineas[0];
  const refs = { protocolos: new Map(), actividades: new Map(), insumos: new Map([['insumo-nuevo', { id: 'insumo-nuevo', nombre: 'Insumo nuevo', unidad: 'l' }]]), labores: new Map([['labor-nueva', { id: 'labor-nueva', nombre: 'Labor nueva', unidadSugerida: 'ha' }]]), limites: new Map([[l.id, { superficieTotal: 25, loteActualId: 'lote-canonico', actividadActualId: l.actividad.id }]]) };
  const simular = (item, original = foto) => simularCambios(original, foto, { versionBaseId: 'version-1', motivo: 'Motivo de prueba', items: [{ lineaId: l.id, ...item }] }, 'USD', refs);
  return { foto, l, refs, simular };
}

test('cambios: superficie/rinde recalculan ingresos, gastos por tn, costo y margen sobre lineas modificadas', () => {
  const f = fixture(); const r = f.simular({ hectareasPlanificadas: 20, rindeEstimado: 4 });
  assert.equal(r.propuesta.ingresoBrutoEstimado, 16000); assert.equal(r.propuesta.gastosComercialesEstimados, 1600);
  assert.equal(r.propuesta.costoProduccionEstimado, 3000); assert.equal(r.propuesta.margenBrutoEstimado, 11400);
  assert.equal(r.diferencia.margenBrutoEstimado, 7500); assert.equal(r.propuesta.margenPorHa, 570);
  assert.equal(r.alcance, 'lineas_modificadas');
});
test('cambios: dosis e indice multiplican cantidades/costos y conservan la foto y maestros', () => {
  const f = fixture(); const antes = copiar(f.foto);
  const r = f.simular({ insumos: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'insumo-protocolo-demo', dosisPorHa: 60, indiceAplicacion: 2 }] });
  assert.equal(r.propuesta.costoProduccionEstimado, 2480); assert.equal(r.propuesta.margenBrutoEstimado, 2920);
  assert.equal(r.lineas[0].propuesta.protocolo.etapas[0].insumos[0].costoPorHa, 168);
  assert.deepEqual(f.foto, antes);
});
test('cambios: precio/cantidad/indice de labor y precio de venta se recalculan en la moneda declarada', () => {
  const f = fixture(); const r = f.simular({ precioVentaEstimado: 210, labores: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'labor-demo', cantidadPorHa: 2, indiceAplicacion: 0.5, costoUnitario: 100 }] });
  assert.equal(r.propuesta.costoProduccionEstimado, 1700); assert.equal(r.propuesta.ingresoBrutoEstimado, 6300);
  assert.equal(r.lineas[0].propuesta.precioVenta.origen, 'manual'); assert.equal(r.lineas[0].propuesta.precioVenta.moneda, 'USD');
});
test('cambios: quitar/agregar/sustituir partidas usa datos tecnicos propios y valores explicitos', () => {
  const f = fixture(); f.l.protocolo.etapas[0].insumos[0].tipo = 'Semilla'; f.refs.insumos.get('insumo-nuevo').tipo = 'Fertilizante';
  const r = f.simular({ insumos: [{ accion: 'quitar', etapaId: 'etapa-demo', id: 'insumo-protocolo-demo' }, { accion: 'agregar', etapaId: 'etapa-demo', id: 'nuevo-1', insumoAppId: 'insumo-nuevo', dosisPorHa: 5, indiceAplicacion: 2, precioUnitarioEstimado: 3 }] });
  assert.equal(r.propuesta.costoProduccionEstimado, 1100); assert.equal(r.lineas[0].propuesta.protocolo.etapas[0].insumos[0].unidad, 'l');
  const sustituido = f.simular({ insumos: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'insumo-protocolo-demo', insumoAppId: 'insumo-nuevo', dosisPorHa: 5, precioUnitarioEstimado: 3 }] });
  assert.equal(sustituido.lineas[0].propuesta.protocolo.etapas[0].insumos[0].tipo, 'Fertilizante'); assert.equal(f.l.protocolo.etapas[0].insumos[0].tipo, 'Semilla');
  assert.throws(() => f.simular({ insumos: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'insumo-protocolo-demo', insumoAppId: 'insumo-nuevo' }] }), /sustituir/);
  assert.equal(f.simular({ labores: [{ accion: 'quitar', etapaId: 'etapa-demo', id: 'labor-demo' }] }).propuesta.costoProduccionEstimado, 700);
  assert.equal(f.simular({ labores: [{ accion: 'agregar', etapaId: 'etapa-demo', id: 'nueva-labor', servicioAppId: 'labor-nueva', cantidadPorHa: 0.5, indiceAplicacion: 1, costoUnitario: 200 }] }).propuesta.costoProduccionEstimado, 2500);
});
test('cambios: reemplazar protocolo cambia actividad y separa la referencia del cultivo ERP anterior', () => {
  const f = fixture(); f.l.cultivo = { erpId: 'cultivo-anterior' };
  f.refs.protocolos.set('proto-nuevo', { id: 'proto-nuevo', nombre: 'Otra actividad', actividadAppId: 'act-nueva', activo: true, costoEstimadoPorHa: 300, etapas: [] });
  f.refs.actividades.set('act-nueva', { id: 'act-nueva', nombre: 'Maiz', actividadErpId: null });
  const r = f.simular({ protocoloId: 'proto-nuevo', monedaProtocolo: 'USD' });
  assert.equal(r.lineas[0].propuesta.actividad.id, 'act-nueva'); assert.equal(r.lineas[0].propuesta.cultivo, null);
  assert.equal(r.propuesta.costoProduccionEstimado, 3000); assert.equal(f.l.cultivo.erpId, 'cultivo-anterior');
  assert.throws(() => f.simular({ protocoloId: 'proto-nuevo', monedaProtocolo: 'ARS' }), /moneda/);
});
test('cambios: conserva diferencias de costos propios y gastos manuales sin recalcular silenciosamente la base', () => {
  const f = fixture(); f.l.costoProduccionEstimado = 2000; f.l.gastosComerciales.totalEstimado = 700;
  const r = f.simular({ hectareasPlanificadas: 20, insumos: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'insumo-protocolo-demo', dosisPorHa: 60 }] });
  assert.equal(r.propuesta.costoProduccionEstimado, 4280); assert.equal(r.propuesta.gastosComercialesEstimados, 1400);
  const manual = f.simular({ gastosComercialesEstimados: 0 }); assert.equal(manual.propuesta.gastosComercialesEstimados, 0);
});
test('cambios: valida estructura, numeros, etapas, pertenencia, superficie y monedas sin representar desconocido como cero', () => {
  const f = fixture();
  for (const cambio of [{ hectareasPlanificadas: 26 }, { hectareasPlanificadas: 0 }, { rindeEstimado: NaN }, { precioVentaEstimado: -1 }, { tabla: 'InsumoApp' }, { insumos: [{ accion: 'quitar', etapaId: 'ajena', id: 'x' }] }, { insumos: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'ajeno', dosisPorHa: 2 }] }]) assert.throws(() => f.simular(cambio));
  const datos = { versionBaseId: 'v', motivo: 'm', items: [{ lineaId: f.l.id, rindeEstimado: 2 }, { lineaId: f.l.id, rindeEstimado: 4 }] };
  assert.throws(() => validarPreparacion(datos), /unico item/);
  f.l.precioVenta.moneda = 'ARS'; assert.throws(() => validarMonedaBase(f.foto, 'USD'), /otra moneda/);
});
test('cambios: rechaza actividades duplicadas usando identidades actuales de lotes consolidados', () => {
  const f = fixture(); const segunda = copiar(f.l); segunda.id = 'segunda'; segunda.lote.id = 'otro-alias';
  f.foto.lineas.push(segunda); f.refs.limites.set(segunda.id, { superficieTotal: 25, loteActualId: 'lote-canonico', actividadActualId: f.l.actividad.id });
  assert.throws(() => f.simular({ rindeEstimado: 5 }), /repite una actividad/);
});
