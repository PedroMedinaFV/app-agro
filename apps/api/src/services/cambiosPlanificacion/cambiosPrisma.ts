import type { BorradorCambioPlanificacion as BorradorRow, Prisma, VersionGestionPlanificacion as VersionRow } from '@prisma/client';
import { tienePermiso } from '@agro/tipos';
import type { BorradorCambioPlanificacion, CambioLineaPlanificacion, ContextoCambiosPlanificacion, FotoPlanificacion, MonedaGestion, PrepararCambioPlanificacion, SimulacionCambioPlanificacion } from '@agro/tipos';
import { prisma } from '../../prisma';
import { obtenerClienteSesion } from '../seguridad/alcanceCliente';
import { rolTieneTodosLosCampos } from '../usuarios/validacionesUsuarios';
import { bloquearPadronesCliente } from '../planificacion/consolidarCopiaErp';
import { ejecutarTransaccionPlanificacion } from '../planificacion/transaccionPlanificacion';
import { registrarAuditoria } from '../planificacion/auditoria';
import { etagFoto, guardarFoto } from '../integracionesExternas/fotos';
import { mapearActividadApp, mapearPlanificacion } from '../planificacion/serializacionPlanificacion';
import { obtenerProtocolosDetallePorIds } from '../planificacion/protocolosPrisma';
import { crearErrorValidacion as error } from '../planificacion/validacionesPlanificacion';
import { objeto, resumirResultado, simularCambios, validarMonedaBase, validarPreparacion } from './simulacion';

export type ActorCambio = { id: string; clienteId?: string; rol?: string; email?: string };
const json = (dato: unknown) => JSON.parse(JSON.stringify(dato)) as Prisma.InputJsonValue;
const versionDto = (v: VersionRow) => ({ id: v.id, numero: v.numero, referenciaErp: v.referenciaErp,
  fechaCargaErp: v.fechaCargaErp.toISOString(), registradaAt: v.createdAt.toISOString(), registradaPor: v.registradaPor, moneda: v.moneda as MonedaGestion });
const borradorDto = (b: BorradorRow): BorradorCambioPlanificacion => ({ id: b.id, documentoId: b.documentoId,
  versionBaseId: b.versionBaseId, motivo: b.motivo, items: b.items as unknown as CambioLineaPlanificacion[], versionEdicion: b.versionEdicion,
  autorId: b.autorId, estado: 'borrador', updatedAt: b.updatedAt.toISOString(), simulacion: b.simulacion as unknown as SimulacionCambioPlanificacion });

