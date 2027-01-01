import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext, Page, Route } from '@playwright/test';
import { buildSchema, graphql as ejecutar } from 'graphql';
import { RAIZ } from './datos-simulados.ts';

// Keycloak y /graphql simulados, para probar la imagen y los componentes sin el stack (R567): en Playwright, con
// simularIdp(); en scripts/lighthouse.mjs, con crearSimulador() detrás de un servidor. El flujo real, con contraseña, TOTP
// y rotación, está en stack.spec.ts.

const OPERACIONES = JSON.parse(
  readFileSync(join(import.meta.dirname, '../operaciones/operaciones.json'), 'utf8'),
) as Record<string, string>;

const ESQUEMA = buildSchema(
  readFileSync(join(import.meta.dirname, '../contratos/esquema.graphql'), 'utf8'),
);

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
  /** Los que la empresa tiene y el usuario no; `activo` no indicado = true. */
  readonly otros?: readonly { readonly nombre: string; readonly activo?: boolean }[];
  readonly apagados?: readonly string[];
  readonly estadoInventario?: 'ACTIVO' | 'INICIALIZANDO';
}

export interface Peticion {
  readonly metodo: string;
  readonly url: string;
  readonly cuerpo: string;
}
export interface Respuesta {
  readonly status: number;
  readonly headers: Record<string, string>;
  readonly body: string;
}

/** Atiende /realms/sisventas y /graphql, y registra lo que pidió el SPA. */
export function crearSimulador(opciones: Opciones = {}) {
  const {
    empresas = { 'Empresa Demo S.A.C.': ['empresa-owner'] },
    establecimientos = ['Tienda Centro'],
    otros = [],
    apagados = [],
    estadoInventario = 'ACTIVO',
  } = opciones;
  const nombres = Object.keys(empresas);
  let activa = nombres.length === 1 ? nombres[0] : undefined;
  const nonces = new Map<string, string>();
  const registro = { autorizaciones: [] as URL[], graphql: [] as Record<string, unknown>[] };
  const responder = (tipo: string, body: string, headers = {}, status = 200): Respuesta => ({
    status,
    headers: { 'Content-Type': tipo, ...headers },
    body,
  });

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

  const idp = (peticion: Peticion): Respuesta => {
    const url = new URL(peticion.url);
    const iss = `${url.origin}/realms/sisventas`;
    const oidc = `${iss}/protocol/openid-connect`;
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    const json = (cuerpo: object) => responder('application/json', JSON.stringify(cuerpo), cors);
    const html = (cuerpo: string) => responder('text/html; charset=utf-8', cuerpo);
    if (peticion.metodo === 'OPTIONS') {
      const headers = { ...cors, 'Access-Control-Allow-Headers': 'authorization,content-type' };
      return responder('text/plain', '', headers, 204);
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
        return html(`<script>location.replace(${JSON.stringify(vuelta.href)})</script>`);
      }
      case '/protocol/openid-connect/token': {
        const code = new URLSearchParams(peticion.cuerpo).get('code') ?? '';
        return json(tokens(iss, nonces.get(code)));
      }
      case '/protocol/openid-connect/logout':
        return html('<h1>Sesión cerrada</h1>');
      default:
        return json({});
    }
  };

  const encendido = (modulo: string) => !apagados.includes(modulo);
  const raiz = {
    ...RAIZ,
    empresaActual: () => ({
      id: createHash('md5')
        .update(activa ?? '')
        .digest('hex'),
      ruc: '20600000001',
      razonSocial: activa,
    }),
    modulos: {
      inventario: encendido('inventario'),
      caja: encendido('caja'),
      compras: encendido('compras'),
      promociones: encendido('promociones'),
      facturacionElectronica: encendido('facturacionElectronica'),
    },
    estadoInventario,
    conteoInicial: estadoInventario === 'INICIALIZANDO' ? RAIZ.conteoInicial : null,
    establecimientos: [...establecimientos.map((nombre) => ({ nombre })), ...otros].map(
      (local, i) => ({ activo: true, ...local, id: `l${i}` }),
    ),
    misEstablecimientos: establecimientos.map((nombre, i) => ({
      id: `l${i}`,
      nombre,
      codigo: `T00${i + 1}`,
      esPuntoVenta: true,
      esAlmacen: true,
    })),
  };

  const graphql = async ({ cuerpo }: Peticion): Promise<Respuesta> => {
    const peticion = JSON.parse(cuerpo) as {
      query?: string;
      variables?: Record<string, unknown>;
      extensions?: { persistedQuery?: { sha256Hash: string } };
    };
    registro.graphql.push(peticion);
    const source =
      peticion.query ?? OPERACIONES[peticion.extensions?.persistedQuery?.sha256Hash ?? ''];
    const resultado = source
      ? await ejecutar({
          schema: ESQUEMA,
          source,
          rootValue: raiz,
          variableValues: peticion.variables,
        })
      : { errors: [{ message: 'x', extensions: { code: 'PERSISTED_QUERY_NOT_FOUND' } }] };
    return responder('application/json', JSON.stringify(resultado));
  };

  return { registro, idp, graphql };
}

/** Devuelve el registro de lo que pidió el SPA. */
export async function simularIdp(contexto: BrowserContext | Page, opciones: Opciones = {}) {
  const { registro, idp, graphql } = crearSimulador(opciones);
  const leer = (ruta: Route): Peticion => ({
    metodo: ruta.request().method(),
    url: ruta.request().url(),
    cuerpo: ruta.request().postData() ?? '',
  });
  await contexto.route('**/realms/sisventas/**', (ruta) => ruta.fulfill(idp(leer(ruta))));
  await contexto.route('**/graphql', async (ruta) => {
    if (ruta.request().method() !== 'POST') return ruta.fallback();
    return ruta.fulfill(await graphql(leer(ruta)));
  });
  return registro;
}
