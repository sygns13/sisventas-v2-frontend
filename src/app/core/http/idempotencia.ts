import { HttpInterceptorFn } from '@angular/common/http';

/**
 * UUIDv7 para `Idempotency-Key`. Una pantalla guarda la clave de cada intento del usuario y la envía otra vez si
 * reintenta tras un fallo de red; al cambiar los datos, pide otra (H-FE-04).
 */
export function nuevaClave(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const ahora = Date.now();
  for (let i = 0; i < 6; i++) bytes[i] = Math.floor(ahora / 2 ** (8 * (5 - i))) % 256;
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

/** Todo POST a /api lleva clave; la que puso la pantalla se respeta. */
export const idempotencia: HttpInterceptorFn = (peticion, siguiente) =>
  peticion.method === 'POST' &&
  peticion.url.startsWith('/api/') &&
  !peticion.headers.has('Idempotency-Key')
    ? siguiente(peticion.clone({ setHeaders: { 'Idempotency-Key': nuevaClave() } }))
    : siguiente(peticion);

/** Cabeceras de una modificación con concurrencia optimista: la versión que vio el usuario. */
export function conVersion(version: number): { readonly 'If-Match': string } {
  return { 'If-Match': `"${version}"` };
}