function autorizar(actor: ActorCambio, permiso: 'cambios:leer' | 'cambios:proponer' | 'cambios:registrar-base') {
  if (!actor.id) throw error('La sesion no identifica un usuario.', 401);
  const clienteId = obtenerClienteSesion(actor);
  if (!tienePermiso(actor.rol, permiso)) throw error('No tienes permiso para esta accion de gestion.', 403);
  return clienteId;
}
async function cargar(tx: Prisma.TransactionClient, documentoId: string, actor: ActorCambio) {
  const clienteId = autorizar(actor, 'cambios:leer');
  await bloquearPadronesCliente(tx, clienteId);
  const plan = await tx.planificacionAgricola.findFirst({ where: { id: documentoId, clienteId, estado: 'cerrada', OR: [{ tipoDocumento: 'base', escenarioOriginal: true }, { tipoDocumento: 'anexo' }] },
    include: { fotoExportacion: true, lineas: { select: { id: true, campoAppId: true, loteAppId: true, actividadAppId: true,
      campoApp: { select: { campoErpId: true, zonaAppId: true } }, loteApp: { select: { superficieTotal: true } } } } } });
  if (!plan) throw error('No existe un documento aprobado accesible.', 404);
  const asignaciones = rolTieneTodosLosCampos(actor.rol) ? null : await tx.usuarioCampoErp.findMany({ where: { clienteId, usuarioId: actor.id }, select: { campoErpId: true } });
  const autorizadas = new Set(plan.lineas.filter((l) => asignaciones === null || (l.campoApp.campoErpId && asignaciones.some((a) => a.campoErpId === l.campoApp.campoErpId))).map((l) => l.id));
  if (!autorizadas.size) throw error('No tienes campos asignados en este documento.', 403);
  let original: FotoPlanificacion;
  if (plan.fotoExportacion) {
    if (plan.fotoExportacion.versionContrato !== 1) throw error('Version de foto no soportada.', 409);
    original = plan.fotoExportacion.documento as unknown as FotoPlanificacion;
  } else {
    const completo = await tx.planificacionAgricola.findUniqueOrThrow({ where: { id: plan.id }, include: { alcance: true, lineas: { orderBy: { createdAt: 'asc' } } } });
    original = await guardarFoto(tx, mapearPlanificacion(completo), 'snapshot_historico');
  }
  const version = await tx.versionGestionPlanificacion.findFirst({ where: { documentoId, clienteId }, orderBy: { numero: 'desc' } });
  return { clienteId, plan, autorizadas, original, version };
}
type Contexto = Awaited<ReturnType<typeof cargar>>;
function proyectar(foto: FotoPlanificacion, ids: Set<string>) {
  const lineas = foto.lineas.filter((l) => ids.has(l.id)); const r = resumirResultado(lineas);
  return { ...foto, lineas, totales: { hectareasCultivo: r.hectareasCultivo, ingresoBrutoEstimado: r.ingresoBrutoEstimado,
    ingresoNetoEstimado: r.ingresoNetoEstimado, costoProduccionEstimado: r.costoProduccionEstimado, margenBrutoEstimado: r.margenBrutoEstimado } };
}
export function obtenerContextoCambios(documentoId: string, actor: ActorCambio): Promise<ContextoCambiosPlanificacion> {
  autorizar(actor, 'cambios:leer');
  return ejecutarTransaccionPlanificacion(prisma, { operacion: 'leer_cambios', planificacionId: documentoId, clienteId: actor.clienteId }, async (tx) => {
    const c = await cargar(tx, documentoId, actor);
    const borradores = await tx.borradorCambioPlanificacion.findMany({ where: { clienteId: c.clienteId, documentoId, autorId: actor.id, estado: 'borrador' }, orderBy: { updatedAt: 'desc' }, take: 50 });
    return { documento: proyectar(c.version ? c.version.foto as unknown as FotoPlanificacion : c.original, c.autorizadas),
      version: c.version ? versionDto(c.version) : null, alcance: c.autorizadas.size === c.plan.lineas.length ? 'documento_completo' : 'campos_asignados',
      puedeRegistrarBase: tienePermiso(actor.rol, 'cambios:registrar-base') && c.autorizadas.size === c.plan.lineas.length,
      limites: c.plan.lineas.filter((l) => c.autorizadas.has(l.id)).map((l) => ({ lineaId: l.id, superficieTotal: l.loteApp.superficieTotal, campoAppId: l.campoAppId, zonaAppId: l.campoApp.zonaAppId })),
      borradores: borradores.filter((b) => (b.items as unknown as CambioLineaPlanificacion[]).every((i) => c.autorizadas.has(i.lineaId))).map(borradorDto) };
  });
}

export async function registrarBaseGestion(documentoId: string, datos: { referenciaErp: string; fechaCargaErp: string; moneda: MonedaGestion; confirmoMoneda: true }, actor: ActorCambio) {
  autorizar(actor, 'cambios:registrar-base'); objeto(datos, ['referenciaErp', 'fechaCargaErp', 'moneda', 'confirmoMoneda']);
  const fecha = new Date(typeof datos.fechaCargaErp === 'string' ? datos.fechaCargaErp : '');
  if (typeof datos.referenciaErp !== 'string' || !datos.referenciaErp.trim() || datos.referenciaErp.length > 200 || !Number.isFinite(fecha.getTime()) || fecha > new Date() || datos.confirmoMoneda !== true) throw error('Indica referencia ALBOR, fecha de carga valida y declaracion de moneda de los importes.');
  return ejecutarTransaccionPlanificacion(prisma, { operacion: 'registrar_base_gestion', planificacionId: documentoId, clienteId: actor.clienteId }, async (tx) => {
    const c = await cargar(tx, documentoId, actor);
    if (c.autorizadas.size !== c.plan.lineas.length) throw error('La carga inicial requiere acceso al documento completo.', 403);
    validarMonedaBase(c.original, datos.moneda);
    if (c.version) {
      if (c.version.numero === 1 && c.version.referenciaErp === datos.referenciaErp.trim() && c.version.fechaCargaErp.getTime() === fecha.getTime() && c.version.moneda === datos.moneda) return { version: versionDto(c.version) };
      throw error('Ya existe una base de gestion. Su registro no puede sobrescribirse.', 409);
    }
    const v = await tx.versionGestionPlanificacion.create({ data: { documentoId, clienteId: c.clienteId, numero: 1, foto: json(c.original),
      moneda: datos.moneda, referenciaErp: datos.referenciaErp.trim(), fechaCargaErp: fecha, registradaPor: actor.id } });
    await registrarAuditoria(tx, { clienteId: c.clienteId, usuario: actor, entidad: 'VersionGestionPlanificacion', entidadId: v.id,
      accion: 'registrar_carga_inicial_erp', origen: 'web', valoresDespues: { ...versionDto(v), confirmoMoneda: true, fuente: 'declaracion_manual' } });
    return { version: versionDto(v) };
  });
}

