const test = require('node:test');
const assert = require('node:assert/strict');

module.exports = function registrarTimeoutPlanificacion({ prisma }) {
  test('planificacion timeout real: revierte escrituras y produce error temporal con diagnostico', async () => {
    const { ejecutarTransaccionPlanificacion, medirEtapaPlanificacion, ErrorTemporalPlanificacion } = require('../../apps/api/dist/services/planificacion/transaccionPlanificacion');
    const marcador = 'test-rollback-timeout-planificacion'; const eventos = []; let escrita = false;
    // Adaptador exclusivo de la prueba: la API conserva sus 60s de presupuesto.
    const cliente = { $transaction: (tarea) => prisma.$transaction(tarea, { timeout: 5000, maxWait: 10000 }) };
    await assert.rejects(() => ejecutarTransaccionPlanificacion(cliente, { operacion: 'guardar', planificacionId: marcador }, async (tx) => {
      await medirEtapaPlanificacion('escritura_prueba', () => tx.cliente.create({ data: { id: marcador, nombre: 'Marca transaccional ficticia' } }));
      escrita = true;
      await medirEtapaPlanificacion('demora_controlada', () => tx.$queryRaw`SELECT 1 FROM pg_sleep(6)`);
    }, { registrar: (evento) => eventos.push(evento) }), (e) => e instanceof ErrorTemporalPlanificacion && e.statusCode === 503);
    assert.equal(escrita, true, 'la prueba debe escribir dentro de la transaccion antes de forzar su vencimiento');
    assert.equal(await prisma.cliente.findUnique({ where: { id: marcador } }), null, 'el timeout debe revertir la escritura');
    assert.equal(eventos[0].codigoError, 'P2028');
    assert.ok(eventos[0].etapas.some((e) => e.nombre === 'demora_controlada'));
  });
};
