import { Routes } from '@angular/router';

export const rutasPrecios: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Precios y promociones · SisVentas',
    loadComponent: () => import('./promociones').then((m) => m.Promociones),
  },
  {
    path: 'listas',
    title: 'Listas de precios · SisVentas',
    loadComponent: () => import('./listas').then((m) => m.Listas),
  },
  {
    path: 'listas/:id',
    title: 'Lista de precios · SisVentas',
    loadComponent: () => import('./items-lista').then((m) => m.ItemsLista),
  },
  {
    path: 'descuento',
    title: 'Descuento manual · SisVentas',
    loadComponent: () => import('./politica-descuento').then((m) => m.PoliticaDescuento),
  },
];