async function simular(tx: Prisma.TransactionClient, c: Contexto, datos: PrepararCambioPlanificacion) {
  validarPreparacion(datos);
  if (!c.version) throw error('Primero registra la carga inicial del documento en ALBOR.', 409);
  if (c.version.id !== datos.versionBaseId) throw error('La version de gestion cambio. Recarga y prepara un nuevo borrador sobre la version vigente.', 409);
  if (datos.items.some((i) => !c.autorizadas.has(i.lineaId))) throw error('El cambio incluye campos fuera de tu alcance.', 403);
  const protocolos = await obtenerProtocolosDetallePorIds(c.clienteId, [...new Set(datos.items.flatMap((i) => i.protocoloId ? [i.protocoloId] : []))], tx);
  for (const item of datos.items.filter((i) => i.protocoloId)) {
    const p = protocolos.find((p) => p.id === item.protocoloId); const linea = c.plan.lineas.find((l) => l.id === item.lineaId)!;
    if (!p?.activo || p.campaniaErpId !== c.plan.campaniaErpId || (p.campoAppId && p.campoAppId !== linea.campoAppId) || (p.zonaAppId && p.zonaAppId !== linea.campoApp.zonaAppId)) throw error('El protocolo no corresponde a la campania, campo o zona de la linea.');
  }
  const [actividades, insumos, labores] = await Promise.all([
    tx.actividadApp.findMany({ where: { clienteId: c.clienteId, id: { in: protocolos.map((p) => p.actividadAppId) } } }),
    tx.insumoApp.findMany({ where: { clienteId: c.clienteId, id: { in: datos.items.flatMap((i) => i.insumos?.flatMap((o) => o.insumoAppId ? [o.insumoAppId] : []) ?? []) } }, select: { id: true, nombre: true, unidad: true, tipo: true, insumoErpId: true } }),
    tx.servicioApp.findMany({ where: { clienteId: c.clienteId, activo: true, id: { in: datos.items.flatMap((i) => i.labores?.flatMap((o) => o.servicioAppId ? [o.servicioAppId] : []) ?? []) } }, select: { id: true, nombre: true, unidadSugerida: true } }),
  ]);
  return simularCambios(c.original, c.version.foto as unknown as FotoPlanificacion, datos, c.version.moneda as MonedaGestion, {
    protocolos: new Map(protocolos.map((p) => [p.id, p])), actividades: new Map(actividades.map((row) => { const a = mapearActividadApp(row); return [a.id, { id: a.id, nombre: a.nombre, codigoInterno: a.codigoInterno, actividadErpId: a.actividadErpId ?? null, especieAppId: a.especieAppId, especieErpId: a.especieErpId, tipoGrano: a.tipoGrano, tipoCultivo: a.tipoCultivo, epocaSiembra: a.epocaSiembra }]; })),
    insumos: new Map(insumos.map((i) => [i.id, i])), labores: new Map(labores.map((i) => [i.id, i])),
    limites: new Map(c.plan.lineas.map((l) => [l.id, { superficieTotal: l.loteApp.superficieTotal, loteActualId: l.loteAppId, actividadActualId: l.actividadAppId }])) });
}
export function evaluarCambio(documentoId: string, datos: PrepararCambioPlanificacion, actor: ActorCambio) {
  autorizar(actor, 'cambios:proponer'); validarPreparacion(datos);
  return ejecutarTransaccionPlanificacion(prisma, { operacion: 'simular_cambio', planificacionId: documentoId, clienteId: actor.clienteId }, async (tx) => ({ simulacion: await simular(tx, await cargar(tx, documentoId, actor), datos) }));
}
export function guardarBorradorCambio(documentoId: string, id: string, entrada: PrepararCambioPlanificacion & { versionEdicion: number }, actor: ActorCambio) {
  autorizar(actor, 'cambios:proponer'); objeto(entrada, ['versionBaseId', 'motivo', 'items', 'versionEdicion']);
  if (!id || id.length > 200 || !Number.isInteger(entrada.versionEdicion) || entrada.versionEdicion < 0) throw error('Identificador o version de edicion invalida.');
  const { versionEdicion, ...datos } = entrada; validarPreparacion(datos);
  return ejecutarTransaccionPlanificacion(prisma, { operacion: 'guardar_borrador_cambio', planificacionId: documentoId, clienteId: actor.clienteId }, async (tx) => {
    const c = await cargar(tx, documentoId, actor);
    const anterior = await tx.borradorCambioPlanificacion.findUnique({ where: { id } });
    if (anterior && (anterior.clienteId !== c.clienteId || anterior.documentoId !== documentoId || anterior.autorId !== actor.id)) throw error('No existe un borrador propio accesible.', 404);
    if (anterior && (anterior.items as unknown as CambioLineaPlanificacion[]).some((i) => !c.autorizadas.has(i.lineaId))) throw error('Ya no tienes acceso a todos los campos del borrador.', 403);
    if (anterior && anterior.versionBaseId !== datos.versionBaseId) throw error('No se cambia silenciosamente la version base de un borrador.', 409);
    if (!c.version || c.version.id !== datos.versionBaseId) throw error('La version de gestion cambio. Recarga el documento.', 409);
    // Recuperacion de una respuesta perdida, sin volver a tomar precios/protocolos actuales.
    if (anterior?.estado === 'borrador' && anterior.versionEdicion === versionEdicion + 1 && etagFoto({ motivo: anterior.motivo, items: anterior.items }) === etagFoto({ motivo: datos.motivo.trim(), items: datos.items })) return { borrador: borradorDto(anterior) };
    if ((anterior?.versionEdicion ?? 0) !== versionEdicion || (anterior && anterior.estado !== 'borrador')) throw error('El borrador cambio en otra sesion. Recargalo antes de editar.', 409);
    const simulacion = await simular(tx, c, datos);
    const data = { versionBaseId: datos.versionBaseId, motivo: datos.motivo.trim(), items: json(datos.items), simulacion: json(simulacion), versionEdicion: versionEdicion + 1 };
    // Create separado: un ID global que otro cliente inserte en paralelo nunca habilita un UPDATE.
    const b = anterior ? await tx.borradorCambioPlanificacion.update({ where: { id, clienteId: c.clienteId, documentoId, autorId: actor.id, versionEdicion }, data })
      : await tx.borradorCambioPlanificacion.create({ data: { id, clienteId: c.clienteId, documentoId, autorId: actor.id, ...data } });
    await registrarAuditoria(tx, { clienteId: c.clienteId, usuario: actor, entidad: 'BorradorCambioPlanificacion', entidadId: b.id, accion: anterior ? 'editar_borrador' : 'crear_borrador', origen: 'web', motivo: datos.motivo.trim(), valoresAntes: anterior ? borradorDto(anterior) : undefined, valoresDespues: borradorDto(b) });
    return { borrador: borradorDto(b) };
  }).catch((e: unknown) => {
    if (['P2002', 'P2025'].includes((e as { code?: string })?.code || '')) throw error('El identificador o la version del borrador ya cambio. Recarga o crea uno nuevo.', 409);
    throw e;
  });
}

