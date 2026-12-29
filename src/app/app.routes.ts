import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/inicio/inicio').then((m) => m.Inicio) },
  { path: '**', redirectTo: '' }, // La página 404 llega con el shell (14-frontend T3)
];
