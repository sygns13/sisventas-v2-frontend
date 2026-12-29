import { test } from '@playwright/test';
import { borrarEmpresaA, EMPRESA_A, idDe, RUC_A, sql } from './keycloak';

// La empresa sintética A existe en Keycloak (semilla de identidad) pero no en organizacion: aquí se crea y se borra.

const LOCAL = (n: number) => `01938f00-0000-7000-8000-0000000e2e0${n}`;

test('empresa A con dos establecimientos y sus usuarios', async () => {
  const usuarios = [
    { correo: 'dueno-a@a.test', rol: 'empresa-owner', todos: true, locales: [] },
    { correo: 'admin-a@a.test', rol: 'empresa-admin', todos: true, locales: [] },
    { correo: 'vend-a@a.test', rol: 'vendedor', todos: false, locales: [1, 2] },
    { correo: 'cajero-a@a.test', rol: 'cajero', todos: false, locales: [1] },
    { correo: 'reportes-a@a.test', rol: 'reportes-lectura', todos: false, locales: [] },
    { correo: 'multi@x.test', rol: 'empresa-admin', todos: false, locales: [2] },
  ];
  const filas = await Promise.all(
    usuarios.map(async ({ correo, rol, todos, locales }) => {
      const id = await idDe(correo);
      return [
        `INSERT INTO usuarios_empresa (id, tenant_id, email, nombres, apellidos, roles, todos_establecimientos, estado)
         VALUES ('${id}', '${EMPRESA_A}', '${correo}', 'E2E', 'SPA', '{${rol}}', ${todos ? 'true' : 'false'}, 'ACTIVO');`,
        ...locales.map(
          (n) =>
            `INSERT INTO usuario_establecimientos VALUES ('${EMPRESA_A}', '${id}', '${LOCAL(n)}');`,
        ),
      ].join('\n');
    }),
  );
  sql(`${borrarEmpresaA}
    INSERT INTO empresas (id, ruc, razon_social, direccion_fiscal, ubigeo, estado)
      VALUES ('${EMPRESA_A}', '${RUC_A}', 'Empresa Sintética A S.A.C.', 'Jr. E2E 1', '150101', 'ACTIVA');
    INSERT INTO modulos_empresa (tenant_id, modulo, habilitado)
      SELECT '${EMPRESA_A}', m, true
      FROM unnest('{INVENTARIO,CAJA,COMPRAS,PROMOCIONES,FACTURACION_ELECTRONICA}'::text[]) m;
    INSERT INTO establecimientos
      (id, tenant_id, nombre, codigo, codigo_sunat, es_punto_venta, es_almacen, direccion, ubigeo)
      VALUES ('${LOCAL(1)}', '${EMPRESA_A}', 'Tienda Centro', 'T001', '0001', true, true, 'Jr. E2E 1', '150101'),
             ('${LOCAL(2)}', '${EMPRESA_A}', 'Almacén Norte', 'A001', '0002', false, true, 'Jr. E2E 2', '150101');
    ${filas.join('\n')}`);
});
