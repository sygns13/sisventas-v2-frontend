import { Routes } from '@angular/router';

const maestros = (path: string, titulo: string) => ({
  path,
  title: `${titulo} · SisVentas`,
  data: { recurso: path },
  loadComponent: () => import('./maestros').then((m) => m.Maestros),
});

const producto = () => import('./producto').then((m) => m.PaginaProducto);

export const rutasCatalogo: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Catálogo · SisVentas',
    loadComponent: () => import('./catalogo').then((m) => m.Catalogo),
  },
  {
    path: 'productos/nuevo',
    title: 'Nuevo producto · SisVentas',
    data: { permiso: 'catalogo:editar' },
    loadComponent: producto,
  },
  { path: 'productos/:id', title: 'Producto · SisVentas', loadComponent: producto },
  maestros('categorias', 'Categorías'),
  maestros('marcas', 'Marcas'),
  maestros('presentaciones', 'Presentaciones'),
  maestros('unidades', 'Unidades de medida'),
];
