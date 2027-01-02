import { computed, inject, Injectable } from '@angular/core';
import MATRIZ from '@contratos/permisos/roles.v1.json';
import { Sesion } from './sesion';

const PERMISOS: Readonly<Record<string, readonly string[]>> = MATRIZ;

const NOMBRES: Readonly<Record<string, string>> = {
  'empresa-owner': 'Propietario',
  'empresa-admin': 'Administrador',
  vendedor: 'Vendedor',
  cajero: 'Cajero',
  almacenero: 'Almacenero',
  'reportes-lectura': 'Reportes',
};

/** Permisos del usuario en la empresa activa (02-identidad §5.1). Solo para la interfaz: cada servicio autoriza. */
@Injectable({ providedIn: 'root' })
export class Permisos {
  private readonly sesion = inject(Sesion);
  private readonly roles = computed(() => this.sesion.claims()?.roles ?? []);
  private readonly concedidos = computed(
    () => new Set(this.roles().flatMap((rol) => PERMISOS[rol] ?? [])),
  );
  readonly nombresRoles = computed(() =>
    this.roles()
      .map((rol) => NOMBRES[rol] ?? rol)
      .join(', '),
  );

  /** Sin establecimientos asignados, Reportes lee todos; los demás roles, ninguno (07-inventario H-INV-11). */
  readonly leeTodos = computed(() => this.roles().includes('reportes-lectura'));

  puede(permiso: string): boolean {
    return this.concedidos().has(permiso);
  }
}
