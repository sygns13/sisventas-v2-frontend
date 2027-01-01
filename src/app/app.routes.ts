import { Route, Routes } from '@angular/router';
import { rutasDesarrollo } from './desarrollo/rutas';
import {
  Acceso,
  conAcceso,
  conSesion,
  faltaEstablecimiento,
  sinEmpresaActiva,
} from './core/guardas';
import { MENU } from './shell/menu';
import type { AccionSistema } from './shell/pagina-sistema';

interface TextosSistema {
  readonly codigo?: string;
  readonly titulo: string;
  readonly mensaje: string;
  readonly accion?: AccionSistema;
}

const enConstruccion = (path: string, titulo: string, area = '', acceso: Acceso = {}): Route => ({
  path,
  title: `${titulo} · SisVentas`,
  data: { titulo, area, ...acceso },
  loadComponent: () => import('./shell/en-construccion').then((m) => m.EnConstruccion),
});

const sistema = (path: string, textos: TextosSistema): Route => ({
  path,
  title: `${textos.titulo} · SisVentas`,
  data: textos,
  loadComponent: () => import('./shell/pagina-sistema').then((m) => m.PaginaSistema),
});

export const routes: Routes = [
  sistema('sesion-expirada', {
    titulo: 'Tu sesión expiró',
    mensaje: 'Vuelve a ingresar para continuar.',
    accion: 'ingresar',
  }),
  sistema('no-disponible', {
    titulo: 'No se pudo cargar tu empresa',
    mensaje: 'Revisa tu conexión y vuelve a intentar.',
    accion: 'reintentar',
  }),
  {
    path: 'empresa',
    title: 'Empresa · SisVentas',
    canActivate: [sinEmpresaActiva],
    loadComponent: () => import('./shell/paginas/elegir-empresa').then((m) => m.ElegirEmpresa),
  },
  {
    path: 'establecimiento',
    title: 'Establecimiento · SisVentas',
    canActivate: [faltaEstablecimiento],
    loadComponent: () =>
      import('./shell/paginas/elegir-establecimiento').then((m) => m.ElegirEstablecimiento),
  },
  {
    path: '',
    canActivate: [conSesion],
    canActivateChild: [conAcceso],
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { ...enConstruccion('', 'Inicio'), pathMatch: 'full' },
      {
        path: 'perfil',
        title: 'Tu cuenta · SisVentas',
        loadComponent: () => import('./shell/paginas/perfil').then((m) => m.Perfil),
      },
      // Las pantallas (T5 a T13) se declaran aquí, antes de las rutas en construcción del menú, cada una con su permiso
      // y módulo en `data` (Acceso)
      {
        path: 'catalogo',
        data: { permiso: 'catalogo:leer' } satisfies Acceso,
        loadChildren: () =>
          import('./features/catalogo/catalogo.routes').then((m) => m.rutasCatalogo),
      },
      {
        path: 'precios',
        data: { permiso: 'precios:leer' } satisfies Acceso,
        loadChildren: () => import('./features/precios/precios.routes').then((m) => m.rutasPrecios),
      },
      {
        path: 'clientes',
        title: 'Clientes · SisVentas',
        data: { permiso: 'clientes:leer' } satisfies Acceso,
        loadComponent: () => import('./features/clientes/clientes').then((m) => m.Clientes),
      },
      {
        path: 'inventario',
        data: { permiso: 'inventario:leer', modulo: 'inventario' } satisfies Acceso,
        loadChildren: () =>
          import('./features/inventario/inventario.routes').then((m) => m.rutasInventario),
      },
      enConstruccion('configuracion/modulos', 'Módulos', 'Configuración', {
        permiso: 'organizacion:configurar',
      }),
      ...rutasDesarrollo,
      ...MENU.flatMap(({ etiqueta, items }) =>
        items.map(({ ruta, etiqueta: titulo, permiso, modulo }) =>
          enConstruccion(ruta.slice(1), titulo, etiqueta, { permiso, modulo }),
        ),
      ),
      sistema('sin-permiso', {
        codigo: '403',
        titulo: 'No tienes permiso para ver esta página',
        mensaje: 'Pide acceso al administrador de tu empresa.',
      }),
      sistema('modulo-no-habilitado', {
        titulo: 'Módulo no habilitado',
        mensaje: 'Tu empresa no tiene activo este módulo.',
        accion: 'modulos',
      }),
      sistema('**', {
        codigo: '404',
        titulo: 'Página no encontrada',
        mensaje: 'La dirección no existe o cambió.',
      }),
    ],
  },
];
