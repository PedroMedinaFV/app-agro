import { createHash } from 'node:crypto';
import type { FotoPlanificacion, PlanificacionAgricola } from '@agro/tipos';
import type { Prisma } from '@prisma/client';

export function errorIntegracion(mensaje: string, statusCode: number) {
  return Object.assign(new Error(mensaje), { statusCode });
}

/** Solo consume copias aprobadas. Las FK actuales pueden cambiar por consolidacion. */
export function construirFoto(plan: PlanificacionAgricola): FotoPlanificacion {
  const incompleta = () => errorIntegracion(`La planificacion ${plan.id} no tiene una foto de cierre completa. Requiere revision historica.`, 409);
  if (plan.estado !== 'cerrada' || !plan.cerradaAt || !plan.lineas.length) throw incompleta();
  const lineas = plan.lineas.map((l) => {
    const p = l.padronesSnapshot;
    if (!l.id || !p?.campo?.id || !p.lote?.id || !p.actividad?.id || !l.protocoloSnapshot ||
        !Array.isArray(l.protocoloSnapshot.etapas) || !l.protocoloSnapshot.protocoloId ||
        !l.destinoVentaSnapshot || !l.precioVentaSnapshot || !l.gastosComercialesSnapshot ||
        !Array.isArray(l.gastosComercialesSnapshot.items) ||
        ![l.hectareasPlanificadas, l.rindeEstimado, l.precioVentaSnapshot.valor,
          l.ingresoBrutoEstimado, l.ingresoNetoEstimado, l.costoProduccionEstimado, l.margenBrutoEstimado].every(Number.isFinite)) throw incompleta();
    return {
      id: l.id, empresaErpId: l.empresaErpId,
      campo: { ...p.campo, campoErpId: p.campo.campoErpId ?? null },
      lote: { ...p.lote, loteErpId: p.lote.loteErpId ?? null },
      actividad: { ...p.actividad, actividadErpId: p.actividad.actividadErpId ?? null }, cultivo: p.cultivo ?? null,
      hectareasPlanificadas: l.hectareasPlanificadas, rindeEstimado: l.rindeEstimado,
      protocolo: l.protocoloSnapshot, destinoVenta: l.destinoVentaSnapshot,
      precioVenta: l.precioVentaSnapshot, gastosComerciales: l.gastosComercialesSnapshot,
      ingresoBrutoEstimado: l.ingresoBrutoEstimado, ingresoNetoEstimado: l.ingresoNetoEstimado,
      costoProduccionEstimado: l.costoProduccionEstimado, margenBrutoEstimado: l.margenBrutoEstimado,
    };
  });
  const sumar = (campo: keyof FotoPlanificacion['totales']) => lineas.reduce((s, l) => s + (campo === 'hectareasCultivo' ? l.hectareasPlanificadas : l[campo]), 0);
  return JSON.parse(JSON.stringify({
    id: plan.id, tipoDocumento: plan.tipoDocumento || 'base', planificacionOriginalId: plan.planificacionOriginalId ?? null,
    numeroAnexo: plan.numeroAnexo ?? null, campaniaErpId: plan.campaniaErpId, nombre: plan.nombre,
    descripcion: plan.descripcion ?? null, motivoIncorporacion: plan.motivoIncorporacion ?? null,
    fechaIncorporacion: plan.fechaIncorporacion ?? null, estado: 'cerrada', cerradaAt: plan.cerradaAt,
    cerradaPor: plan.cerradaPor ?? null, lineas,
    totales: { hectareasCultivo: sumar('hectareasCultivo'), ingresoBrutoEstimado: sumar('ingresoBrutoEstimado'),
      ingresoNetoEstimado: sumar('ingresoNetoEstimado'), costoProduccionEstimado: sumar('costoProduccionEstimado'), margenBrutoEstimado: sumar('margenBrutoEstimado') },
  }));
}

export async function guardarFoto(tx: Prisma.TransactionClient, plan: PlanificacionAgricola, origen: 'cierre' | 'snapshot_historico') {
  const documento = construirFoto(plan);
  await tx.fotoPlanificacion.create({ data: { planificacionId: plan.id, clienteId: plan.clienteId,
    origen, documento: documento as unknown as Prisma.InputJsonValue } });
  return documento;
}

function canonico(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(canonico);
  if (valor && typeof valor === 'object') return Object.fromEntries(Object.entries(valor).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonico(v)]));
  return valor;
}

/** JSONB no garantiza el orden de las propiedades. El ETag si debe ser estable. */
export function etagFoto(valor: unknown) {
  return `"${createHash('sha256').update(JSON.stringify(canonico(valor))).digest('hex')}"`;
}
