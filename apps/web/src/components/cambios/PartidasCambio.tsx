import { useState } from 'react';
import type { CambioLineaPlanificacion, CatalogosCambiosPlanificacion, ProtocoloEtapa } from '@agro/tipos';
import { Button } from '../Button';
import { crearIdentificadorLocal } from '../../utils/identificadores';
type Operacion = { accion: 'agregar' | 'editar' | 'quitar'; etapaId: string; id: string; padronId?: string; cantidad?: number; indice?: number; precio?: number };
type Props = { tipo: 'insumos' | 'labores'; etapas: ProtocoloEtapa[]; cambio: CambioLineaPlanificacion; catalogos: CatalogosCambiosPlanificacion; moneda: string; onCambiar: (datos: Partial<CambioLineaPlanificacion>) => void };

/** Editor comun; las operaciones que salen conservan los contratos tipados de cada dominio. */
export function PartidasCambio({ tipo, etapas, cambio, catalogos, moneda, onCambiar }: Props) {
  const [etapaId, setEtapaId] = useState(''); const [padronId, setPadronId] = useState('');
  const [cantidad, setCantidad] = useState(''); const [indice, setIndice] = useState('1'); const [precio, setPrecio] = useState('');
  const insumos = tipo === 'insumos';
  const padrones = insumos ? catalogos.insumos.map((i) => ({ ...i, unidad: i.unidad })) : catalogos.labores.map((i) => ({ ...i, unidad: i.unidadSugerida }));
  const operaciones: Operacion[] = insumos
    ? (cambio.insumos ?? []).map((o) => ({ accion: o.accion, etapaId: o.etapaId, id: o.id, padronId: o.insumoAppId, cantidad: o.dosisPorHa, indice: o.indiceAplicacion, precio: o.precioUnitarioEstimado }))
    : (cambio.labores ?? []).map((o) => ({ accion: o.accion, etapaId: o.etapaId, id: o.id, padronId: o.servicioAppId, cantidad: o.cantidadPorHa, indice: o.indiceAplicacion, precio: o.costoUnitario }));
  function actualizar(lista: Operacion[]) {
    // Quitar no arrastra atributos anteriores: el servidor valida la operacion estrictamente.
    if (insumos) onCambiar({ insumos: lista.map((o) => o.accion === 'quitar' ? { accion: o.accion, etapaId: o.etapaId, id: o.id } : { accion: o.accion, etapaId: o.etapaId, id: o.id, insumoAppId: o.padronId, dosisPorHa: o.cantidad, indiceAplicacion: o.indice, precioUnitarioEstimado: o.precio }) });
    else onCambiar({ labores: lista.map((o) => o.accion === 'quitar' ? { accion: o.accion, etapaId: o.etapaId, id: o.id } : { accion: o.accion, etapaId: o.etapaId, id: o.id, servicioAppId: o.padronId, cantidadPorHa: o.cantidad, indiceAplicacion: o.indice, costoUnitario: o.precio }) });
  }
  const originales = etapas.flatMap((e) => insumos
    ? e.insumos.map((i) => ({ id: i.id, etapaId: e.id, etapaNombre: e.nombre, nombre: i.nombre, padronId: i.insumoAppId, unidad: i.unidad, cantidad: i.dosisPorHa, indice: i.indiceAplicacion, precio: i.precioUnitarioEstimado }))
    : e.labores.map((i) => ({ id: i.id, etapaId: e.id, etapaNombre: e.nombre, nombre: i.nombre, padronId: i.servicioAppId, unidad: i.unidad, cantidad: i.cantidadPorHa, indice: i.indiceAplicacion, precio: i.costoUnitario })));
  const nuevas = operaciones.filter((o) => o.accion === 'agregar').map((o) => ({ ...o, nombre: padrones.find((p) => p.id === o.padronId)?.nombre ?? '', etapaNombre: etapas.find((e) => e.id === o.etapaId)?.nombre ?? '', unidad: padrones.find((p) => p.id === o.padronId)?.unidad ?? '' }));
  const filas = [...originales, ...nuevas];
  function editar(fila: typeof filas[number], cambios: Partial<Operacion>) {
    const op = operaciones.find((o) => o.id === fila.id) ?? { accion: 'editar' as const, etapaId: fila.etapaId, id: fila.id };
    actualizar([...operaciones.filter((o) => o.id !== fila.id), { ...op, ...cambios }]);
  }
  function agregar() {
    actualizar([...operaciones, { accion: 'agregar', etapaId, id: crearIdentificadorLocal(), padronId, cantidad: Number(cantidad), indice: Number(indice), precio: Number(precio) }]);
    setPadronId(''); setCantidad(''); setPrecio('');
  }
  const valida = (v: string) => v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0;
  return <details><summary>{insumos ? 'Insumos: dosis, indice y precio' : 'Labores: cantidad, indice y costo'}</summary>
    <div style={{ overflowX: 'auto' }}><table><thead><tr><th>Etapa / partida</th><th>{insumos ? 'Dosis por ha' : 'Cantidad por ha'}</th><th>Indice</th><th>Precio unitario ({moneda})</th><th>Accion</th></tr></thead><tbody>
      {filas.map((fila) => {
        const op = operaciones.find((o) => o.id === fila.id); const quitada = op?.accion === 'quitar'; const sustituida = Boolean(op?.padronId && (op.padronId !== fila.padronId || padrones.find((p) => p.id === op.padronId)?.unidad !== fila.unidad));
        return <tr key={fila.id}><td><small>{fila.etapaNombre}</small><br />
          <select aria-label={`Padron de ${fila.nombre}`} disabled={quitada} value={op?.padronId ?? ''} onChange={(e) => {
            if (!e.target.value) actualizar(operaciones.filter((o) => o.id !== fila.id));
            else editar(fila, { padronId: e.target.value, cantidad: undefined, precio: undefined });
          }}>
            {op?.accion !== 'agregar' && <option value="">Conservar partida base: {fila.nombre} ({fila.unidad})</option>}
            {padrones.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.unidad})</option>)}
          </select></td>
          {(['cantidad', 'indice', 'precio'] as const).map((k) => <td key={k}><input aria-label={`${k} de ${fila.nombre}`} type="number" min="0" step="any" disabled={quitada} value={op?.[k] ?? (sustituida && k !== 'indice' ? '' : fila[k] ?? '')} onChange={(e) => editar(fila, { [k]: e.target.value === '' ? undefined : Number(e.target.value) })} /></td>)}
          <td><Button variant="small" onClick={() => {
            if (quitada || op?.accion === 'agregar') actualizar(operaciones.filter((o) => o.id !== fila.id));
            else actualizar([...operaciones.filter((o) => o.id !== fila.id), { accion: 'quitar', etapaId: fila.etapaId, id: fila.id }]);
          }}>{quitada ? 'Restaurar' : 'Quitar'}</Button></td></tr>;
      })}
    </tbody></table></div>
    {etapas.length ? <div className="form-grid">
      <label>Etapa<select value={etapaId} onChange={(e) => setEtapaId(e.target.value)}><option value="">Seleccionar</option>{etapas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>
      <label>{insumos ? 'Nuevo insumo' : 'Nueva labor'}<select value={padronId} onChange={(e) => setPadronId(e.target.value)}><option value="">Seleccionar</option>{padrones.map((p) => <option key={p.id} value={p.id}>{p.nombre} ({p.unidad})</option>)}</select></label>
      <label>{insumos ? 'Dosis por ha' : 'Cantidad por ha'}<input type="number" min="0" step="any" value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></label>
      <label>Indice de aplicacion<input type="number" min="0" step="any" value={indice} onChange={(e) => setIndice(e.target.value)} /></label>
      <label>Precio unitario ({moneda})<input type="number" min="0" step="any" value={precio} onChange={(e) => setPrecio(e.target.value)} /></label>
      <Button disabled={!etapaId || !padronId || !valida(cantidad) || !valida(indice) || !valida(precio)} onClick={agregar}>Agregar {insumos ? 'insumo' : 'labor'}</Button>
    </div> : <p>El protocolo no tiene etapas. Selecciona uno con etapas para agregar partidas.</p>}
  </details>;
}
