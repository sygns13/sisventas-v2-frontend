import { carga, token } from '../../pruebas/sesion-falsa';
import { leerClaims } from './claims';

it('lee empresa, roles y nombre con tildes', () => {
  expect(leerClaims(token(carga({ e1: ['vendedor'] })))).toEqual({
    sub: 'u1',
    nombre: 'Ana Muñoz',
    correo: 'ana@a.test',
    plataforma: false,
    empresas: ['e1'],
    roles: ['vendedor'],
    vidaMs: 600_000,
  });
});

it('sin empresa activa no hay roles, aunque el token traiga varias', () => {
  expect(leerClaims(token(carga({}))).roles).toEqual([]);
  const varias = leerClaims(token(carga({ e1: ['vendedor'], e2: ['empresa-admin'] })));
  expect(varias.empresas).toEqual(['e1', 'e2']);
  expect(varias.roles).toEqual([]);
});

it('platform-admin sale de los roles del realm', () => {
  const claims = leerClaims(token(carga({}, { roles: ['platform-admin'], name: undefined })));
  expect(claims.plataforma).toBe(true);
  expect(claims.nombre).toBe('ana@a.test');
});
