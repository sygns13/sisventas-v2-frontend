import { Injectable } from '@angular/core';
import { AbstractSecurityStorage } from 'angular-auth-oidc-client';

const CLAVE = 'sv.oidc';

/**
 * Los tokens, solo en memoria (H-FE-01). state, nonce y code_verifier deben sobrevivir a la ida a Keycloak: van a
 * sessionStorage mientras hay un login en curso y se borran al volver (R565).
 */
@Injectable({ providedIn: 'root' })
export class AlmacenFlujo implements AbstractSecurityStorage {
  private readonly memoria = new Map<string, string>();

  read(clave: string): string | null {
    return this.memoria.get(clave) ?? sessionStorage.getItem(CLAVE);
  }

  write(clave: string, valor: string): void {
    this.memoria.set(clave, valor);
    const { authStateControl, authNonce, codeVerifier } = (JSON.parse(valor) ?? {}) as Record<
      string,
      unknown
    >;
    // Al renovar también hay state, pero no code_verifier: eso queda en memoria
    if (codeVerifier) {
      sessionStorage.setItem(CLAVE, JSON.stringify({ authStateControl, authNonce, codeVerifier }));
    } else {
      sessionStorage.removeItem(CLAVE);
    }
  }

  remove(clave: string): void {
    this.memoria.delete(clave);
    sessionStorage.removeItem(CLAVE);
  }

  clear(): void {
    this.memoria.clear();
    sessionStorage.removeItem(CLAVE);
  }
}
