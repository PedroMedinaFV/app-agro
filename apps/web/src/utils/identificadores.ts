let secuenciaLocal = 0;

/** IDs locales de entidades. Compatible con desarrollo por LAN sin randomUUID. */
export function crearIdentificadorLocal(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (v) => v.toString(16).padStart(2, '0')).join('');
  }
  // El control de propiedad siempre lo realiza la API; este valor no es una credencial.
  return `local-${Date.now().toString(36)}-${++secuenciaLocal}-${Math.random().toString(16).slice(2)}`;
}
