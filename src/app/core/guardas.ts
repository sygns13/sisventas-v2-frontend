import { inject } from '@angular/core';
import { CanActivateChildFn, CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { Contexto, Modulo } from './contexto/contexto';
import { Permisos } from './sesion/permisos';
import { Sesion } from './sesion/sesion';

/** Lo que exige una ruta, en su `data`. Sin permiso, basta con tener sesión. */
export interface Acceso {
  readonly permiso?: string;
  readonly modulo?: Modulo;
}

/** Muestra `ruta` y deja en la barra de direcciones la URL pedida. */
function mostrar(ruta: string, pedida: string): RedirectCommand {
  return new RedirectCommand(inject(Router).parseUrl(ruta), { browserUrl: pedida });
}

/** Sesión, empresa y establecimiento elegidos (H-FE-01). */
export const conSesion: CanActivateFn = async (_ruta, { url }) => {
  const sesion = inject(Sesion);
  const contexto = inject(Contexto);
  const noDisponible = mostrar('/no-disponible', url);
  const elegirEstablecimiento = mostrar('/establecimiento', url);
  const estado = sesion.estado();
  if (estado === 'sin-sesion') return sesion.ingresar(url);
  if (estado !== 'activa') return mostrar('/empresa', url);
  try {
    await contexto.cargar();
  } catch {
    return noDisponible;
  }
  return contexto.faltaElegir() ? elegirEstablecimiento : true;
};

/** Los selectores solo se muestran cuando falta elegir; abiertos a mano, llevan a Inicio. */
export const sinEmpresaActiva: CanActivateFn = () =>
  inject(Sesion).estado() !== 'activa' || inject(Router).parseUrl('/');
export const faltaEstablecimiento: CanActivateFn = () =>
  inject(Contexto).faltaElegir() || inject(Router).parseUrl('/');

/** Permiso y módulo de cada ruta (H-FE-02): 403 o "Módulo no habilitado". */
export const conAcceso: CanActivateChildFn = ({ data }, { url }) => {
  const { permiso, modulo } = data as Acceso;
  if (permiso && !inject(Permisos).puede(permiso)) return mostrar('/sin-permiso', url);
  if (modulo && !inject(Contexto).tieneModulo(modulo)) return mostrar('/modulo-no-habilitado', url);
  return true;
};
