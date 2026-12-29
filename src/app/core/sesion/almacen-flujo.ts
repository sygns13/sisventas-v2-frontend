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
    if (codeVerifier) {
      sessionStorage.setItem(CLAVE, JSON.stringify({ authStateControl, authNonce, codeVerifier }));
    } else {
      sessionStorage.removeItem(CLAVE);
    }
  }

  /** Tras el canje: sin code_verifier, el state que la librería crea al renovar queda solo en memoria. */
  terminar(): void {
    for (const [clave, valor] of this.memoria) {
      this.write(clave, JSON.stringify({ ...(JSON.parse(valor) as object), codeVerifier: null }));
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
