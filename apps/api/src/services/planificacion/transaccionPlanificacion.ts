import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { Prisma, PrismaClient } from '@prisma/client';

type Contexto = { operacion: 'guardar' | 'cerrar' | 'crear_anexo' | 'leer_cambios' | 'registrar_base_gestion' | 'simular_cambio' | 'guardar_borrador_cambio'; planificacionId: string; clienteId?: string };
type Etapa = { nombre: string; duracionMs: number; completada: boolean };
type Traza = { etapa: string; etapas: Etapa[]; ahora: () => number };
const trazas = new AsyncLocalStorage<Traza>();
export const opcionesTransaccionPlanificacion = { maxWait: 10000, timeout: 60000 };

/** Publico solo cuando Prisma confirmo expiracion/rollback o no obtuvo conexion. */
export class ErrorTemporalPlanificacion extends Error {
  readonly statusCode = 503;
  readonly codigo = 'PLANIFICACION_TEMPORALMENTE_NO_DISPONIBLE';
  constructor(readonly referencia: string) {
    super('No se pudo completar la operacion a tiempo. Vuelve a intentarlo; los cambios de esta transaccion no se guardaron.');
  }
}

function esTimeoutConfirmado(error: unknown) {
  const e = error as { code?: string; meta?: { error?: string } } | null;
  return e?.code === 'P2024' || (e?.code === 'P2028' && /expired|timeout|timed out/i.test(e.meta?.error || ''));
}

/** Mide cada await real; Promise.all en una conexion transaccional no paraleliza SQL. */
export async function medirEtapaPlanificacion<T>(nombre: string, tarea: () => Promise<T>): Promise<T> {
  const traza = trazas.getStore();
  if (!traza) return tarea();
  traza.etapa = nombre;
  const inicio = traza.ahora();
  let completada = false;
  try { const resultado = await tarea(); completada = true; return resultado; }
  finally { traza.etapas.push({ nombre, duracionMs: Math.round(traza.ahora() - inicio), completada }); }
}

/** Mantiene atomicidad y presupuesto; registra solo identificadores/tiempos, nunca payloads ni SQL. */
export async function ejecutarTransaccionPlanificacion<T>(
  cliente: Pick<PrismaClient, '$transaction'>, contexto: Contexto,
  tarea: (tx: Prisma.TransactionClient) => Promise<T>,
  dependencias: { ahora?: () => number; registrar?: (evento: object) => void } = {},
): Promise<T> {
  const ahora = dependencias.ahora ?? (() => performance.now());
  const registrar = dependencias.registrar ?? ((evento: object) => console.warn(JSON.stringify(evento)));
  const inicio = ahora();
  const referencia = randomUUID();
  const traza: Traza = { etapa: 'adquirir_conexion', etapas: [], ahora };
  let esperaConexionMs: number | undefined;
  let codigoError: string | undefined;
  let fallo = false;
  try {
    return await cliente.$transaction(async (tx) => {
      esperaConexionMs = Math.round(ahora() - inicio);
      traza.etapa = 'ejecutar_operacion';
      const resultado = await trazas.run(traza, () => tarea(tx));
      traza.etapa = 'confirmar_transaccion';
      return resultado;
    }, opcionesTransaccionPlanificacion);
  } catch (error) {
    fallo = true;
    codigoError = (error as { code?: string })?.code;
    if (esTimeoutConfirmado(error)) throw new ErrorTemporalPlanificacion(referencia);
    throw error;
  } finally {
    const duracionMs = Math.round(ahora() - inicio);
    if (fallo || duracionMs >= 5000) {
      // Un fallo del destino de diagnostico no debe cambiar el resultado del guardado.
      try { registrar({ evento: 'transaccion_planificacion', referencia, ...contexto,
        resultado: fallo ? 'error' : 'ok', duracionMs, esperaConexionMs, etapa: traza.etapa,
        codigoError, etapas: traza.etapas }); } catch { /* Diagnostico de mejor esfuerzo. */ }
    }
  }
}
