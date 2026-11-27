const test = require('node:test');
const assert = require('node:assert/strict');
const { construirFoto, etagFoto } = require('../apps/api/dist/services/integracionesExternas/fotos');
const { generarSecreto, hashSecreto, secretoCoincide } = require('../apps/api/dist/services/integracionesExternas/credenciales');
const { autenticarCredencial } = require('../apps/api/dist/services/integracionesExternas/credenciales');
const { consultarFotosEnTransaccion } = require('../apps/api/dist/services/integracionesExternas/consulta');

function aprobada() {
  return { id: 'original', clienteId: 'cliente', campaniaErpId: '26', nombre: 'Original', estado: 'cerrada',
    cerradaAt: '2026-11-27T12:00:00.000Z', lineas: [{
      id: 'linea', empresaErpId: 'empresa', campoAppId: 'campo-canonico-actual', loteAppId: 'lote-canonico-actual',
      padronesSnapshot: { campo: { id: 'campo-historico', nombre: 'Campo aprobado' }, lote: { id: 'lote-historico' }, actividad: { id: 'actividad' } },
      hectareasPlanificadas: 10, rindeEstimado: 3, protocoloSnapshot: { protocoloId: 'proto', etapas: [{ insumos: [{ dosisPorHa: 50, indiceAplicacion: 2 }] }], costoEstimadoPorHa: 100, costoTotalEstimado: 1000 },
      destinoVentaSnapshot: { origen: 'manual', destinoVenta: 'Puerto' }, precioVentaSnapshot: { origen: 'manual', valor: 200 },
      gastosComercialesSnapshot: { origen: 'manual', items: [], totalEstimado: 100 },
      ingresoBrutoEstimado: 6000, ingresoNetoEstimado: 5900, costoProduccionEstimado: 1000,
      margenBrutoEstimado: 4900, margenBrutoActualizado: 9999,
    }] };
}

test('foto externa usa identidades y detalle aprobados, omite margen actualizado y no comparte objetos', () => {
  const plan = aprobada();
  const foto = construirFoto(plan);
  assert.equal(foto.lineas[0].campo.id, 'campo-historico');
  assert.equal(foto.lineas[0].lote.id, 'lote-historico');
  assert.equal(foto.lineas[0].campo.campoErpId, null);
  assert.equal(foto.lineas[0].cultivo, null);
  assert.equal(foto.lineas[0].margenBrutoActualizado, undefined);
  assert.equal(foto.totales.margenBrutoEstimado, 4900);
  assert.equal(foto.totales.hectareasCultivo, 10);
  assert.equal(foto.lineas[0].protocolo.etapas[0].insumos[0].indiceAplicacion, 2);
  plan.lineas[0].protocoloSnapshot.etapas[0].insumos[0].dosisPorHa = 999;
  assert.equal(foto.lineas[0].protocolo.etapas[0].insumos[0].dosisPorHa, 50);
});

test('historico sin snapshots suficientes no se reemplaza con maestros actuales', () => {
  for (const atributo of ['padronesSnapshot', 'protocoloSnapshot', 'precioVentaSnapshot', 'gastosComercialesSnapshot', 'destinoVentaSnapshot']) {
    const plan = aprobada(); delete plan.lineas[0][atributo];
    assert.throws(() => construirFoto(plan), (e) => e.statusCode === 409);
  }
  assert.throws(() => construirFoto({ ...aprobada(), estado: 'borrador' }), (e) => e.statusCode === 409);
});

test('ETag ignora orden de propiedades JSONB y cambia al incorporar un anexo', () => {
  assert.equal(etagFoto({ a: 1, b: { c: 2, d: 3 } }), etagFoto({ b: { d: 3, c: 2 }, a: 1 }));
  assert.notEqual(etagFoto({ data: { planificacion: aprobada(), anexos: [] } }), etagFoto({ data: { planificacion: aprobada(), anexos: [{ id: 'anexo' }] } }));
});

test('credencial externa tiene secreto aleatorio, digest verificable y rotacion incompatible', () => {
  const primera = generarSecreto(); const segunda = generarSecreto(primera.id);
  assert.match(primera.token, /^agro_ext\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43}$/);
  assert.equal(primera.secretoHash, hashSecreto(primera.token));
  assert.equal(secretoCoincide(primera.token, primera.secretoHash), true);
  assert.equal(secretoCoincide(primera.token, segunda.secretoHash), false);
  assert.equal(secretoCoincide(primera.token, 'incorrecto'), false);
  assert.notEqual(primera.token, segunda.token);
});

