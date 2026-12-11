const test = require('node:test');
const assert = require('node:assert/strict');
const ejemplo = require('../../docs/ejemplos/planificacion-externa-v1.json');
const copiar = (x) => JSON.parse(JSON.stringify(x));

module.exports = function registrarCambiosPlanificacion({ prisma, request, clientes, campos, usuarios }) {
  const ruta = (id) => `/gestion-planificacion/${id}`;
  const docA = 'gestion-doc-a'; const docB = 'gestion-doc-b'; const anexoId = 'gestion-anexo-a';
  let versionA; let versionB; let fotoA; let fotoAnexo;
  async function seedDocumento(id, clienteId, listaCampos, originalId) {
    const foto = copiar(ejemplo.data.planificacion);
    foto.id = id; foto.nombre = `Foto ${id}`; foto.campaniaErpId = `campania-${clienteId}`;
    foto.tipoDocumento = originalId ? 'anexo' : 'base'; foto.planificacionOriginalId = originalId ?? null;
    foto.numeroAnexo = originalId ? 1 : null; foto.cerradaAt = new Date(Date.now() - 60000).toISOString();
    foto.motivoIncorporacion = originalId ? 'Nueva unidad productiva de prueba' : null;
    foto.fechaIncorporacion = originalId ? '2026-11-26' : null;
    foto.lineas = listaCampos.map((campo, i) => {
      const l = copiar(ejemplo.data.planificacion.lineas[0]); l.id = `${id}-linea-${i}`;
      l.empresaErpId = campo.empresaErpId; l.campo = { id: campo.id, nombre: i ? 'Campo secreto' : campo.nombre, campoErpId: campo.campoErpId };
      l.lote = { ...l.lote, id: `${id}-lote-${i}` }; l.actividad.id = `test-actividad-${clienteId === clientes.a ? 'a' : 'b'}`;
      l.protocolo.protocoloId = `${id}-protocolo`; l.protocolo.etapas.forEach((e) => { e.protocoloId = l.protocolo.protocoloId; }); return l;
    });
    foto.totales = Object.fromEntries(Object.entries(foto.totales).map(([k, v]) => [k, v * listaCampos.length]));
    await prisma.protocoloProductivo.create({ data: { id: `${id}-protocolo`, clienteId, nombre: 'Paquete historico', descripcion: 'Fixture cerrado', campaniaErpId: foto.campaniaErpId, actividadAppId: foto.lineas[0].actividad.id, tipoFecha: 'absoluta', costoEstimadoPorHa: 150 } });
    await prisma.loteApp.createMany({ data: foto.lineas.map((l) => ({ id: l.lote.id, clienteId, campoAppId: l.campo.id, nombre: 'Lote de prueba de cambios', superficieTotal: 25, superficieProductiva: 20 })) });
    await prisma.planificacionAgricola.create({ data: { id, clienteId, campaniaErpId: foto.campaniaErpId, nombre: foto.nombre, estado: 'cerrada', tipoDocumento: foto.tipoDocumento, escenarioOriginal: !originalId, planificacionOriginalId: originalId, numeroAnexo: foto.numeroAnexo, motivoIncorporacion: foto.motivoIncorporacion, fechaIncorporacion: foto.fechaIncorporacion ? new Date(foto.fechaIncorporacion) : null, cerradaAt: new Date(foto.cerradaAt),
      lineas: { create: foto.lineas.map((l) => ({ id: l.id, empresaErpId: l.empresaErpId, campoAppId: l.campo.id, campoErpId: l.campo.campoErpId, loteAppId: l.lote.id, actividadAppId: l.actividad.id, protocoloId: l.protocolo.protocoloId, destinoVenta: l.destinoVenta.destinoVenta, precioVentaEstimado: l.precioVenta.valor, hectareasPlanificadas: l.hectareasPlanificadas, rindeEstimado: l.rindeEstimado, gastosComercialesEstimados: l.gastosComerciales.totalEstimado,
        costoProduccionEstimado: l.costoProduccionEstimado, ingresoBrutoEstimado: l.ingresoBrutoEstimado, ingresoNetoEstimado: l.ingresoNetoEstimado, margenBrutoEstimado: l.margenBrutoEstimado, estado: 'cerrada', padronesSnapshot: { campo: l.campo, lote: l.lote, actividad: l.actividad }, protocoloSnapshot: l.protocolo, precioVentaSnapshot: l.precioVenta, destinoVentaSnapshot: l.destinoVenta, gastosComercialesSnapshot: l.gastosComerciales })) } } });
    await prisma.fotoPlanificacion.create({ data: { planificacionId: id, clienteId, origen: 'cierre', documento: foto } });
    await prisma.planificacionAlcanceLote.createMany({ data: foto.lineas.map((l) => ({ planificacionId: id, loteAppId: l.lote.id })) });
    await prisma.planificacionLoteAprobado.createMany({ data: foto.lineas.map((l) => ({ planificacionId: id, loteAppId: l.lote.id, clienteId, campaniaErpId: foto.campaniaErpId })) });
    return foto;
  }
  const base = (documentoId, usuario = 'adminA') => request(`${ruta(documentoId)}/base`, { usuario, body: { referenciaErp: `Carga ${documentoId}`, fechaCargaErp: '2026-11-26T12:00:00Z', moneda: 'USD', confirmoMoneda: true }, timeout: 90000 });
  const guardar = (documentoId, id, datos, usuario = 'operadorA') => request(`${ruta(documentoId)}/borradores/${id}`, { usuario, method: 'PUT', body: datos, timeout: 90000 });
  const simular = (documentoId, datos, usuario = 'operadorA') => request(`${ruta(documentoId)}/simular`, { usuario, body: datos, timeout: 90000 });

  test('cambios HTTP: carga inicial, alcance, simulacion y borradores versionados sin alterar fotos ni maestros', async () => {
    fotoA = await seedDocumento(docA, clientes.a, [campos.a, campos.aNoAsignado]);
    await seedDocumento(docB, clientes.b, [campos.b]);
    fotoAnexo = await seedDocumento(anexoId, clientes.a, [campos.a], docA);
    const avisosAntes = await prisma.notificacionUsuario.count({ where: { clienteId: clientes.a } });
    const acceso = await request('/admin/integraciones-externas/credenciales', { usuario: 'adminA', body: { nombre: 'Foto sin propuestas', todosLosCampos: true, autorizaDatosEconomicos: true } });
    assert.equal(acceso.status, 201, JSON.stringify(acceso.body));
    const externaAntes = await request(`/integraciones/v1/planificaciones/${docA}`, { token: acceso.body.token, timeout: 90000 });
    assert.equal(externaAntes.status, 200); assert.equal(externaAntes.body.data.anexos.length, 1);
    assert.equal((await base(docA, 'operadorA')).status, 403);
    assert.equal((await request(ruta(docA), { usuario: 'adminB' })).status, 404);
    assert.equal((await request(ruta(docA), { usuario: 'sinCampos' })).status, 403);
    assert.equal((await simular(docA, { versionBaseId: 'sin-base', motivo: 'Intento previo a carga', items: [{ lineaId: `${docA}-linea-0`, rindeEstimado: 4 }] })).status, 409);
    const carga = await base(docA); assert.equal(carga.status, 200, JSON.stringify(carga.body)); versionA = carga.body.version.id;
    assert.equal((await base(docA)).body.version.id, versionA, 'la repeticion exacta de la carga es idempotente');
    const cargaB = await base(docB, 'adminB'); assert.equal(cargaB.status, 200); versionB = cargaB.body.version.id;
    assert.equal((await base(anexoId)).status, 200);
    await prisma.insumoApp.createMany({ data: [{ id: 'gestion-insumo-a', clienteId: clientes.a, empresaErpId: campos.a.empresaErpId, nombre: 'Insumo propio de catalogo', unidad: 'l', tipo: 'Fertilizante', moneda: 'ARS', precioUnitarioEstimado: 999 }, { id: 'gestion-insumo-b', clienteId: clientes.b, empresaErpId: campos.b.empresaErpId, nombre: 'Insumo secreto de otro cliente', unidad: 'l' }] });
    await prisma.protocoloProductivo.create({ data: { id: 'gestion-protocolo-restringido', clienteId: clientes.a, campoAppId: campos.aNoAsignado.id, campaniaErpId: fotoA.campaniaErpId, actividadAppId: 'test-actividad-a', nombre: 'Protocolo secreto de otro campo', descripcion: 'Fixture de alcance', tipoFecha: 'absoluta', costoEstimadoPorHa: 999 } });
    const catalogos = await request(`${ruta(docA)}/catalogos`, { usuario: 'operadorA', timeout: 90000 });
    assert.equal(catalogos.status, 200, JSON.stringify(catalogos.body));
    assert.ok(catalogos.body.protocolos.some((p) => p.id === `${docA}-protocolo`));
    assert.ok(!JSON.stringify(catalogos.body).includes('secreto'));
    assert.equal(catalogos.body.insumos.find((i) => i.id === 'gestion-insumo-a').precioUnitarioEstimado, undefined);
    const contexto = await request(ruta(docA), { usuario: 'operadorA', timeout: 90000 });
    assert.equal(contexto.status, 200); assert.equal(contexto.body.alcance, 'campos_asignados'); assert.equal(contexto.body.documento.lineas.length, 1);
    assert.equal(contexto.body.documento.totales.margenBrutoEstimado, 3900); assert.ok(!JSON.stringify(contexto.body).includes('Campo secreto'));
    const datos = { versionBaseId: versionA, motivo: 'Ajustar dosis e indice de siembra', versionEdicion: 0, items: [{ lineaId: `${docA}-linea-0`, insumos: [{ accion: 'editar', etapaId: 'etapa-demo', id: 'insumo-protocolo-demo', dosisPorHa: 60, indiceAplicacion: 2 }] }] };
    const propuesta = { versionBaseId: datos.versionBaseId, motivo: datos.motivo, items: datos.items };
    assert.equal((await simular(docA, { ...propuesta, items: [{ lineaId: `${docA}-linea-1`, rindeEstimado: 5 }] })).status, 403);
    assert.equal((await simular(docA, { ...propuesta, versionBaseId: versionB })).status, 409);
    assert.equal((await simular(docA, { ...propuesta, tabla: 'InsumoApp' })).status, 400);
    const resultado = await simular(docA, propuesta); assert.equal(resultado.status, 200, JSON.stringify(resultado.body)); assert.equal(resultado.body.simulacion.propuesta.costoProduccionEstimado, 2480);
    const agregado = { versionBaseId: versionA, motivo: 'Agregar con precio propio declarado en USD', items: [{ lineaId: `${docA}-linea-0`, insumos: [{ accion: 'agregar', etapaId: 'etapa-demo', id: 'partida-agregada', insumoAppId: 'gestion-insumo-a', dosisPorHa: 5, indiceAplicacion: 2, precioUnitarioEstimado: 3 }] }] };
    const precioPropio = await simular(docA, agregado); assert.equal(precioPropio.status, 200, JSON.stringify(precioPropio.body));
    assert.equal(precioPropio.body.simulacion.propuesta.costoProduccionEstimado, 1800, 'no importa ni convierte el precio ARS 999 del maestro');
    assert.equal(precioPropio.body.simulacion.lineas[0].propuesta.protocolo.etapas[0].insumos.find((i) => i.insumoAppId === 'gestion-insumo-a').tipo, 'Fertilizante');
    assert.equal((await simular(docA, { ...agregado, items: [{ ...agregado.items[0], insumos: [{ ...agregado.items[0].insumos[0], insumoAppId: 'gestion-insumo-b' }] }] })).status, 403);
    const b = await guardar(docA, 'borrador-dosis', datos); assert.equal(b.status, 200, JSON.stringify(b.body)); assert.equal(b.body.borrador.versionEdicion, 1);
    const repetida = await guardar(docA, 'borrador-dosis', datos); assert.equal(repetida.status, 200); assert.deepEqual(repetida.body, b.body);
    assert.equal(await prisma.auditoriaEvento.count({ where: { entidadId: 'borrador-dosis', accion: 'crear_borrador' } }), 1);
    assert.equal((await guardar(docA, 'borrador-dosis', { ...datos, versionEdicion: 1 }, 'adminA')).status, 404, 'un administrador no suplanta al autor de un borrador');
    const concurrencia = await Promise.all([1, 2].map((n) => guardar(docA, 'borrador-dosis', { ...datos, versionEdicion: 1, motivo: `Edicion concurrente ${n}` })));
    assert.deepEqual(concurrencia.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await guardar(docA, 'borrador-dosis', datos)).status, 409);
    assert.equal(await prisma.auditoriaEvento.count({ where: { entidadId: 'borrador-dosis' } }), 2);
    assert.deepEqual((await prisma.fotoPlanificacion.findUnique({ where: { planificacionId: docA } })).documento, fotoA);
    assert.deepEqual((await prisma.fotoPlanificacion.findUnique({ where: { planificacionId: anexoId } })).documento, fotoAnexo);
    assert.equal((await prisma.planificacionAgricolaLinea.findUnique({ where: { id: `${docA}-linea-0` } })).costoProduccionEstimado, 1500);
    assert.equal((await prisma.protocoloProductivo.findUnique({ where: { id: `${docA}-protocolo` } })).costoEstimadoPorHa, 150);
    assert.equal(await prisma.notificacionUsuario.count({ where: { clienteId: clientes.a } }), avisosAntes, 'un borrador no comunica ni aplica cambios');
    const externaDespues = await request(`/integraciones/v1/planificaciones/${docA}`, { token: acceso.body.token, timeout: 90000 });
    assert.deepEqual(externaDespues.body, externaAntes.body); assert.equal(externaDespues.headers.get('etag'), externaAntes.headers.get('etag'));
    await assert.rejects(() => prisma.versionGestionPlanificacion.update({ where: { id: versionA }, data: { foto: {} } }));
    const permisos = await prisma.usuarioCampoErp.findMany({ where: { clienteId: clientes.a, usuarioId: usuarios.operadorA.id } });
    await prisma.usuarioCampoErp.deleteMany({ where: { clienteId: clientes.a, usuarioId: usuarios.operadorA.id } });
    assert.equal((await request(ruta(docA), { usuario: 'operadorA' })).status, 403, 'revocar campos invalida lecturas de borradores existentes');
    await prisma.usuarioCampoErp.createMany({ data: permisos });
  });

  test('cambios HTTP: colision de ID entre clientes y version obsoleta no pisan cambios ni exponen datos', async () => {
    const datos = (v, id) => ({ versionBaseId: v, versionEdicion: 0, motivo: 'Borrador de precio', items: [{ lineaId: `${id}-linea-0`, precioVentaEstimado: 220 }] });
    const resultados = await Promise.all([guardar(docA, 'id-compartido', datos(versionA, docA), 'adminA'), guardar(docB, 'id-compartido', datos(versionB, docB), 'adminB')]);
    assert.equal(resultados.filter((r) => r.status === 200).length, 1);
    assert.ok(resultados.some((r) => [404, 409].includes(r.status)), JSON.stringify(resultados.map((r) => ({ status: r.status, body: r.body }))));
    const fila = await prisma.borradorCambioPlanificacion.findUnique({ where: { id: 'id-compartido' } });
    const ganadoraA = resultados[0].status === 200;
    assert.equal(fila.clienteId, ganadoraA ? clientes.a : clientes.b); assert.equal(fila.versionBaseId, ganadoraA ? versionA : versionB);
    assert.equal(fila.autorId, ganadoraA ? usuarios.adminA.id : usuarios.adminB.id);
    const v1 = await prisma.versionGestionPlanificacion.findUnique({ where: { id: versionA } });
    await prisma.versionGestionPlanificacion.create({ data: { documentoId: docA, clienteId: clientes.a, numero: 2, foto: v1.foto, moneda: v1.moneda, referenciaErp: 'Revision futura de prueba', fechaCargaErp: new Date(), registradaPor: usuarios.adminA.id } });
    assert.equal((await simular(docA, { versionBaseId: versionA, motivo: 'Base anterior', items: [{ lineaId: `${docA}-linea-0`, rindeEstimado: 5 }] })).status, 409);
    assert.equal((await guardar(docA, 'obsoleto', datos(versionA, docA))).status, 409);
    assert.equal(await prisma.borradorCambioPlanificacion.count({ where: { id: 'obsoleto' } }), 0);
  });
};
