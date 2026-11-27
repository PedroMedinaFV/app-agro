import type { DestinoVentaLineaSnapshot, GastosComercialesLineaSnapshot, PadronesLineaSnapshot, PrecioVentaLineaSnapshot, ProtocoloLineaSnapshot } from './planificacion';

/** Contrato v1: valores aprobados al cerrar, sin maestros actuales ni cambios posteriores. */
export type FotoPlanificacionLinea = {
  id: string;
  empresaErpId: string;
  campo: Omit<PadronesLineaSnapshot['campo'], 'campoErpId'> & { campoErpId: string | null };
  lote: Omit<PadronesLineaSnapshot['lote'], 'loteErpId'> & { loteErpId: string | null };
  actividad: Omit<PadronesLineaSnapshot['actividad'], 'actividadErpId'> & { actividadErpId: string | null };
  cultivo: NonNullable<PadronesLineaSnapshot['cultivo']> | null;
  hectareasPlanificadas: number;
  rindeEstimado: number;
  protocolo: ProtocoloLineaSnapshot;
  destinoVenta: DestinoVentaLineaSnapshot;
  precioVenta: PrecioVentaLineaSnapshot;
  gastosComerciales: GastosComercialesLineaSnapshot;
  ingresoBrutoEstimado: number;
  ingresoNetoEstimado: number;
  costoProduccionEstimado: number;
  margenBrutoEstimado: number;
};

export type FotoPlanificacion = {
  id: string;
  tipoDocumento: 'base' | 'anexo';
  planificacionOriginalId: string | null;
  numeroAnexo: number | null;
  campaniaErpId: string;
  nombre: string;
  descripcion: string | null;
  motivoIncorporacion: string | null;
  fechaIncorporacion: string | null;
  estado: 'cerrada';
  cerradaAt: string;
  cerradaPor: string | null;
  lineas: FotoPlanificacionLinea[];
  totales: {
    hectareasCultivo: number;
    ingresoBrutoEstimado: number;
    ingresoNetoEstimado: number;
    costoProduccionEstimado: number;
    margenBrutoEstimado: number;
  };
};

export type FotoPlanificacionResponse = { data: { planificacion: FotoPlanificacion; anexos: FotoPlanificacion[] } };

export type CrearCredencialExternaRequest = {
  nombre: string;
  autorizaDatosEconomicos: true;
  todosLosCampos: boolean;
  campoAppIds?: string[];
  expiraAt?: string;
};
