import { Route, Routes } from '@angular/router';
import { rutasDesarrollo } from './desarrollo/rutas';
import { MENU } from './shell/menu';

interface TextosSistema {
  readonly codigo?: string;
  readonly titulo: string;
  readonly mensaje: string;
  readonly accion?: string;
}

const enConstruccion = (path: string, titulo: string, area = ''): Route => ({
  path,
  title: `${titulo} · SisVentas`,
  data: { titulo, area },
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
    accion: 'Ingresar',
  }),
  {
    path: '',
    loadComponent: () => import('./shell/shell').then((m) => m.Shell),
    children: [
      { ...enConstruccion('', 'Inicio'), pathMatch: 'full' },
      // Las pantallas (T5 a T13) se declaran aquí, antes de las rutas en construcción del menú
      ...rutasDesarrollo,
      ...MENU.flatMap(({ etiqueta, items }) =>
        items.map((item) => enConstruccion(item.ruta.slice(1), item.etiqueta, etiqueta)),
      ),
      sistema('sin-permiso', {
        codigo: '403',
        titulo: 'No tienes permiso para ver esta página',
        mensaje: 'Pide acceso al administrador de tu empresa.',
      }),
      sistema('modulo-no-habilitado', {
        titulo: 'Módulo no habilitado',
        mensaje: 'Tu empresa no tiene activo este módulo.',
      }),
      sistema('**', {
        codigo: '404',
        titulo: 'Página no encontrada',
        mensaje: 'La dirección no existe o cambió.',
      }),
    ],
  },
];