function contexto() {
  const secreto = generarSecreto();
  const credencial = { id: secreto.id, clienteId: 'cliente', secretoHash: secreto.secretoHash,
    cliente: { activo: true }, todosLosCampos: true, campoAppIds: [], revocadaAt: null, expiraAt: null };
  const foto = construirFoto(aprobada());
  const documentos = [{ id: 'original', tipoDocumento: 'base', lineas: [{ campoAppId: 'campo-actual' }], fotoExportacion: { versionContrato: 1, documento: foto } }];
  const auditorias = []; const capturas = [];
  const tx = { $queryRaw: async () => [], credencialExterna: { findUnique: async () => credencial },
    planificacionAgricola: { findMany: async ({ where }) => { assert.equal(where.clienteId, 'cliente'); assert.equal(where.estado, 'cerrada'); return documentos; } },
    aliasPadronApp: { findMany: async () => [] },
    fotoPlanificacion: { create: async ({ data }) => { capturas.push(data); return data; } },
    auditoriaEvento: { create: async ({ data }) => { auditorias.push(data); return data; } } };
  return { secreto, credencial, documentos, auditorias, capturas, tx, consultar: () => consultarFotosEnTransaccion(tx, `Bearer ${secreto.token}`, 'original', 'cliente') };
}

test('autenticacion externa rechaza JWT, secreto incorrecto, credenciales revocadas/vencidas y clientes inactivos', async () => {
  const c = contexto();
  for (const auth of [undefined, 'Bearer jwt-humano', `Bearer ${generarSecreto(c.secreto.id).token}`]) {
    await assert.rejects(() => autenticarCredencial(auth, c.tx), (e) => e.statusCode === 401);
  }
  for (const datos of [{ revocadaAt: new Date() }, { expiraAt: new Date('2020-01-01') }, { cliente: { activo: false } }]) {
    const d = contexto(); Object.assign(d.credencial, datos);
    await assert.rejects(() => d.consultar(), (e) => e.statusCode === 401);
    assert.equal(d.auditorias.length, 0);
  }
});

test('consulta entrega familia completa; niega alcance parcial aun cuando el campo prohibido solo esta en el anexo', async () => {
  const c = contexto(); c.credencial.todosLosCampos = false; c.credencial.campoAppIds = ['campo-actual'];
  c.documentos.push({ id: 'anexo', tipoDocumento: 'anexo', lineas: [{ campoAppId: 'campo-fuera' }], fotoExportacion: { versionContrato: 1, documento: { ...construirFoto(aprobada()), id: 'anexo' } } });
  await assert.rejects(() => c.consultar(), (e) => e.statusCode === 403);
  assert.equal(c.auditorias.length, 0);
  c.credencial.campoAppIds.push('campo-fuera');
  const resultado = await c.consultar(); assert.equal(resultado.data.anexos.length, 1);
  assert.deepEqual(resultado.data.planificacion, construirFoto(aprobada()));
  assert.equal(c.auditorias[0].metadata.credencialId, c.credencial.id);
  assert.ok(!JSON.stringify(c.auditorias).includes(c.secreto.token));
});

test('consulta resuelve aliases de campo para autorizar, conservando identidad historica en respuesta', async () => {
  const c = contexto(); c.credencial.todosLosCampos = false; c.credencial.campoAppIds = ['campo-absorbido'];
  c.tx.aliasPadronApp.findMany = async ({ where }) => {
    assert.equal(where.clienteId, 'cliente'); assert.equal(where.tipo, 'campos');
    return [{ actualId: 'campo-actual' }];
  };
  const respuesta = await c.consultar();
  assert.equal(respuesta.data.planificacion.lineas[0].campo.id, 'campo-historico');
});

test('consulta materializa historico solo con snapshots; nunca completa fotos faltantes con maestros', async () => {
  const c = contexto(); const plan = aprobada();
  const fecha = new Date(plan.cerradaAt);
  c.documentos[0] = { ...plan, tipoDocumento: 'base', cerradaAt: fecha, createdAt: fecha, updatedAt: fecha,
    lineas: plan.lineas.map((l) => ({ ...l, createdAt: fecha, updatedAt: fecha })) };
  const resultado = await c.consultar();
  assert.equal(resultado.data.planificacion.lineas[0].campo.id, 'campo-historico');
  assert.equal(c.capturas[0].origen, 'snapshot_historico');
  c.documentos[0].lineas[0].padronesSnapshot = null;
  await assert.rejects(() => c.consultar(), (e) => e.statusCode === 409);
  assert.equal(c.capturas.length, 1);
  c.documentos.splice(0);
  await assert.rejects(() => c.consultar(), (e) => e.statusCode === 404);
});
