import { signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { atenderRechazo, ErrorApi, Rechazo } from './errores';
import { nuevaClave } from './idempotencia';

/** Estado de los comandos de una pantalla: uno a la vez, con su rechazo para `sv-resumen-problema`. */
export class Comando {
  private readonly enCurso = signal(false);
  readonly ocupado = this.enCurso.asReadonly();
  readonly rechazo = signal<Rechazo | null>(null);

  /** Devuelve si terminó bien. Con otro en curso no hace nada. */
  async ejecutar(
    accion: () => Promise<unknown>,
    opciones: Parameters<typeof atenderRechazo>[1] = {},
  ): Promise<boolean> {
    if (this.enCurso()) return false;
    this.enCurso.set(true);
    this.rechazo.set(null);
    try {
      await accion();
      return true;
    } catch (error) {
      this.rechazo.set(atenderRechazo(error, opciones));
      return false;
    } finally {
      this.enCurso.set(false);
    }
  }
}

/**
 * Un alta que el usuario puede reintentar: tras un fallo de red o un 5xx, los mismos datos llevan la misma
 * `Idempotency-Key`. Con otros datos, o si el servicio ya respondió, una nueva.
 */
export class Intento {
  private previo: { readonly cuerpo: string; readonly clave: string } | null = null;

  async enviar<C, T>(
    cuerpo: C,
    comando: (cuerpo: C, opciones: { readonly headers: Record<string, string> }) => Observable<T>,
  ): Promise<T> {
    const texto = JSON.stringify(cuerpo);
    if (this.previo?.cuerpo !== texto) this.previo = { cuerpo: texto, clave: nuevaClave() };
    const headers = { 'Idempotency-Key': this.previo.clave };
    try {
      const respuesta = await firstValueFrom(comando(cuerpo, { headers }));
      this.previo = null;
      return respuesta;
    } catch (error) {
      const estado = error instanceof ErrorApi ? (error.problema.status ?? 0) : 0;
      // 409: la petición original sigue en curso
      if (estado >= 400 && estado < 500 && estado !== 409) this.previo = null;
      throw error;
    }
  }
}
