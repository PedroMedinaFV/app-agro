import { useState } from 'react';
import type { MonedaGestion } from '@agro/tipos';
import { Button } from '../Button';
import { useBorradorCambio } from '../../hooks/useBorradorCambio';
import { ImpactoCambio } from './ImpactoCambio';
import { PartidasCambio } from './PartidasCambio';

export function CambiosPlanificacionPanel({ documentoId, token, onCerrar }: { documentoId: string; token: string; onCerrar: () => void }) {
  const vm = useBorradorCambio(documentoId, token);
  const [referencia, setReferencia] = useState(''); const [fecha, setFecha] = useState(''); const [moneda, setMoneda] = useState<MonedaGestion>('USD'); const [confirmo, setConfirmo] = useState(false);
  const [seleccion, setSeleccion] = useState('');
  const contexto = vm.contexto; const version = contexto?.version;
  const obsoleto = Boolean(version && vm.datos.versionBaseId !== version.id);
  const descartar = () => !vm.sucio || window.confirm('Hay cambios sin guardar. Queres descartarlos?');
  return <div className="modal-backdrop"><section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="cambios-titulo">
    <div className="modal-header"><h2 id="cambios-titulo">Preparar cambios de planificacion</h2><Button disabled={vm.ocupado} onClick={() => { if (descartar()) onCerrar(); }}>Cerrar</Button></div>
    {vm.error && <p role="alert" className="form-error">{vm.error}</p>}
    {vm.ocupado && <p role="status">Procesando...</p>}
    {contexto && <><h3>{contexto.documento.nombre}</h3><p>{contexto.alcance === 'campos_asignados' ? 'Vista limitada a tus campos asignados.' : 'Vista del documento completo.'}</p>
      {!version ? <><p>Para preparar cambios, registra primero la carga inicial de este documento en ALBOR.</p>
        {contexto.puedeRegistrarBase ? <form onSubmit={(e) => { e.preventDefault(); if (confirmo) void vm.registrar(referencia, fecha, moneda); }}><fieldset disabled={vm.ocupado}>
          <label>Referencia de carga en ALBOR<input required maxLength={200} value={referencia} onChange={(e) => setReferencia(e.target.value)} /></label>
          <label>Fecha y hora de carga<input required type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
          <label>Moneda de los importes<select value={moneda} onChange={(e) => setMoneda(e.target.value as MonedaGestion)}><option>USD</option><option>ARS</option></select></label>
          <label><input required type="checkbox" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />Confirmo la carga de la foto aprobada y que sus precios y costos estan expresados en esta moneda, con precio de venta por tonelada. No estoy solicitando una conversion.</label>
          <Button type="submit" disabled={!confirmo}>Registrar carga inicial</Button>
        </fieldset></form> : <p>Un administrador o planificador debe registrar esa carga inicial.</p>}
      </> : <>
        <p>Base de gestion {version.numero} · ALBOR: {version.referenciaErp} · {new Date(version.fechaCargaErp).toLocaleString('es-AR')} · {version.moneda}. Confirmacion manual registrada en App.</p>
        <p>El borrador permite evaluar cambios. Todavia no esta comunicado ni aplicado en ALBOR.</p>
        {vm.identidad.versionEdicion > 0 && !vm.sucio && <p role="status">Guardado como borrador · Edicion {vm.identidad.versionEdicion}.</p>}
        <fieldset disabled={vm.ocupado}>
          <label>Mis ultimos borradores<select value={vm.identidad.versionEdicion ? vm.identidad.id : ''} onChange={(e) => {
            const b = contexto.borradores.find((b) => b.id === e.target.value); if (b && descartar()) vm.abrir(b);
          }}><option value="">Seleccionar borrador guardado</option>{contexto.borradores.map((b) => <option key={b.id} value={b.id}>{b.motivo} · edicion {b.versionEdicion}</option>)}</select></label>
          <Button onClick={() => { if (descartar()) vm.nuevo(); }}>Nuevo borrador</Button>
        </fieldset>
        {obsoleto && <p role="alert">Este borrador usa una base anterior. Crea uno nuevo sobre la version actual; la propuesta anterior permanece guardada.</p>}
        <fieldset disabled={vm.ocupado || obsoleto}>
          <label>Motivo del cambio<textarea maxLength={2000} value={vm.datos.motivo} onChange={(e) => vm.editar({ ...vm.datos, motivo: e.target.value })} /></label>
          <label>Linea a modificar<select value={seleccion} onChange={(e) => setSeleccion(e.target.value)}><option value="">Seleccionar campo / lote / actividad</option>
            {contexto.documento.lineas.filter((l) => !vm.datos.items.some((i) => i.lineaId === l.id)).map((l) => <option key={l.id} value={l.id}>{l.campo.nombre} / {l.lote.nombre} / {l.actividad.nombre}</option>)}
          </select></label><Button disabled={!seleccion} onClick={() => { vm.editar({ ...vm.datos, items: [...vm.datos.items, { lineaId: seleccion }] }); setSeleccion(''); }}>Agregar linea al borrador</Button>
          {vm.datos.items.map((item) => {
            const l = contexto.documento.lineas.find((l) => l.id === item.lineaId); if (!l) return null;
            const actualizar = (cambios: Partial<typeof item>) => vm.editar({ ...vm.datos, items: vm.datos.items.map((i) => i.lineaId === item.lineaId ? { ...i, ...cambios } : i) });
            const protocolo = item.protocoloId ? vm.catalogos?.protocolos.find((p) => p.id === item.protocoloId) : l.protocolo;
            const limite = contexto.limites.find((x) => x.lineaId === l.id);
            return <section key={item.lineaId}><h4>{l.campo.nombre} / {l.lote.nombre} / {l.actividad.nombre}</h4>
              <p>Limite del lote: {contexto.limites.find((x) => x.lineaId === l.id)?.superficieTotal} ha.</p>
              <div className="form-grid">{([
                ['hectareasPlanificadas', 'Superficie (ha)', l.hectareasPlanificadas], ['rindeEstimado', 'Rendimiento (tn/ha)', l.rindeEstimado],
                ['precioVentaEstimado', `Precio venta (${version.moneda}/tn)`, l.precioVenta.valor], ['gastosComercialesEstimados', `Gastos comerciales totales (${version.moneda})`, l.gastosComerciales.totalEstimado],
              ] as const).map(([k, nombre, antes]) => <label key={k}>{nombre}<small>Base: {antes.toLocaleString('es-AR')}</small><input type="number" step="any" min="0" placeholder="Conservar base" value={item[k] ?? ''} onChange={(e) => actualizar({ [k]: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>)}</div>
              <label>Actividad y protocolo de reemplazo<select value={item.protocoloId ?? ''} onChange={(e) => actualizar({ protocoloId: e.target.value || undefined, monedaProtocolo: undefined, insumos: [], labores: [] })}>
                <option value="">Conservar {l.protocolo.nombre ?? 'protocolo aprobado'}</option>{vm.catalogos?.protocolos.filter((p) => (!p.campoAppId || p.campoAppId === limite?.campoAppId) && (!p.zonaAppId || p.zonaAppId === limite?.zonaAppId)).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select></label>
              {item.protocoloId && <label><input type="checkbox" checked={item.monedaProtocolo === version.moneda} onChange={(e) => actualizar({ monedaProtocolo: e.target.checked ? version.moneda : undefined })} />Confirmo que los costos del protocolo elegido estan expresados en {version.moneda}.</label>}
              {vm.catalogos && protocolo && <>{(['insumos', 'labores'] as const).map((tipo) => <PartidasCambio key={`${tipo}:${item.protocoloId ?? 'base'}`} tipo={tipo} cambio={item} etapas={protocolo.etapas} catalogos={vm.catalogos!} moneda={version.moneda} onCambiar={actualizar} />)}</>}
              <Button variant="small" onClick={() => vm.editar({ ...vm.datos, items: vm.datos.items.filter((i) => i.lineaId !== l.id) })}>Quitar linea del borrador</Button>
            </section>;
          })}
          <Button disabled={!vm.datos.items.length || !vm.datos.motivo.trim()} onClick={() => void vm.evaluar()}>Evaluar impacto</Button>
          <Button variant="primary" disabled={!vm.datos.items.length || !vm.datos.motivo.trim()} onClick={() => void vm.guardar()}>Guardar borrador y evaluar</Button>
        </fieldset>
        {vm.simulacion && <ImpactoCambio valor={vm.simulacion} />}
      </>}
    </>}
  </section></div>;
}
