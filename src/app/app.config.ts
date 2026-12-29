import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { AbstractSecurityStorage, LogLevel, provideAuth } from 'angular-auth-oidc-client';
import { provideApollo } from 'apollo-angular';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { CONFIGURACION, Configuracion } from './core/config/configuracion';
import { opcionesApollo } from './core/graphql/apollo';
import { autorizacion } from './core/http/autorizacion';
import { problemas } from './core/http/errores';
import { idempotencia } from './core/http/idempotencia';
import { AlmacenFlujo } from './core/sesion/almacen-flujo';
import { Sesion } from './core/sesion/sesion';
import { PresetSisVentas } from './ui/preset';

export function crearAppConfig(configuracion: Configuracion): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideZonelessChangeDetection(),
      provideRouter(routes, withComponentInputBinding()),
      { provide: CONFIGURACION, useValue: configuracion },
      // problemas, primero: ve el error después del reintento por 401; idempotencia, antes del reintento: misma clave
      provideHttpClient(withInterceptors([problemas, idempotencia, autorizacion])),
      provideApollo(opcionesApollo),
      provideAuth({
        config: {
          authority: configuracion.idpEmisor,
          clientId: configuracion.idpClienteId,
          redirectUrl: `${location.origin}/`,
          postLogoutRedirectUri: `${location.origin}/`,
          scope: 'openid',
          responseType: 'code',
          useRefreshToken: true,
          silentRenew: false, // renueva Sesion: una a la vez y solo con actividad
          ignoreNonceAfterRefresh: true,
          triggerRefreshWhenIdTokenExpired: false,
          disableIatOffsetValidation: true, // PC con la hora corrida: la vigencia la comprueba el servidor
          disableRefreshTokenOfflineAccessScopeWarning: true,
          autoUserInfo: false,
          triggerAuthorizationResultEvent: true, // la ruta de vuelta la pone Sesion
          logLevel: LogLevel.None, // nada de OIDC en la consola (D10)
        },
      }),
      { provide: AbstractSecurityStorage, useExisting: AlmacenFlujo },
      provideAppInitializer(() => inject(Sesion).iniciar()),
      providePrimeNG({
        theme: { preset: PresetSisVentas, options: { darkModeSelector: false } },
        license: configuracion.primengLicencia,
      }),
    ],
  };
}
