import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { CredencialExterna, Prisma } from '@prisma/client';
import { prisma } from '../../prisma';
import { registrarAuditoria, type UsuarioAuditoria } from '../planificacion/auditoria';
import { errorIntegracion } from './fotos';

export function generarSecreto(id: string = randomUUID()) {
  const token = `agro_ext.${id}.${randomBytes(32).toString('base64url')}`;
  return { id, token, secretoHash: hashSecreto(token) };
}
export function hashSecreto(token: string) { return createHash('sha256').update(token).digest('hex'); }
export function secretoCoincide(token: string, hash: string) {
  const actual = Buffer.from(hashSecreto(token), 'hex');
  const esperado = Buffer.from(hash, 'hex');
  return actual.length === esperado.length && timingSafeEqual(actual, esperado);
}
export function metadatosCredencial(c: CredencialExterna) {
  return { id: c.id, nombre: c.nombre, todosLosCampos: c.todosLosCampos, campoAppIds: c.campoAppIds,
    expiraAt: c.expiraAt?.toISOString() ?? null, revocadaAt: c.revocadaAt?.toISOString() ?? null,
    createdAt: c.createdAt.toISOString(), updatedAt: c.updatedAt.toISOString() };
}

export async function autenticarCredencial(authorization?: string, tx: Prisma.TransactionClient = prisma) {
  const token = /^Bearer (agro_ext\.[0-9a-f-]{36}\.[A-Za-z0-9_-]{43})$/.exec(authorization || '')?.[1];
  const denegar = () => errorIntegracion('Credencial externa invalida, vencida o revocada.', 401);
  if (!token) throw denegar();
  const credencial = await tx.credencialExterna.findUnique({ where: { id: token.split('.')[1] }, include: { cliente: { select: { activo: true } } } });
  if (!credencial || !secretoCoincide(token, credencial.secretoHash) || credencial.revocadaAt ||
      (credencial.expiraAt && credencial.expiraAt <= new Date()) || !credencial.cliente.activo) throw denegar();
  return credencial;
}

export async function crearCredencial(clienteId: string, body: Record<string, unknown>, usuario: UsuarioAuditoria) {
  if (!body || typeof body.nombre !== 'string' || !body.nombre.trim() || body.nombre.length > 120 ||
      body.autorizaDatosEconomicos !== true || typeof body.todosLosCampos !== 'boolean') {
    throw errorIntegracion('Indica nombre, todosLosCampos y autorizaDatosEconomicos: true.', 400);
  }
  if (body.campoAppIds !== undefined && (!Array.isArray(body.campoAppIds) || body.campoAppIds.some((id) => typeof id !== 'string' || !id))) {
    throw errorIntegracion('campoAppIds debe ser una lista de identificadores.', 400);
  }
  const ids = [...new Set((body.campoAppIds || []) as string[])];
  if ((body.todosLosCampos && ids.length) || (!body.todosLosCampos && !ids.length)) throw errorIntegracion('Selecciona todos los campos o una lista de campos, exclusivamente.', 400);
  const expiraAt = body.expiraAt === undefined ? null : new Date(typeof body.expiraAt === 'string' ? body.expiraAt : '');
  if (expiraAt && (!Number.isFinite(expiraAt.getTime()) || expiraAt <= new Date())) throw errorIntegracion('expiraAt debe ser una fecha futura valida.', 400);
  const nombre = body.nombre.trim();
  const todosLosCampos = body.todosLosCampos;
  return prisma.$transaction(async (tx) => {
    if (ids.length && await tx.campoApp.count({ where: { id: { in: ids }, clienteId } }) !== ids.length) throw errorIntegracion('Hay campos ajenos o inexistentes.', 400);
    const secreto = generarSecreto();
    const creada = await tx.credencialExterna.create({ data: { id: secreto.id, clienteId, nombre,
      todosLosCampos, campoAppIds: ids, secretoHash: secreto.secretoHash, expiraAt, createdBy: usuario.id } });
    await auditar(tx, creada, 'crear', usuario);
    return { credencial: metadatosCredencial(creada), token: secreto.token };
  }, { timeout: 60000 });
}

export async function modificarCredencial(clienteId: string, id: string, accion: 'rotar' | 'revocar', usuario: UsuarioAuditoria) {
  return prisma.$transaction(async (tx) => {
    // Serializa rotacion/revocacion: una rotacion concurrente no puede reactivar una revocada.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${`credencial:${id}`}, 0))`;
    const actual = await tx.credencialExterna.findFirst({ where: { id, clienteId } });
    if (!actual) throw errorIntegracion('Credencial no encontrada.', 404);
    if (accion === 'rotar' && (actual.revocadaAt || (actual.expiraAt && actual.expiraAt <= new Date()))) throw errorIntegracion('Crea otra credencial: esta vencida o revocada.', 409);
    const secreto = accion === 'rotar' ? generarSecreto(id) : undefined;
    const guardada = await tx.credencialExterna.update({ where: { id }, data: secreto ? { secretoHash: secreto.secretoHash } : { revocadaAt: actual.revocadaAt || new Date() } });
    await auditar(tx, guardada, accion, usuario);
    return { credencial: metadatosCredencial(guardada), ...(secreto ? { token: secreto.token } : {}) };
  }, { timeout: 60000 });
}

async function auditar(tx: Prisma.TransactionClient, c: CredencialExterna, accion: string, usuario: UsuarioAuditoria) {
  await registrarAuditoria(tx, { clienteId: c.clienteId, usuario, entidad: 'CredencialExterna', entidadId: c.id,
    accion, origen: 'web', valoresDespues: metadatosCredencial(c) });
}
