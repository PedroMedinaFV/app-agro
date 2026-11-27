import type { FotoPlanificacion, FotoPlanificacionResponse } from '@agro/tipos';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../prisma';
import { bloquearPadronesCliente } from '../planificacion/consolidarCopiaErp';
import { mapearPlanificacion } from '../planificacion/serializacionPlanificacion';
import { registrarAuditoria } from '../planificacion/auditoria';
import { autenticarCredencial } from './credenciales';
import { errorIntegracion, guardarFoto } from './fotos';

export async function consultarFotos(authorization: string | undefined, originalId: string): Promise<FotoPlanificacionResponse> {
  // Primera validacion evita adquirir locks con credenciales invalidas. Se repite dentro de la transaccion.
  const credencial = await autenticarCredencial(authorization);
  return prisma.$transaction((tx) => consultarFotosEnTransaccion(tx, authorization, originalId, credencial.clienteId), { timeout: 60000, maxWait: 15000 });
}

/** El llamador debe mantener la misma transaccion durante autorizacion, captura y auditoria. */
export async function consultarFotosEnTransaccion(tx: Prisma.TransactionClient, authorization: string | undefined, originalId: string, clienteId: string): Promise<FotoPlanificacionResponse> {
    await bloquearPadronesCliente(tx, clienteId);
    const vigente = await autenticarCredencial(authorization, tx);
    if (vigente.clienteId !== clienteId) throw errorIntegracion('La credencial cambio de alcance durante la consulta.', 401);
    const documentos = await tx.planificacionAgricola.findMany({
      where: { clienteId: vigente.clienteId, estado: 'cerrada', OR: [
        { id: originalId, tipoDocumento: 'base', escenarioOriginal: true },
        { planificacionOriginalId: originalId, tipoDocumento: 'anexo' },
      ] },
      include: { fotoExportacion: true, alcance: true, lineas: { orderBy: { createdAt: 'asc' } } },
      orderBy: [{ numeroAnexo: 'asc' }, { id: 'asc' }],
    });
    const original = documentos.find((p) => p.id === originalId && p.tipoDocumento === 'base');
    if (!original) throw errorIntegracion('Planificacion original cerrada no encontrada.', 404);
    if (!vigente.todosLosCampos) {
      const aliases = await tx.aliasPadronApp.findMany({ where: { clienteId: vigente.clienteId, tipo: 'campos', anteriorId: { in: vigente.campoAppIds } } });
      const permitidos = new Set([...vigente.campoAppIds, ...aliases.map((a) => a.actualId)]);
      if (documentos.some((p) => p.lineas.some((l) => !permitidos.has(l.campoAppId)))) throw errorIntegracion('La credencial no autoriza todos los campos de la original y sus anexos.', 403);
    }
    const fotos = new Map<string, FotoPlanificacion>();
    for (const doc of documentos) {
      if (doc.fotoExportacion && doc.fotoExportacion.versionContrato !== 1) throw errorIntegracion('Version de foto incompatible con este contrato.', 409);
      fotos.set(doc.id, doc.fotoExportacion ? doc.fotoExportacion.documento as unknown as FotoPlanificacion : await guardarFoto(tx, mapearPlanificacion(doc), 'snapshot_historico'));
    }
    await registrarAuditoria(tx, { clienteId: vigente.clienteId, entidad: 'PlanificacionAgricola', entidadId: originalId,
      accion: 'consultar_foto_externa', origen: 'integracion_externa', metadata: { credencialId: vigente.id } });
    return { data: { planificacion: fotos.get(originalId)!, anexos: documentos.filter((p) => p.id !== originalId).map((p) => fotos.get(p.id)!) } };
}
