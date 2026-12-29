import { Routes } from '@angular/router';

export const rutasDesarrollo: Routes = [
  {
    path: '_ui',
    title: 'Componentes · SisVentas',
    loadComponent: () => import('./catalogo-ui').then((m) => m.CatalogoUi),
  },
];
