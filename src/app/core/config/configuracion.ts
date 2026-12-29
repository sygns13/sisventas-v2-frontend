import { InjectionToken } from '@angular/core';

/** Configuración pública por ambiente (FE-R3). La genera el contenedor en /config.json. */
export interface Configuracion {
  /** Emisor OIDC: URL pública del realm de Keycloak. */
  readonly idpEmisor: string;
  readonly idpClienteId: string;
  /** Clave de PrimeUI: no es secreta, pero no se publica en git. Sin ella PrimeNG muestra un aviso. */
  readonly primengLicencia?: string;
}

export const CONFIGURACION = new InjectionToken<Configuracion>('CONFIGURACION');

const PLAZO_MS = 10_000;

export async function cargarConfiguracion(
  buscar: typeof fetch = (entrada, opciones) => fetch(entrada, opciones),
): Promise<Configuracion> {
  const respuesta = await buscar('/config.json', {
    cache: 'no-store',
    signal: AbortSignal.timeout(PLAZO_MS),
  });
  if (!respuesta.ok) {
    throw new Error(`/config.json respondió ${respuesta.status}`);
  }
  return validarConfiguracion(await respuesta.json());
}

export function validarConfiguracion(datos: unknown): Configuracion {
  if (typeof datos !== 'object' || datos === null) {
    throw new Error('config.json no es un objeto');
  }
  const campos = datos as Partial<Record<keyof Configuracion, unknown>>;
  const idpEmisor = texto(campos.idpEmisor, 'idpEmisor');
  if (!idpEmisor.startsWith('https://')) {
    throw new Error('config.json: idpEmisor debe ser una URL https');
  }
  const idpClienteId = texto(campos.idpClienteId, 'idpClienteId');
  return campos.primengLicencia
    ? {
        idpEmisor,
        idpClienteId,
        primengLicencia: texto(campos.primengLicencia, 'primengLicencia'),
      }
    : { idpEmisor, idpClienteId };
}

function texto(valor: unknown, campo: string): string {
  if (typeof valor !== 'string' || valor === '') {
    throw new Error(`config.json: falta ${campo}`);
  }
  return valor;
}
