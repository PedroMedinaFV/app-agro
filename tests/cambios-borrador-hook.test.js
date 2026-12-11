const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('../apps/web/node_modules/react');
const renderer = require('../apps/mobile/node_modules/react-test-renderer');
const { act } = renderer;
global.IS_REACT_ACT_ENVIRONMENT = true;
// Solo este proceso de tests: transpila el hook real y sustituye su frontera HTTP.
require.extensions['.ts'] = (modulo, archivo) => modulo._compile(ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText, archivo);
const servicio = path.resolve(__dirname, '../apps/web/src/services/cambiosPlanificacion.ts');
let deps;
require.cache[servicio] = { id: servicio, filename: servicio, loaded: true, exports: new Proxy({}, { get: (_t, k) => (...args) => deps[k](...args) }) };
const { useBorradorCambio } = require('../apps/web/src/hooks/useBorradorCambio.ts');
const { crearIdentificadorLocal } = require('../apps/web/src/utils/identificadores.ts');
function diferida() { let resolver; const promesa = new Promise((r) => { resolver = r; }); return { promesa, resolver }; }
const contexto = (id = 'v1') => ({ version: { id }, documento: { id: 'doc', lineas: [] }, borradores: [] });
let actual;
function Harness({ token = 'token-a' }) { actual = useBorradorCambio('doc', token); return null; }
function dependencias() {
  return { leerContextoCambios: async () => contexto(), leerCatalogosCambios: async () => ({ protocolos: [], insumos: [], labores: [] }),
    simularBorradorCambio: async () => ({ simulacion: { alcance: 'lineas_modificadas' } }), persistirBorradorCambio: async () => { throw new Error('No configurado'); } };
}

test('borrador web: respuesta de una sesion anterior no sustituye datos de la nueva', async () => {
  deps = dependencias(); const anterior = diferida(); deps.leerContextoCambios = (_id, token) => token === 'token-a' ? anterior.promesa : Promise.resolve(contexto('version-b'));
  let raiz;
  try {
    await act(async () => { raiz = renderer.create(React.createElement(Harness, { token: 'token-a', key: 'a' })); });
    await act(async () => { raiz.update(React.createElement(Harness, { token: 'token-b', key: 'b' })); });
    assert.equal(actual.datos.versionBaseId, 'version-b');
    await act(async () => { anterior.resolver(contexto('version-a')); });
    assert.equal(actual.datos.versionBaseId, 'version-b'); assert.equal(actual.contexto.version.id, 'version-b');
  } finally { if (raiz) await act(async () => raiz.unmount()); }
});

test('borrador web: conserva la edicion confirmada si falla la recarga posterior al guardado', async () => {
  deps = dependencias(); let lecturas = 0; const enviados = [];
  deps.leerContextoCambios = async () => { if (++lecturas > 1) throw new Error('Fallo de recarga'); return contexto(); };
  deps.persistirBorradorCambio = async (_doc, id, datos) => { enviados.push(datos); return { borrador: { id, versionEdicion: datos.versionEdicion + 1, simulacion: { versionCalculo: 1 } } }; };
  let raiz;
  try {
    await act(async () => { raiz = renderer.create(React.createElement(Harness)); });
    await act(async () => { await actual.guardar(); });
    assert.equal(actual.identidad.versionEdicion, 1); assert.equal(actual.simulacion.versionCalculo, 1); assert.equal(actual.error, 'Fallo de recarga');
    await act(async () => { await actual.guardar(); });
    assert.deepEqual(enviados.map((e) => e.versionEdicion), [0, 1]); assert.equal(actual.identidad.versionEdicion, 2);
  } finally { if (raiz) await act(async () => raiz.unmount()); }
});

test('borrador web: modificar una propuesta invalida el impacto anterior y nuevo no reutiliza ID/edicion', async () => {
  deps = dependencias(); let raiz;
  try {
    await act(async () => { raiz = renderer.create(React.createElement(Harness)); });
    await act(async () => { await actual.evaluar(); }); assert.ok(actual.simulacion);
    await act(async () => { actual.editar({ ...actual.datos, motivo: 'Otro motivo' }); });
    assert.equal(actual.simulacion, undefined); assert.equal(actual.sucio, true);
    const id = actual.identidad.id; await act(async () => { actual.nuevo(); });
    assert.notEqual(actual.identidad.id, id); assert.equal(actual.identidad.versionEdicion, 0); assert.equal(actual.sucio, false);
  } finally { if (raiz) await act(async () => raiz.unmount()); }
});

test('borrador web: IDs funcionan en LAN sin randomUUID y evitan colisiones aun sin Web Crypto', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  const fecha = Date.now; const aleatorio = Math.random;
  try {
    let byte = 0;
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { getRandomValues: (bytes) => bytes.fill(++byte) } });
    const a = crearIdentificadorLocal(); const b = crearIdentificadorLocal();
    assert.match(a, /^[0-9a-f]{32}$/); assert.notEqual(a, b);
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    Date.now = () => 1000; Math.random = () => 0.5;
    assert.notEqual(crearIdentificadorLocal(), crearIdentificadorLocal());
  } finally { Date.now = fecha; Math.random = aleatorio; if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor); else delete globalThis.crypto; }
});
