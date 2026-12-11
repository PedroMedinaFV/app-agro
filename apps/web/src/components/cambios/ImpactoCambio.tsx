import type { SimulacionCambioPlanificacion } from '@agro/tipos';
const valores = [ ['hectareasCultivo', 'Superficie de cultivo (ha)'], ['produccionEstimada', 'Produccion estimada (tn)'], ['ingresoBrutoEstimado', 'Ingreso bruto'], ['gastosComercialesEstimados', 'Gastos comerciales'], ['ingresoNetoEstimado', 'Ingreso neto'], ['costoProduccionEstimado', 'Costo productivo'], ['margenBrutoEstimado', 'Margen bruto'], ['margenPorHa', 'Margen por ha de cultivo'] ] as const;
export function ImpactoCambio({ valor }: { valor: SimulacionCambioPlanificacion }) {
  return <section><h3>Impacto del borrador ({valor.moneda})</h3><p>Solo las lineas modificadas. Los importes usan la moneda declarada en la carga inicial; son estimaciones.</p>
    <div style={{ overflowX: 'auto' }}><table><thead><tr><th>Concepto</th><th>Original aprobada</th><th>Base del borrador</th><th>Propuesta</th><th>Diferencia con base</th></tr></thead><tbody>
      {valores.map(([k, nombre]) => <tr key={k}><th>{nombre}</th>{(['original', 'vigente', 'propuesta', 'diferencia'] as const).map((col) => <td key={col}>{valor[col][k]?.toLocaleString('es-AR', { maximumFractionDigits: 2 }) ?? 'No calculable'}</td>)}</tr>)}
    </tbody></table></div>
    <details><summary>Detalle de las lineas propuestas</summary>{valor.lineas.map((f) => <section key={f.propuesta.id}>
      <h4>{f.vigente.campo.nombre} / {f.vigente.lote.nombre}</h4>
      <p>Actividad: {f.vigente.actividad.nombre} → {f.propuesta.actividad.nombre}. Protocolo: {f.vigente.protocolo.nombre} → {f.propuesta.protocolo.nombre}.</p>
      <p>Superficie: {f.vigente.hectareasPlanificadas} → {f.propuesta.hectareasPlanificadas} ha. Rendimiento: {f.vigente.rindeEstimado} → {f.propuesta.rindeEstimado} tn/ha.</p>
      <p>Costo: {f.vigente.costoProduccionEstimado.toFixed(2)} → {f.propuesta.costoProduccionEstimado.toFixed(2)} {valor.moneda}. Margen: {f.vigente.margenBrutoEstimado.toFixed(2)} → {f.propuesta.margenBrutoEstimado.toFixed(2)} {valor.moneda}.</p>
    </section>)}</details>
  </section>;
}
