import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { APIRequestContext, expect, Page, request } from '@playwright/test';

// Ayudas de stack.spec.ts: usuarios sintéticos de ../identidad/pruebas/semilla.js, con una contraseña nueva por prueba.

const DOMINIO = process.env.SV_DOMINIO ?? 'sisventas.localhost';
export const IDP = `https://auth.${DOMINIO}`;
export const EMPRESA_A = '01938f00-0000-7000-8000-00000000e00a';
export const EMPRESA_B = '01938f00-0000-7000-8000-00000000e00b';
export const RUC_A = '20999999991';

export function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`falta ${nombre}: usa \`task e2e\``);
  return valor;
}

let admin: Promise<APIRequestContext> | undefined;

async function abrirAdmin(): Promise<APIRequestContext> {
  const anonimo = await request.newContext({ ignoreHTTPSErrors: true });
  const respuesta = await anonimo.post(`${IDP}/realms/master/protocol/openid-connect/token`, {
    form: {
      grant_type: 'password',
      client_id: 'admin-cli',
      username: variable('SV_IDP_ADMIN_USER'),
      password: variable('SV_IDP_ADMIN_PASSWORD'),
    },
  });
  expect(respuesta.status(), 'token de administración').toBe(200);
  const { access_token } = (await respuesta.json()) as { access_token: string };
  await anonimo.dispose();
  return request.newContext({
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { Authorization: `Bearer ${access_token}` },
  });
}

async function api<T>(metodo: string, ruta: string, data?: object): Promise<T | undefined> {
  admin ??= abrirAdmin(); // dura 60 s: solo se usa al preparar cada prueba
  const contexto = await admin;
  let respuesta = await contexto.fetch(`${IDP}/admin/realms/sisventas${ruta}`, {
    method: metodo,
    data,
  });
  if (respuesta.status() === 401) {
    admin = abrirAdmin();
    respuesta = await (
      await admin
    ).fetch(`${IDP}/admin/realms/sisventas${ruta}`, { method: metodo, data });
  }
  expect(respuesta.ok(), `${metodo} ${ruta}: ${respuesta.status()}`).toBe(true);
  const texto = await respuesta.text();
  return texto ? (JSON.parse(texto) as T) : undefined;
}

export async function idDe(correo: string): Promise<string> {
  const [usuario] =
    (await api<{ id: string }[]>('GET', `/users?exact=true&username=${correo}`)) ?? [];
  if (!usuario) throw new Error(`${correo} no existe: corre la semilla (task k6 -- semilla.js)`);
  return usuario.id;
}

export async function cerrarSesiones(correo: string): Promise<void> {
  await api('POST', `/users/${await idDe(correo)}/logout`);
}

/** Contraseña nueva, sin TOTP, sin bloqueo y sin sesiones. */
export async function preparar(correo: string): Promise<string> {
  const id = await idDe(correo);
  const clave = `Sv9!${randomBytes(12).toString('base64url')}`;
  await api('PUT', `/users/${id}/reset-password`, {
    type: 'password',
    value: clave,
    temporary: false,
  });
  await api('DELETE', `/attack-detection/brute-force/users/${id}`);
  const credenciales = await api<{ id: string; type: string }[]>('GET', `/users/${id}/credentials`);
  for (const { id: credencial, type } of credenciales ?? []) {
    if (type === 'otp') await api('DELETE', `/users/${id}/credentials/${credencial}`);
  }
  await api('POST', `/users/${id}/logout`);
  return clave;
}

export async function escribirClave(page: Page, correo: string, clave: string): Promise<void> {
  const usuario = page.locator('#username');
  const campoClave = page.locator('#password');
  await expect(usuario.or(campoClave).first()).toBeVisible();
  if (!(await campoClave.isVisible())) {
    await usuario.fill(correo);
    await page.locator('#kc-login').click();
  }
  await campoClave.fill(clave);
  await page.locator('#kc-login').click();
}

/** RFC 6238 como lo hace Keycloak: el texto del secreto es la clave (../identidad/pruebas/lib.js). */
function totp(secreto: string): string {
  const mensaje = Buffer.alloc(8);
  mensaje.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const h = createHmac('sha1', secreto).update(mensaje).digest();
  const inicio = (h.at(-1) ?? 0) & 0xf;
  return String((h.readUInt32BE(inicio) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

/** Primer ingreso de una cuenta con TOTP obligatorio. */
export async function configurarTotp(page: Page): Promise<void> {
  const secreto = await page.locator('input[name=totpSecret]').getAttribute('value');
  if (!secreto) throw new Error('Keycloak no pidió configurar TOTP');
  await page.locator('#totp').fill(totp(secreto));
  await page.locator('#userLabel').fill('e2e');
  await page.locator('#saveTOTPBtn').click();
}

/** SQL en una base local, como superusuario: solo datos de las empresas sintéticas A y B. */
export function sql(sentencias: string, base = 'organizacion'): string {
  const contenedor = process.env.SV_E2E_POSTGRES ?? 'sisventas-v2-postgres-1';
  const args = ['exec', '-i', contenedor, 'psql', '-U', 'postgres', '-d', base];
  return execFileSync('docker', [...args, '-v', 'ON_ERROR_STOP=1', '-qtA1'], {
    input: sentencias,
    encoding: 'utf8',
  }).trim();
}

/** Pide a Organización el snapshot de una empresa: lo que aquí se cambia por SQL no publica eventos. */
export function pedirSnapshot(empresa: string): void {
  const contenedor = process.env.SV_E2E_INVENTARIO ?? 'sisventas-v2-inventario-1';
  execFileSync('docker', ['exec', contenedor, '/inventario', 'replicas', '-tenant', empresa]);
}

export const borrarEmpresaA = ['usuario_establecimientos', 'usuarios_empresa', 'establecimientos']
  .concat('modulos_empresa')
  .map((tabla) => `DELETE FROM ${tabla} WHERE tenant_id = '${EMPRESA_A}';`)
  .concat(`DELETE FROM empresas WHERE id = '${EMPRESA_A}' AND ruc = '${RUC_A}';`)
  .join('\n');
