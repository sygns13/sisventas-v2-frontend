import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import Aura from '@primeuix/themes/aura';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { CONFIGURACION, Configuracion } from './core/config/configuracion';

export function crearAppConfig(configuracion: Configuracion): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideZonelessChangeDetection(),
      provideRouter(routes, withComponentInputBinding()),
      { provide: CONFIGURACION, useValue: configuracion },
      // Aura es provisional: el preset propio con los tokens del diseño llega en 14-frontend T3.
      providePrimeNG({ theme: { preset: Aura }, license: configuracion.primengLicencia }),
    ],
  };
}
