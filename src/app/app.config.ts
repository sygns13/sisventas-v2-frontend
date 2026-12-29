import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';
import { CONFIGURACION, Configuracion } from './core/config/configuracion';
import { PresetSisVentas } from './ui/preset';

export function crearAppConfig(configuracion: Configuracion): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideZonelessChangeDetection(),
      provideRouter(routes, withComponentInputBinding()),
      { provide: CONFIGURACION, useValue: configuracion },
      providePrimeNG({
        theme: { preset: PresetSisVentas, options: { darkModeSelector: false } },
        license: configuracion.primengLicencia,
      }),
    ],
  };
}
