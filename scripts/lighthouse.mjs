// Lighthouse CI con el Chromium de Playwright, contra la imagen de compose.humo.yaml. El Catálogo necesita sesión y datos:
// un servidor local reenvía a la imagen y responde /graphql, y otro hace de Keycloak (e2e/idp-simulado.ts, R567).
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createServer as createServerHttps } from 'node:https';
import { text } from 'node:stream/consumers';
import { chromium } from '@playwright/test';
import { crearSimulador } from '../e2e/idp-simulado.ts';

const IMAGEN = 58080;
const APP = 58081;
const EMISOR = 'auth.sisventas.localhost'; // el de compose.humo.yaml
const DIR = 'tmp/lighthouse';

mkdirSync(DIR, { recursive: true });
const certificado = ['-keyout', `${DIR}/idp.key`, '-out', `${DIR}/idp.pem`];
execFileSync(
  'openssl',
  ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', `/CN=${EMISOR}`].concat(
    certificado,
  ),
  { stdio: 'ignore' },
);

const { idp, graphql } = crearSimulador();

/** @param {(peticion: import('../e2e/idp-simulado.ts').Peticion) => unknown} atender */
const responder = (atender, origen) => async (entrada, salida) => {
  const peticion = {
    metodo: entrada.method,
    url: `${origen}${entrada.url}`,
    cuerpo: await text(entrada),
  };
  const { status, headers, body } = await atender(peticion);
  salida.writeHead(status, headers).end(body);
};
const porGraphql = responder(graphql, `http://127.0.0.1:${APP}`);
const app = createServer((entrada, salida) => {
  if (entrada.url === '/graphql') return porGraphql(entrada, salida);
  const { method, url: path, headers } = entrada;
  const reenvio = request({ port: IMAGEN, host: '127.0.0.1', method, path, headers }, (r) => {
    salida.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(salida);
  });
  reenvio.on('error', () => salida.writeHead(502).end());
  entrada.pipe(reenvio);
});
const keycloak = createServerHttps(
  { key: readFileSync(`${DIR}/idp.key`), cert: readFileSync(`${DIR}/idp.pem`) },
  responder(idp, `https://${EMISOR}`),
);

/** @param {number} puerto el de Keycloak, elegido por el sistema */
const banderas = (puerto) => [
  `--host-resolver-rules=MAP ${EMISOR} 127.0.0.1:${puerto}`,
  '--ignore-certificate-errors',
  // Ubuntu (AppArmor) no deja usar el sandbox de Chromium en el runner; Playwright ya lo desactiva. Solo en la CI: abre
  // nada más que la imagen recién construida.
  ...(process.env.CI ? ['--no-sandbox'] : []),
];

/** Sin esto, una página de error rápida pasaría por un Catálogo rápido. */
async function comprobarCatalogo(args) {
  const navegador = await chromium.launch({ args });
  try {
    const pagina = await navegador.newPage();
    await pagina.goto(`http://127.0.0.1:${APP}/catalogo`);
    await pagina.getByRole('button', { name: 'Papel bond' }).waitFor({ timeout: 15_000 });
  } finally {
    await navegador.close();
  }
}

const escuchar = (servidor, puerto) =>
  new Promise((listo, fallo) => servidor.once('error', fallo).listen(puerto, '127.0.0.1', listo));

try {
  await Promise.all([escuchar(app, APP), escuchar(keycloak, 0)]);
  const args = banderas(keycloak.address().port);
  await comprobarCatalogo(args);
  const flags = ['--headless=new', ...args].map((b) => b.replace(/=(.* .*)$/, '="$1"'));
  // Sin spawnSync: bloquearía a los dos servidores
  const lhci = spawn(
    process.execPath,
    [
      'node_modules/@lhci/cli/src/cli.js',
      'autorun',
      '--config=lighthouserc.json',
      `--collect.settings.chromeFlags=${flags.join(' ')}`,
    ],
    { stdio: 'inherit', env: { ...process.env, CHROME_PATH: chromium.executablePath() } },
  );
  process.exitCode = await new Promise((listo) =>
    lhci.once('close', (codigo) => listo(codigo ?? 1)),
  );
} finally {
  app.close();
  keycloak.close();
}
