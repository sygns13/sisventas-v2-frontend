import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, Page, Route } from '@playwright/test';

// Keycloak y /graphql simulados, para probar la imagen y los componentes sin el stack (R567). El flujo real, con
// contraseña, TOTP y rotación, está en stack.spec.ts.

const OPERACIONES = JSON.parse(
  readFileSync(join(import.meta.dirname, '../operaciones/operaciones.json'), 'utf8'),
) as Record<string, string>;

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const JWK = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };

function jwt(carga: object): string {
  const parte = (valor: object) => Buffer.from(JSON.stringify(valor)).toString('base64url');
  const datos = `${parte({ alg: 'RS256', typ: 'JWT', kid: JWK.kid })}.${parte(carga)}`;
  return `${datos}.${sign('RSA-SHA256', Buffer.from(datos), privateKey).toString('base64url')}`;
}

export interface Opciones {
  /** Roles del usuario en cada empresa. */
  readonly empresas?: Readonly<Record<string, readonly string[]>>;
  readonly establecimientos?: readonly string[];
  readonly apagados?: readonly string[];
}

/** Devuelve el registro de lo que pidió el SPA. */
export async function simularIdp(contexto: BrowserContext | Page, opciones: Opciones = {}) {
  const {
    empresas = { 'Empresa Demo S.A.C.': ['empresa-owner'] },
    establecimientos = ['Tienda Centro'],
    apagados = [],
  } = opciones;
  const nombres = Object.keys(empresas);
  let activa = nombres.length === 1 ? nombres[0] : undefined;
  const nonces = new Map<string, string>();
  const registro = { autorizaciones: [] as URL[], graphql: [] as Record<string, unknown>[] };

  const tokens = (iss: string, nonce?: string) => {
    const iat = Math.floor(Date.now() / 1000);
    const comun = { iss, sub: 'u1', iat, exp: iat + 600, name: 'Ana Demo', email: 'ana@demo.test' };
    const tenant = activa
      ? { [activa]: { resource_access: { 'sisventas-api': { roles: empresas[activa] } } } }
      : {};
    return {
      access_token: jwt({ ...comun, tenant }),
      id_token: jwt({ ...comun, aud: 'sisventas-spa', azp: 'sisventas-spa', nonce }),
      refresh_token: randomUUID(),
      token_type: 'Bearer',
      expires_in: 600,
      scope: 'openid',
    };
  };

  const idp = async (ruta: Route) => {
    const url = new URL(ruta.request().url());
    const iss = `${url.origin}/realms/sisventas`;
    const oidc = `${iss}/protocol/openid-connect`;
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    const json = (cuerpo: object) => ruta.fulfill({ json: cuerpo, headers: cors });
    if (ruta.request().method() === 'OPTIONS') {
      const headers = { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type' };
      return ruta.fulfill({ status: 204, headers });
    }
    switch (url.pathname.replace('/realms/sisventas', '')) {
      case '/.well-known/openid-configuration':
        return json({
          issuer: iss,
          authorization_endpoint: `${oidc}/auth`,
          token_endpoint: `${oidc}/token`,
          jwks_uri: `${oidc}/certs`,
          end_session_endpoint: `${oidc}/logout`,
          revocation_endpoint: `${oidc}/revoke`,
        });
      case '/protocol/openid-connect/certs':
        return json({ keys: [JWK] });
      case '/account/organizations':
        return json(nombres.map((nombre) => ({ alias: nombre, name: nombre })));
      case '/protocol/openid-connect/auth': {
        registro.autorizaciones.push(url);
        const elegida = /organization:(.+)/.exec(url.searchParams.get('scope') ?? '')?.[1];
        if (elegida) activa = elegida;
        const code = randomUUID();
        nonces.set(code, url.searchParams.get('nonce') ?? '');
        const vuelta = new URL(url.searchParams.get('redirect_uri') ?? '');
        vuelta.searchParams.set('state', url.searchParams.get('state') ?? '');
        vuelta.searchParams.set('code', code);
        // Playwright no simula redirecciones: vuelve con un script
        const body = `<script>location.replace(${JSON.stringify(vuelta.href)})</script>`;
        return ruta.fulfill({ contentType: 'text/html', body });
      }
      case '/protocol/openid-connect/token': {
        const code = new URLSearchParams(ruta.request().postData() ?? '').get('code') ?? '';
        return json(tokens(iss, nonces.get(code)));
      }
      case '/protocol/openid-connect/logout':
        return ruta.fulfill({ contentType: 'text/html', body: '<h1>Sesión cerrada</h1>' });
      default:
        return json({});
    }
  };

  const graphql = (ruta: Route) => {
    if (ruta.request().method() !== 'POST') return ruta.fallback();
    const cuerpo = ruta.request().postDataJSON() as {
      query?: string;
      extensions?: { persistedQuery?: { sha256Hash: string } };
    };
    registro.graphql.push(cuerpo);
    const documento =
      cuerpo.query ?? OPERACIONES[cuerpo.extensions?.persistedQuery?.sha256Hash ?? ''];
    if (!documento) {
      const error = { message: 'x', extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' } };
      return ruta.fulfill({ json: { errors: [error] } });
    }
    const encendido = (modulo: string) => !apagados.includes(modulo);
    return ruta.fulfill({
      json: {
        data: {
          empresaActual: {
            __typename: 'Empresa',
            id: createHash('md5')
              .update(activa ?? '')
              .digest('hex'),
            ruc: '20600000001',
            razonSocial: activa,
          },
          modulos: {
            __typename: 'Modulos',
            inventario: encendido('inventario'),
            caja: encendido('caja'),
            compras: encendido('compras'),
            promociones: encendido('promociones'),
            facturacionElectronica: encendido('facturacionElectronica'),
          },
          misEstablecimientos: establecimientos.map((nombre, i) => ({
            __typename: 'Establecimiento',
            id: `l${i}`,
            nombre,
            codigo: `T00${i + 1}`,
            esPuntoVenta: true,
            esAlmacen: true,
          })),
        },
      },
    });
  };

  await contexto.route('**/realms/sisventas/**', idp);
  await contexto.route('**/graphql', graphql);
  return registro;
}
