const test = require('node:test');
const assert = require('node:assert/strict');
const { ejecutarTransaccionPlanificacion: ejecutar, medirEtapaPlanificacion: medir, ErrorTemporalPlanificacion } = require('../apps/api/dist/services/planificacion/transaccionPlanificacion');
const { manejadorErrores } = require('../apps/api/dist/middleware/manejadorErrores');
const contexto = { operacion: 'guardar', planificacionId: 'plan-test', clienteId: 'cliente-test' };

test('transaccion mide conexion y etapas, manteniendo timeout y esperando confirmacion', async () => {
  let reloj = 0; const eventos = []; let confirmada = false;
  const cliente = { $transaction: async (fn, opciones) => {
    assert.deepEqual(opciones, { maxWait: 10000, timeout: 60000 });
    reloj += 1000; const resultado = await fn({}); reloj += 500; confirmada = true; return resultado;
  } };
  const resultado = await ejecutar(cliente, contexto, () => medir('guardar_lineas', async () => { reloj += 5000; return 'guardada'; }), { ahora: () => reloj, registrar: (e) => eventos.push(e) });
  assert.equal(resultado, 'guardada'); assert.equal(confirmada, true);
  assert.equal(eventos[0].esperaConexionMs, 1000); assert.equal(eventos[0].duracionMs, 6500);
  assert.equal(eventos[0].etapa, 'confirmar_transaccion');
  assert.deepEqual(eventos[0].etapas, [{ nombre: 'guardar_lineas', duracionMs: 5000, completada: true }]);
});

test('timeout confirmado espera rollback, conserva fase y responde 503 sin exponer error Prisma', async () => {
  const eventos = []; let revertida = false;
  const errorPrisma = { code: 'P2028', meta: { error: 'Transaction expired: datos privados' } };
  const cliente = { $transaction: async (fn) => { try { return await fn({}); } catch (e) { revertida = true; throw e; } } };
  let error;
  try { await ejecutar(cliente, contexto, () => medir('referencias_lineas', async () => { throw errorPrisma; }), { registrar: (e) => eventos.push(e) }); } catch (e) { error = e; }
  assert.ok(error instanceof ErrorTemporalPlanificacion); assert.equal(revertida, true);
  assert.equal(eventos[0].etapa, 'referencias_lineas'); assert.equal(eventos[0].etapas[0].completada, false);
  assert.equal(eventos[0].referencia, error.referencia);
  assert.ok(!JSON.stringify(eventos).includes('datos privados'));
  let estado; let cuerpo; const headers = {};
  const res = { set: (k, v) => { headers[k] = v; }, status: (v) => { estado = v; return res; }, json: (v) => { cuerpo = v; } };
  manejadorErrores(error, {}, res, () => assert.fail('No debe delegar error temporal'));
  assert.equal(estado, 503); assert.equal(headers['Cache-Control'], 'no-store');
  assert.equal(cuerpo.codigo, 'PLANIFICACION_TEMPORALMENTE_NO_DISPONIBLE');
  assert.ok(!JSON.stringify(cuerpo).includes('P2028'));
});

test('errores de negocio o P2028 ambiguos se conservan y no provocan reintentos automaticos', async () => {
  for (const error of [Object.assign(new Error('Conflicto'), { statusCode: 409 }), { code: 'P2028', meta: { error: 'Transaction not found' } }]) {
    let llamadas = 0;
    const cliente = { $transaction: async () => { llamadas++; throw error; } };
    await assert.rejects(() => ejecutar(cliente, contexto, async () => null, { registrar: () => {} }), (e) => e === error);
    assert.equal(llamadas, 1);
  }
});

test('trazas concurrentes se aislan y un fallo del logger no cambia una operacion confirmada', async () => {
  const cliente = { $transaction: (fn) => fn({}) }; const eventos = [];
  await Promise.all(['a', 'b'].map((id) => ejecutar(cliente, { ...contexto, planificacionId: id }, () => medir(`fase-${id}`, async () => { await Promise.resolve(); throw Object.assign(new Error('Rechazo'), { statusCode: 409 }); }), { registrar: (e) => eventos.push(e) }).catch(() => {})));
  assert.equal(eventos.length, 2);
  for (const e of eventos) assert.deepEqual(e.etapas.map((p) => p.nombre), [`fase-${e.planificacionId}`]);
  let reloj = 0;
  assert.equal(await ejecutar(cliente, contexto, async () => { reloj = 6000; return 'ok'; }, { ahora: () => reloj, registrar: () => { throw new Error('Logger no disponible'); } }), 'ok');
});
