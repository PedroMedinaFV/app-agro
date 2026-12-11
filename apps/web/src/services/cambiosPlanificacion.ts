import type { BorradorCambioPlanificacion, CatalogosCambiosPlanificacion, ContextoCambiosPlanificacion, MonedaGestion, PrepararCambioPlanificacion, SimulacionCambioPlanificacion } from '@agro/tipos';
import { request } from './apiClient';
const ruta = (id: string) => `/gestion-planificacion/${encodeURIComponent(id)}`;
export const leerContextoCambios = (id: string, token: string) => request<ContextoCambiosPlanificacion>(ruta(id), {}, token);
export const leerCatalogosCambios = (id: string, token: string) => request<CatalogosCambiosPlanificacion>(`${ruta(id)}/catalogos`, {}, token);
export const registrarCargaInicial = (id: string, datos: { referenciaErp: string; fechaCargaErp: string; moneda: MonedaGestion; confirmoMoneda: true }, token: string) => request(`${ruta(id)}/base`, { method: 'POST', body: JSON.stringify(datos) }, token);
export const simularBorradorCambio = (id: string, datos: PrepararCambioPlanificacion, token: string) => request<{ simulacion: SimulacionCambioPlanificacion }>(`${ruta(id)}/simular`, { method: 'POST', body: JSON.stringify(datos) }, token);
export const persistirBorradorCambio = (documentoId: string, id: string, datos: PrepararCambioPlanificacion & { versionEdicion: number }, token: string) => request<{ borrador: BorradorCambioPlanificacion }>(`${ruta(documentoId)}/borradores/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(datos) }, token);
