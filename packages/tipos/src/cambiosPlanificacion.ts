import type { FotoPlanificacion, FotoPlanificacionLinea } from './integracionesExternas';
import type { ProtocoloProductivoDetalle } from './planificacion';

export type CatalogosCambiosPlanificacion = {
  protocolos: ProtocoloProductivoDetalle[];
  insumos: { id: string; nombre: string; unidad: string }[];
  labores: { id: string; nombre: string; unidadSugerida: string }[];
};

export type MonedaGestion = 'USD' | 'ARS';
export type OperacionInsumoCambio = {
  accion: 'agregar' | 'editar' | 'quitar'; etapaId: string; id: string;
  insumoAppId?: string; dosisPorHa?: number; indiceAplicacion?: number; precioUnitarioEstimado?: number;
};
export type OperacionLaborCambio = {
  accion: 'agregar' | 'editar' | 'quitar'; etapaId: string; id: string;
  servicioAppId?: string; cantidadPorHa?: number; indiceAplicacion?: number; costoUnitario?: number;
};
/** Cambios puntuales sobre lineas ya aprobadas; no modifica maestros ni incorpora lotes nuevos. */
export type CambioLineaPlanificacion = {
  lineaId: string; hectareasPlanificadas?: number; rindeEstimado?: number;
  precioVentaEstimado?: number; gastosComercialesEstimados?: number;
  protocoloId?: string; monedaProtocolo?: MonedaGestion;
  insumos?: OperacionInsumoCambio[]; labores?: OperacionLaborCambio[];
};
export type PrepararCambioPlanificacion = {
  versionBaseId: string; motivo: string; items: CambioLineaPlanificacion[];
};
export type ResultadoEconomicoCambio = {
  hectareasCultivo: number; produccionEstimada: number; ingresoBrutoEstimado: number;
  ingresoNetoEstimado: number; costoProduccionEstimado: number; gastosComercialesEstimados: number;
  margenBrutoEstimado: number; margenPorHa: number | null;
};
export type SimulacionCambioPlanificacion = {
  versionCalculo: 1; moneda: MonedaGestion; alcance: 'lineas_modificadas';
  lineas: { original: FotoPlanificacionLinea; vigente: FotoPlanificacionLinea; propuesta: FotoPlanificacionLinea }[];
  original: ResultadoEconomicoCambio; vigente: ResultadoEconomicoCambio; propuesta: ResultadoEconomicoCambio;
  diferencia: ResultadoEconomicoCambio;
};
export type VersionGestionPlanificacion = {
  id: string; numero: number; referenciaErp: string; fechaCargaErp: string;
  registradaAt: string; registradaPor: string; moneda: MonedaGestion;
};
export type BorradorCambioPlanificacion = PrepararCambioPlanificacion & {
  id: string; documentoId: string; versionEdicion: number; estado: 'borrador';
  autorId: string; updatedAt: string; simulacion: SimulacionCambioPlanificacion;
};
export type ContextoCambiosPlanificacion = {
  documento: FotoPlanificacion; version: VersionGestionPlanificacion | null;
  alcance: 'documento_completo' | 'campos_asignados'; puedeRegistrarBase: boolean;
  limites: { lineaId: string; superficieTotal: number; campoAppId: string; zonaAppId: string | null }[];
  borradores: BorradorCambioPlanificacion[];
};
