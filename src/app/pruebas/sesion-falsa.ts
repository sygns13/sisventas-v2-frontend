import { computed, signal } from '@angular/core';
import type { Shell_ContextoQuery } from '../graphql/shell.generated';
import type { Claims } from '../core/sesion/claims';
import type { EmpresaDelUsuario, EstadoSesion, Sesion } from '../core/sesion/sesion';

/** JWT sin firma válida: el SPA solo lee su contenido. */
export function token(carga: object): string {
  const base64 = (texto: string) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(texto)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return `${base64('{"alg":"RS256"}')}.${base64(JSON.stringify(carga))}.firma`;
}

/** Contenido del access token de un usuario con esos roles en cada empresa. */
export function carga(empresas: Readonly<Record<string, readonly string[]>>, extra: object = {}) {
  return {
    sub: 'u1',
    iat: 1_000,
    exp: 1_600,
    name: 'Ana Muñoz',
    email: 'ana@a.test',
    tenant: Object.fromEntries(
      Object.entries(empresas).map(([id, roles]) => [
        id,
        { resource_access: { 'sisventas-api': { roles } } },
      ]),
    ),
    ...extra,
  };
}

export function sesionFalsa(roles: readonly string[] = ['empresa-owner']) {
  const claims = signal<Claims | null>({
    sub: 'u1',
    nombre: 'Ana Muñoz',
    correo: 'ana@a.test',
    plataforma: false,
    empresas: ['e1'],
    roles,
    vidaMs: 600_000,
  });
  const estado = signal<EstadoSesion>('activa');
  return {
    claims,
    estado,
    empresaId: computed(() => (estado() === 'activa' ? 'e1' : null)),
    empresas: signal<readonly EmpresaDelUsuario[] | null>([{ id: 'e1', nombre: 'Empresa A' }]),
    cambioExterno: signal(false),
    iniciar: vi.fn(() => Promise.resolve()),
    ingresar: vi.fn(() => new Promise<never>(() => undefined)),
    elegirEmpresa: vi.fn<Sesion['elegirEmpresa']>(() => new Promise<never>(() => undefined)),
    cargarEmpresas: vi.fn(() => Promise.resolve()),
    tokenVigente: vi.fn<Sesion['tokenVigente']>(() => Promise.resolve('t1')),
    esperarActividad: vi.fn(() => Promise.resolve()),
    renovar: vi.fn<Sesion['renovar']>(() => Promise.resolve(true)),
    salir: vi.fn(() => Promise.resolve()),
  };
}

export function contextoFalso(
  establecimientos: readonly string[] = ['Tienda Centro'],
  apagados: readonly string[] = [],
): Shell_ContextoQuery {
  const encendido = (modulo: string) => !apagados.includes(modulo);
  return {
    empresaActual: { id: 'e1', ruc: '20600000001', razonSocial: 'Empresa A S.A.C.' },
    modulos: {
      inventario: encendido('inventario'),
      caja: encendido('caja'),
      compras: encendido('compras'),
      promociones: encendido('promociones'),
      facturacionElectronica: encendido('facturacionElectronica'),
    },
    misEstablecimientos: establecimientos.map((nombre, i) => ({
      id: `l${i + 1}`,
      nombre,
      codigo: `000${i}`,
      esPuntoVenta: true,
      esAlmacen: true,
    })),
  };
}
