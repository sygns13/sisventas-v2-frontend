import { Injectable, signal } from '@angular/core';

/** Empresa, usuario y establecimiento que muestra el shell. Marcadores hasta T4 (sesión y misEstablecimientos). */
@Injectable({ providedIn: 'root' })
export class ContextoShell {
  readonly empresa = signal({ razonSocial: '[RAZÓN SOCIAL]', ruc: '[RUC]' });
  readonly usuario = signal({ nombre: '[USUARIO]', rol: '[ROL]' });
  /** Con un valor, el shell muestra la franja superior. */
  readonly establecimiento = signal<string | null>(null);
}