export function obtenerCatalogosCambios(documentoId: string, actor: ActorCambio) {
  autorizar(actor, 'cambios:proponer');
  return ejecutarTransaccionPlanificacion(prisma, { operacion: 'leer_cambios', planificacionId: documentoId, clienteId: actor.clienteId }, async (tx) => {
    const c = await cargar(tx, documentoId, actor); const lineas = c.plan.lineas.filter((l) => c.autorizadas.has(l.id));
    const [protocolos, insumos, labores] = await Promise.all([
      tx.protocoloProductivo.findMany({ where: { clienteId: c.clienteId, campaniaErpId: c.plan.campaniaErpId, activo: true,
        AND: [{ OR: [{ campoAppId: null }, { campoAppId: { in: lineas.map((l) => l.campoAppId) } }] }, { OR: [{ zonaAppId: null }, { zonaAppId: { in: lineas.flatMap((l) => l.campoApp.zonaAppId ? [l.campoApp.zonaAppId] : []) } }] }] }, select: { id: true, nombre: true } }),
      tx.insumoApp.findMany({ where: { clienteId: c.clienteId }, select: { id: true, nombre: true, unidad: true }, orderBy: { nombre: 'asc' } }),
      tx.servicioApp.findMany({ where: { clienteId: c.clienteId, activo: true }, select: { id: true, nombre: true, unidadSugerida: true }, orderBy: { nombre: 'asc' } }),
    ]);
    return { protocolos: await obtenerProtocolosDetallePorIds(c.clienteId, protocolos.map((p) => p.id), tx), insumos, labores };
  });
}
