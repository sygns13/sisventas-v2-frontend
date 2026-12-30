import { of, throwError } from 'rxjs';
import { CategoriasService } from '@api/catalogo/categorias/categorias.service';
import { UnidadesMedidaService } from '@api/catalogo/unidades-medida/unidades-medida.service';
import { ErrorApi } from '../../core/http/errores';
import { abrirPantalla } from '../../pruebas/pantalla-falsa';
import { Maestros } from './maestros';

const categoria = { id: 'c1', nombre: 'Papelería', activo: true, version: 7 };
const api = {
  crearCategoria: vi.fn(),
  modificarCategoria: vi.fn(),
  activarCategoria: vi.fn(),
  desactivarCategoria: vi.fn(),
  crearUnidadMedida: vi.fn(),
};
const pagina = (items: object[]) => ({ maestros: { total: items.length, items } });

const abrir = (recurso: string, permisos?: string[]) =>
  abrirPantalla(Maestros, {
    datos: {
      Catalogo_Categorias: pagina([categoria]),
      Catalogo_Unidades: pagina([]),
      Catalogo_UnidadesSunat: { unidadesSunat: [{ codigo: 'BX', descripcion: 'Caja' }] },
    },
    servicios: [
      { provide: CategoriasService, useValue: api },
      { provide: UnidadesMedidaService, useValue: api },
    ],
    entradas: { recurso },
    ...(permisos && { permisos }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  for (const comando of Object.values(api)) comando.mockReturnValue(of({}));
});

it('crea una categoría y vuelve a leer la tabla', async () => {
  const p = await abrir('categorias');
  await p.pulsar('Nueva categoría');
  await p.pulsar('Guardar');
  expect(api.crearCategoria).not.toHaveBeenCalled(); // sin nombre
  await p.escribir('Nombre', ' Archivo ');
  const lecturas = p.consultas.mock.calls.length;
  await p.pulsar('Guardar');
  expect(api.crearCategoria.mock.calls[0]?.[0]).toEqual({ nombre: 'Archivo' });
  expect(p.consultas.mock.calls.length).toBe(lecturas + 1);
});

it('edita con su versión; si otro la cambió, cierra el diálogo y avisa', async () => {
  const p = await abrir('categorias');
  await p.pulsar('Papelería');
  api.modificarCategoria.mockReturnValueOnce(
    throwError(() => new ErrorApi({ title: 'x', status: 412 })),
  );
  await p.pulsar('Guardar');
  expect(JSON.stringify(api.modificarCategoria.mock.calls[0])).toContain('7');
  expect(p.raiz.querySelector('[role=alert]')?.textContent).toContain('Otro usuario');
});

it('no se desactiva lo que está en uso: muestra el motivo del servicio', async () => {
  const p = await abrir('categorias');
  api.desactivarCategoria.mockReturnValueOnce(
    throwError(() => new ErrorApi({ title: 'En uso', detail: '3 productos', status: 422 })),
  );
  await p.pulsar('Desactivar Papelería');
  expect(p.raiz.querySelector('[role=alert]')?.textContent).toContain('3 productos');
});

it('una unidad lleva además su código SUNAT y su factor', async () => {
  const p = await abrir('unidades');
  await p.pulsar('Nueva unidad');
  await p.escribir('Nombre', 'Caja');
  await p.escribir('Abreviatura', 'cja');
  await p.escribir('Código SUNAT', 'BX');
  await p.escribir('Factor sugerido', '12');
  await p.pulsar('Guardar');
  expect(api.crearUnidadMedida.mock.calls[0]?.[0]).toEqual({
    nombre: 'Caja',
    abreviatura: 'cja',
    codigoSunat: 'BX',
    factorSugerido: '12',
  });
});

it('sin permiso, solo se consulta', async () => {
  const p = await abrir('categorias', []);
  expect(p.raiz.textContent).toContain('Papelería');
  await expect(p.pulsar('Nueva categoría')).rejects.toThrow();
  await expect(p.pulsar('Desactivar Papelería')).rejects.toThrow();
});
