import { calcularCostoInsumoProtocolo, calcularCostoLaborProtocolo, calcularCostoProtocolo } from '@agro/tipos';
import type { CambioLineaPlanificacion, FotoPlanificacion, FotoPlanificacionLinea, MonedaGestion, OperacionInsumoCambio, OperacionLaborCambio, PrepararCambioPlanificacion, ProtocoloProductivoDetalle, ResultadoEconomicoCambio, SimulacionCambioPlanificacion } from '@agro/tipos';
import { crearErrorValidacion as error } from '../planificacion/validacionesPlanificacion';

export type ReferenciasCambio = {
  protocolos: Map<string, ProtocoloProductivoDetalle>;
  actividades: Map<string, FotoPlanificacionLinea['actividad']>;
  insumos: Map<string, { id: string; nombre: string; unidad: string; tipo?: string | null; insumoErpId?: string | null }>;
  labores: Map<string, { id: string; nombre: string; unidadSugerida: string }>;
  limites: Map<string, { superficieTotal: number; loteActualId: string; actividadActualId: string | null }>;
};
const copiar = <T>(dato: T): T => JSON.parse(JSON.stringify(dato));
export function objeto(valor: unknown, claves: string[]) {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor) || Object.keys(valor).some((k) => !claves.includes(k))) throw error('La estructura del cambio contiene campos no admitidos.');
}
function texto(valor: unknown, nombre: string) { if (typeof valor !== 'string' || !valor.trim() || valor.length > 200) throw error(`${nombre} invalido.`); }
function numero(valor: unknown, nombre: string) {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0) throw error(`${nombre} debe ser un numero finito no negativo.`);
}
export function validarPreparacion(datos: PrepararCambioPlanificacion) {
  objeto(datos, ['versionBaseId', 'motivo', 'items']); texto(datos.versionBaseId, 'Version base');
  if (typeof datos.motivo !== 'string' || !datos.motivo.trim() || datos.motivo.length > 2000) throw error('Indica un motivo de hasta 2000 caracteres.');
  if (!Array.isArray(datos.items) || !datos.items.length || datos.items.length > 200) throw error('Indica entre 1 y 200 lineas de cambio.');
  const ids = new Set<string>(); let operaciones = 0;
  for (const item of datos.items) {
    objeto(item, ['lineaId', 'hectareasPlanificadas', 'rindeEstimado', 'precioVentaEstimado', 'gastosComercialesEstimados', 'protocoloId', 'monedaProtocolo', 'insumos', 'labores']);
    texto(item.lineaId, 'Linea');
    if (ids.has(item.lineaId)) throw error('Agrupa las modificaciones de una linea en un unico item.'); ids.add(item.lineaId);
    for (const k of ['hectareasPlanificadas', 'rindeEstimado', 'precioVentaEstimado', 'gastosComercialesEstimados'] as const) if (item[k] !== undefined) numero(item[k], k);
    if (item.hectareasPlanificadas === 0) throw error('Una linea vigente requiere superficie positiva.');
    if (item.protocoloId !== undefined) texto(item.protocoloId, 'Protocolo');
    if (item.monedaProtocolo !== undefined && !item.protocoloId) throw error('La declaracion de moneda requiere un protocolo de reemplazo.');
    for (const tipo of ['insumos', 'labores'] as const) {
      const lista = item[tipo]; if (lista === undefined) continue;
      if (!Array.isArray(lista)) throw error(`${tipo} debe ser una lista.`);
      const vistos = new Set<string>();
      for (const op of lista) {
        objeto(op, tipo === 'insumos' ? ['accion', 'etapaId', 'id', 'insumoAppId', 'dosisPorHa', 'indiceAplicacion', 'precioUnitarioEstimado'] : ['accion', 'etapaId', 'id', 'servicioAppId', 'cantidadPorHa', 'indiceAplicacion', 'costoUnitario']);
        texto(op.id, 'Item'); texto(op.etapaId, 'Etapa');
        if ('insumoAppId' in op && op.insumoAppId !== undefined) texto(op.insumoAppId, 'Insumo');
        if ('servicioAppId' in op && op.servicioAppId !== undefined) texto(op.servicioAppId, 'Labor');
        if (!['agregar', 'editar', 'quitar'].includes(op.accion) || vistos.has(op.id)) throw error('Operacion invalida o repetida sobre un mismo item.'); vistos.add(op.id);
        for (const [k, v] of Object.entries(op)) if (!['accion', 'etapaId', 'id', 'insumoAppId', 'servicioAppId'].includes(k)) numero(v, k);
        if (op.accion === 'quitar' && Object.keys(op).length !== 3) throw error('Quitar solo admite accion, etapa e ID.');
        if (op.accion === 'editar' && Object.keys(op).length === 3) throw error('Indica que atributo del item cambia.');
      }
      operaciones += lista.length;
    }
    if (Object.keys(item).filter((k) => !['lineaId', 'insumos', 'labores'].includes(k)).length === 0 && !(item.insumos?.length || item.labores?.length)) throw error('Indica al menos una modificacion.');
  }
  if (operaciones > 500) throw error('Una propuesta admite hasta 500 operaciones de insumos/labores.');
}

