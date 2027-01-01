import { Routes } from '@angular/router';
import { Almacenes } from './almacenes';

export const rutasInventario: Routes = [
  {
    path: '',
    providers: [Almacenes],
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Inventario · SisVentas',
        loadComponent: () => import('./inventario').then((m) => m.Inventario),
      },
      {
        path: 'lotes',
        title: 'Lotes · SisVentas',
        loadComponent: () => import('./lotes').then((m) => m.Lotes),
      },
      {
        path: 'kardex',
        title: 'Kardex · SisVentas',
        loadComponent: () => import('./kardex').then((m) => m.Kardex),
      },
      {
        path: 'transferencias',
        title: 'Transferencias · SisVentas',
        loadComponent: () => import('./transferencias').then((m) => m.Transferencias),
      },
      {
        path: 'conteo-inicial',
        title: 'Conteo inicial · SisVentas',
        loadComponent: () => import('./conteo-inicial').then((m) => m.ConteoInicial),
      },
    ],
  },
];
