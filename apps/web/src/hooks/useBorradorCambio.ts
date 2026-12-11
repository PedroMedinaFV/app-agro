import { useCallback, useEffect, useRef, useState } from 'react';
import { crearIdentificadorLocal } from '../utils/identificadores';
import type { BorradorCambioPlanificacion, CatalogosCambiosPlanificacion, ContextoCambiosPlanificacion, MonedaGestion, PrepararCambioPlanificacion, SimulacionCambioPlanificacion } from '@agro/tipos';
import { leerCatalogosCambios, leerContextoCambios, persistirBorradorCambio, registrarCargaInicial, simularBorradorCambio } from '../services/cambiosPlanificacion';

export function useBorradorCambio(documentoId: string, token: string) {
  const [contexto, setContexto] = useState<ContextoCambiosPlanificacion>();
  const [catalogos, setCatalogos] = useState<CatalogosCambiosPlanificacion>();
  const [datos, setDatos] = useState<PrepararCambioPlanificacion>({ versionBaseId: '', motivo: '', items: [] });
  const [identidad, setIdentidad] = useState<{ id: string; versionEdicion: number }>(() => ({ id: crearIdentificadorLocal(), versionEdicion: 0 }));
  const [simulacion, setSimulacion] = useState<SimulacionCambioPlanificacion>();
  const [error, setError] = useState(''); const [ocupado, setOcupado] = useState(true); const [sucio, setSucio] = useState(false);
  const vivo = useRef(false);
  const secuenciaCarga = useRef(0);
  const cargar = useCallback(async () => {
    const secuencia = ++secuenciaCarga.current;
    const c = await leerContextoCambios(documentoId, token);
    const cat = c.version ? await leerCatalogosCambios(documentoId, token) : undefined;
    if (vivo.current && secuencia === secuenciaCarga.current) { setContexto(c); setCatalogos(cat); }
    return c;
  }, [documentoId, token]);
  useEffect(() => {
    let cancelada = false;
    vivo.current = true;
    cargar().then((c) => { if (!cancelada) setDatos({ versionBaseId: c.version?.id ?? '', motivo: '', items: [] }); })
      .catch((e: unknown) => { if (!cancelada) setError(e instanceof Error ? e.message : 'No se pudieron cargar los cambios.'); })
      .finally(() => { if (!cancelada) setOcupado(false); });
    return () => { cancelada = true; vivo.current = false; };
  }, [cargar]);
  async function ejecutar(tarea: () => Promise<void>) {
    setError(''); setOcupado(true);
    try { await tarea(); } catch (e) { if (vivo.current) setError(e instanceof Error ? e.message : 'No se pudo completar la operacion.'); }
    finally { if (vivo.current) setOcupado(false); }
  }
  function editar(nuevos: PrepararCambioPlanificacion) { setDatos(nuevos); setSimulacion(undefined); setSucio(true); }
  function nuevo() { setDatos({ versionBaseId: contexto?.version?.id ?? '', motivo: '', items: [] }); setIdentidad({ id: crearIdentificadorLocal(), versionEdicion: 0 }); setSimulacion(undefined); setSucio(false); setError(''); }
  function abrir(b: BorradorCambioPlanificacion) { setDatos({ versionBaseId: b.versionBaseId, motivo: b.motivo, items: b.items }); setIdentidad({ id: b.id, versionEdicion: b.versionEdicion }); setSimulacion(b.simulacion); setSucio(false); setError(''); }
  return { contexto, catalogos, datos, identidad, simulacion, error, ocupado, sucio, editar, nuevo, abrir,
    registrar: (referenciaErp: string, fecha: string, moneda: MonedaGestion) => ejecutar(async () => {
      await registrarCargaInicial(documentoId, { referenciaErp, fechaCargaErp: new Date(fecha).toISOString(), moneda, confirmoMoneda: true }, token);
      const c = await cargar(); if (vivo.current) setDatos({ versionBaseId: c.version!.id, motivo: '', items: [] });
    }),
    evaluar: () => ejecutar(async () => { const r = await simularBorradorCambio(documentoId, datos, token); if (vivo.current) setSimulacion(r.simulacion); }),
    guardar: () => ejecutar(async () => {
      const r = await persistirBorradorCambio(documentoId, identidad.id, { ...datos, versionEdicion: identidad.versionEdicion }, token);
      // Conservar la version devuelta antes de refrescar: evita conflicto si solo falla la recarga.
      if (vivo.current) { setIdentidad({ id: r.borrador.id, versionEdicion: r.borrador.versionEdicion }); setSimulacion(r.borrador.simulacion); setSucio(false); }
      await cargar();
    }),
  };
}
