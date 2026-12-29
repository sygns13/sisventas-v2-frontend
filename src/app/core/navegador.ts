import { DOCUMENT, inject, Injectable } from '@angular/core';

const RECARGA = 'sv.recarga';
const PAUSA_MS = 60_000;

/** Cargas de página completas: descartan todo lo que hay en memoria (tokens y caché de la empresa). */
@Injectable({ providedIn: 'root' })
export class Navegador {
  private readonly ubicacion = inject(DOCUMENT).location;

  ir(url: string): void {
    this.ubicacion.assign(url);
  }

  recargar(): void {
    this.ubicacion.reload();
  }

  /** El router no conoce una operación: este SPA es de otra versión (R532). Como máximo una recarga por minuto. */
  recargarPorVersion(): void {
    if (Date.now() - Number(sessionStorage.getItem(RECARGA)) < PAUSA_MS) return;
    sessionStorage.setItem(RECARGA, String(Date.now()));
    this.recargar();
  }
}