/** La moneda es una declaracion de la carga inicial, nunca una conversion de importes. */
export function validarMonedaBase(foto: FotoPlanificacion, moneda: MonedaGestion) {
  if (!['USD', 'ARS'].includes(moneda)) throw error('Selecciona USD o ARS para la base de gestion.');
  for (const l of foto.lineas) {
    if (!Number.isFinite(l.hectareasPlanificadas) || l.hectareasPlanificadas <= 0) throw error('La base contiene una linea sin superficie valida.', 409);
    if (l.precioVenta.moneda && l.precioVenta.moneda.toUpperCase() !== moneda) throw error('La foto contiene un precio de venta en otra moneda. Requiere conciliacion antes de registrar la base.');
    if (l.precioVenta.unidad && !['tn', 't', 'ton'].includes(l.precioVenta.unidad.toLowerCase())) throw error('El precio de venta debe estar expresado por tonelada.');
    if (l.gastosComerciales.items.some((i) => i.moneda.toUpperCase() !== moneda)) throw error('Los gastos comerciales contienen otra moneda. No se realiza conversion automatica.');
  }
}

function aplicarInsumos(linea: FotoPlanificacionLinea, ops: OperacionInsumoCambio[], refs: ReferenciasCambio) {
  for (const op of ops) {
    const etapa = linea.protocolo.etapas.find((e) => e.id === op.etapaId);
    if (!etapa) throw error('La etapa no pertenece al protocolo de esta linea.');
    const actual = etapa.insumos.find((i) => i.id === op.id);
    if (op.accion === 'quitar') { if (!actual) throw error('El insumo no pertenece a la etapa.'); etapa.insumos = etapa.insumos.filter((i) => i.id !== op.id); continue; }
    if ((op.accion === 'editar' && !actual) || (op.accion === 'agregar' && linea.protocolo.etapas.some((e) => e.insumos.some((i) => i.id === op.id)))) throw error('Identidad de insumo invalida.');
    const maestro = op.insumoAppId ? refs.insumos.get(op.insumoAppId) : undefined;
    if (op.insumoAppId && !maestro) throw error('El insumo seleccionado no pertenece al cliente.', 403);
    if (!actual && (!maestro || op.dosisPorHa === undefined || op.precioUnitarioEstimado === undefined || op.indiceAplicacion === undefined)) throw error('El nuevo insumo requiere padron, dosis, indice y precio en la moneda de la base.');
    if (maestro && (maestro.id !== actual?.insumoAppId || maestro.unidad !== actual?.unidad) && (op.precioUnitarioEstimado === undefined || op.dosisPorHa === undefined)) throw error('Al sustituir un insumo indica dosis en su unidad y precio en la moneda de la base.');
    const nuevo = { ...actual, id: op.id, etapaId: etapa.id, insumoAppId: maestro?.id ?? actual!.insumoAppId,
      nombre: maestro?.nombre ?? actual!.nombre, unidad: maestro?.unidad ?? actual!.unidad,
      tipo: maestro ? maestro.tipo ?? undefined : actual?.tipo,
      insumoErpId: maestro ? maestro.insumoErpId ?? undefined : actual?.insumoErpId,
      dosisPorHa: op.dosisPorHa ?? actual!.dosisPorHa, indiceAplicacion: op.indiceAplicacion ?? actual!.indiceAplicacion,
      precioUnitarioEstimado: op.precioUnitarioEstimado ?? actual!.precioUnitarioEstimado, costoPorHa: 0 };
    nuevo.costoPorHa = calcularCostoInsumoProtocolo(nuevo);
    etapa.insumos = [...etapa.insumos.filter((i) => i.id !== op.id), nuevo];
  }
}
function aplicarLabores(linea: FotoPlanificacionLinea, ops: OperacionLaborCambio[], refs: ReferenciasCambio) {
  for (const op of ops) {
    const etapa = linea.protocolo.etapas.find((e) => e.id === op.etapaId);
    if (!etapa) throw error('La etapa no pertenece al protocolo de esta linea.');
    const actual = etapa.labores.find((i) => i.id === op.id);
    if (op.accion === 'quitar') { if (!actual) throw error('La labor no pertenece a la etapa.'); etapa.labores = etapa.labores.filter((i) => i.id !== op.id); continue; }
    if ((op.accion === 'editar' && !actual) || (op.accion === 'agregar' && linea.protocolo.etapas.some((e) => e.labores.some((i) => i.id === op.id)))) throw error('Identidad de labor invalida.');
    const maestro = op.servicioAppId ? refs.labores.get(op.servicioAppId) : undefined;
    if (op.servicioAppId && !maestro) throw error('La labor seleccionada no pertenece al cliente.', 403);
    if (!actual && (!maestro || op.cantidadPorHa === undefined || op.costoUnitario === undefined || op.indiceAplicacion === undefined)) throw error('La nueva labor requiere padron, cantidad, indice y costo en la moneda de la base.');
    if (maestro && (maestro.id !== actual?.servicioAppId || maestro.unidadSugerida !== actual?.unidad) && (op.costoUnitario === undefined || op.cantidadPorHa === undefined)) throw error('Al sustituir una labor indica cantidad en su unidad y costo en la moneda de la base.');
    const nuevo = { ...actual, id: op.id, etapaId: etapa.id, servicioAppId: maestro?.id ?? actual?.servicioAppId,
      nombre: maestro?.nombre ?? actual!.nombre, unidad: maestro?.unidadSugerida ?? actual!.unidad,
      cantidadPorHa: op.cantidadPorHa ?? actual!.cantidadPorHa, indiceAplicacion: op.indiceAplicacion ?? actual!.indiceAplicacion,
      costoUnitario: op.costoUnitario ?? actual!.costoUnitario, costoPorHa: 0 };
    nuevo.costoPorHa = calcularCostoLaborProtocolo(nuevo);
    etapa.labores = [...etapa.labores.filter((i) => i.id !== op.id), nuevo];
  }
}
function gastoItems(l: FotoPlanificacionLinea) { return l.gastosComerciales.items.reduce((s, i) => s + i.valorPorTonelada * l.hectareasPlanificadas * (i.unidadCalculo === 'Ha' ? 1 : l.rindeEstimado), 0); }
function modificarLinea(antes: FotoPlanificacionLinea, cambio: CambioLineaPlanificacion, moneda: MonedaGestion, refs: ReferenciasCambio) {
  const l = copiar(antes); const limite = refs.limites.get(l.id);
  if (!limite) throw error('Linea fuera del alcance autorizado.', 403);
  l.hectareasPlanificadas = cambio.hectareasPlanificadas ?? l.hectareasPlanificadas;
  l.rindeEstimado = cambio.rindeEstimado ?? l.rindeEstimado;
  if (l.hectareasPlanificadas > limite.superficieTotal) throw error(`La superficie de ${l.lote.nombre || l.lote.id} supera el limite actual de ${limite.superficieTotal} ha.`);
  let costoHa = antes.costoProduccionEstimado / antes.hectareasPlanificadas;
  if (cambio.protocoloId) {
    const p = refs.protocolos.get(cambio.protocoloId); const actividad = p && refs.actividades.get(p.actividadAppId);
    if (!p?.activo || !actividad || cambio.monedaProtocolo !== moneda) throw error('Selecciona un protocolo compatible y declara su moneda igual a la base.');
    l.actividad = copiar(actividad);
    if (actividad.id !== antes.actividad.id) l.cultivo = null;
    l.protocolo = { origen: 'referencia', protocoloId: p.id, nombre: p.nombre, descripcion: p.descripcion,
      costoEstimadoPorHa: p.costoEstimadoPorHa, costoTotalEstimado: 0, etapas: copiar(p.etapas) };
    costoHa = p.costoEstimadoPorHa;
  }
  const detalleAntes = calcularCostoProtocolo(l.protocolo);
  aplicarInsumos(l, cambio.insumos ?? [], refs); aplicarLabores(l, cambio.labores ?? [], refs);
  costoHa += calcularCostoProtocolo(l.protocolo) - detalleAntes;
  numero(costoHa, 'Costo por ha resultante');
  l.costoProduccionEstimado = costoHa * l.hectareasPlanificadas;
  l.protocolo.costoEstimadoPorHa = costoHa; l.protocolo.costoTotalEstimado = l.costoProduccionEstimado;
  if (cambio.precioVentaEstimado !== undefined) l.precioVenta = { origen: 'manual', valor: cambio.precioVentaEstimado, moneda, unidad: 'tn' };
  const residuoGastosHa = (antes.gastosComerciales.totalEstimado - gastoItems(antes)) / antes.hectareasPlanificadas;
  l.gastosComerciales.totalEstimado = gastoItems(l) + residuoGastosHa * l.hectareasPlanificadas;
  if (cambio.gastosComercialesEstimados !== undefined) l.gastosComerciales = { origen: 'manual', items: [], totalEstimado: cambio.gastosComercialesEstimados };
  numero(l.gastosComerciales.totalEstimado, 'Gastos comerciales resultantes');
  l.ingresoBrutoEstimado = l.hectareasPlanificadas * l.rindeEstimado * l.precioVenta.valor;
  l.ingresoNetoEstimado = l.ingresoBrutoEstimado - l.gastosComerciales.totalEstimado;
  l.margenBrutoEstimado = l.ingresoNetoEstimado - l.costoProduccionEstimado;
  if (![l.ingresoBrutoEstimado, l.ingresoNetoEstimado, l.costoProduccionEstimado, l.margenBrutoEstimado].every(Number.isFinite)) throw error('Los resultados exceden el rango numerico admitido.');
  return l;
}
export function resumirResultado(lineas: FotoPlanificacionLinea[]): ResultadoEconomicoCambio {
  const sumar = (f: (l: FotoPlanificacionLinea) => number) => lineas.reduce((s, l) => s + f(l), 0);
  const hectareasCultivo = sumar((l) => l.hectareasPlanificadas); const margenBrutoEstimado = sumar((l) => l.margenBrutoEstimado);
  const resultado = { hectareasCultivo, produccionEstimada: sumar((l) => l.hectareasPlanificadas * l.rindeEstimado),
    ingresoBrutoEstimado: sumar((l) => l.ingresoBrutoEstimado), ingresoNetoEstimado: sumar((l) => l.ingresoNetoEstimado),
    costoProduccionEstimado: sumar((l) => l.costoProduccionEstimado), gastosComercialesEstimados: sumar((l) => l.gastosComerciales.totalEstimado),
    margenBrutoEstimado, margenPorHa: hectareasCultivo ? margenBrutoEstimado / hectareasCultivo : null };
  if (Object.values(resultado).some((v) => v !== null && !Number.isFinite(v))) throw error('El total economico excede el rango numerico admitido.');
  return resultado;
}
export function simularCambios(original: FotoPlanificacion, vigente: FotoPlanificacion, datos: PrepararCambioPlanificacion, moneda: MonedaGestion, refs: ReferenciasCambio): SimulacionCambioPlanificacion {
  validarPreparacion(datos); validarMonedaBase(vigente, moneda);
  const filas = datos.items.map((item) => {
    const antes = vigente.lineas.find((l) => l.id === item.lineaId); const inicial = original.lineas.find((l) => l.id === item.lineaId);
    if (!antes || !inicial) throw error('La linea no pertenece al documento de origen.', 403);
    return { original: copiar(inicial), vigente: copiar(antes), propuesta: modificarLinea(antes, item, moneda, refs) };
  });
  const modificadas = new Map(filas.map((f) => [f.propuesta.id, f.propuesta])); const claves = new Set<string>();
  for (const base of vigente.lineas) {
    const l = modificadas.get(base.id) ?? base; const limite = refs.limites.get(base.id);
    if (!limite) continue;
    const actividad = l.actividad.id === base.actividad.id ? limite.actividadActualId ?? l.actividad.id : l.actividad.id;
    const clave = `${limite.loteActualId}|${actividad}`;
    if (claves.has(clave)) throw error('La propuesta repite una actividad en el mismo lote.'); claves.add(clave);
  }
  const a = resumirResultado(filas.map((f) => f.original)); const b = resumirResultado(filas.map((f) => f.vigente)); const c = resumirResultado(filas.map((f) => f.propuesta));
  const diferencia = Object.fromEntries(Object.keys(c).map((k) => { const key = k as keyof ResultadoEconomicoCambio; return [k, c[key] === null || b[key] === null ? null : c[key]! - b[key]!]; })) as ResultadoEconomicoCambio;
  if (Object.values(diferencia).some((v) => v !== null && !Number.isFinite(v))) throw error('La diferencia economica excede el rango numerico admitido.');
  return { versionCalculo: 1, moneda, alcance: 'lineas_modificadas', lineas: filas, original: a, vigente: b, propuesta: c, diferencia };
}
