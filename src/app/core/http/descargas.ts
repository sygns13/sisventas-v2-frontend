import { HttpClient } from '@angular/common/http';
import { DOCUMENT, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

/** Nombre de `Content-Disposition`: primero `filename*` (RFC 5987). */
export function nombreDeArchivo(cabecera: string | null, porDefecto: string): string {
  const extendido = /filename\*=UTF-8''([^;]+)/i.exec(cabecera ?? '')?.[1];
  if (extendido) {
    try {
      return decodeURIComponent(extendido);
    } catch {
      // Mal codificado: se usa el otro
    }
  }
  return /filename="?([^";]+)"?/i.exec(cabecera ?? '')?.[1]?.trim() ?? porDefecto;
}

/** Descarga autenticada (H-FE-07): el archivo tal como llega, sin dejar la URL en memoria. */
@Injectable({ providedIn: 'root' })
export class Descargas {
  private readonly http = inject(HttpClient);
  private readonly documento = inject(DOCUMENT);

  async guardar(url: string, porDefecto: string): Promise<void> {
    const { body, headers } = await firstValueFrom(
      this.http.get(url, { observe: 'response', responseType: 'blob' }),
    );
    const enlace = this.documento.createElement('a');
    enlace.href = URL.createObjectURL(body ?? new Blob());
    enlace.download = nombreDeArchivo(headers.get('Content-Disposition'), porDefecto);
    enlace.click();
    // Después de que el navegador empiece a leerla
    setTimeout(() => {
      URL.revokeObjectURL(enlace.href);
    });
  }
}
