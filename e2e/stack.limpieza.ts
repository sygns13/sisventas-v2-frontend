import { test } from '@playwright/test';
import { borrarEmpresaA, sql } from './keycloak';

test('borra la empresa A de organizacion', () => {
  sql(borrarEmpresaA);
});
