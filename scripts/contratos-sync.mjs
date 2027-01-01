// Contratos fijados por tag de `contratos`: OpenAPI, matriz de permisos y esquema del supergrafo, con su SHA-256 en
// contratos.lock.
//   npm run contratos:sync -- v0.2.0   baja esa versión
//   npm run contratos:verificar        comprueba los archivos contra contratos.lock (sin red)
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const REPO = 'sygns13/sisventas-v2-contratos';
const SERVICIOS = ['catalogo', 'clientes', 'inventario', 'organizacion', 'precios'];
const PERMISOS = 'permisos/roles.v1.json';
const LOCK = 'contratos.lock';
const sha256 = (datos) => createHash('sha256').update(datos).digest('hex');

async function bajar(url) {
  const respuesta = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!respuesta.ok) throw new Error(`${url}: ${respuesta.status}`);
  return respuesta.text();
}

async function sincronizar(version) {
  const release = `https://github.com/${REPO}/releases/download/${version}`;
  const crudo = `https://raw.githubusercontent.com/${REPO}/${version}`;
  const [supergrafo, suma, permisos, ...openapi] = await Promise.all([
    bajar(`${release}/supergrafo.json`),
    bajar(`${release}/supergrafo.json.sha256`),
    bajar(`${crudo}/${PERMISOS}`),
    ...SERVICIOS.map((s) => bajar(`${crudo}/openapi/${s}.v1.yaml`)),
  ]);
  if (sha256(supergrafo) !== suma.trim().split(/\s+/)[0]) {
    throw new Error('supergrafo.json no coincide con su SHA-256');
  }
  const archivos = {
    'contratos/esquema.graphql': JSON.parse(supergrafo).engineConfig.graphqlSchema.trimEnd() + '\n',
    [`contratos/${PERMISOS}`]: permisos.replaceAll('\r\n', '\n'),
    ...Object.fromEntries(
      SERVICIOS.map((s, i) => [
        `contratos/openapi/${s}.v1.yaml`,
        openapi[i].replaceAll('\r\n', '\n'),
      ]),
    ),
  };
  await mkdir('contratos/openapi', { recursive: true });
  await mkdir('contratos/permisos', { recursive: true });
  const lineas = [`version=${version}`];
  for (const [ruta, texto] of Object.entries(archivos)) {
    await writeFile(ruta, texto);
    lineas.push(`${ruta}=${sha256(texto)}`);
  }
  await writeFile(LOCK, lineas.join('\n') + '\n');
  console.log(`contratos ${version}: ${Object.keys(archivos).length} archivos`);
}

async function verificar() {
  const [version, ...archivos] = (await readFile(LOCK, 'utf8')).trim().split('\n');
  for (const linea of archivos) {
    const [ruta, suma] = linea.split('=');
    if (sha256(await readFile(ruta)) !== suma) throw new Error(`${ruta} no coincide con ${LOCK}`);
  }
  console.log(`contratos (${version}): ${archivos.length} archivos sin cambios`);
}

const argumento = process.argv[2];
if (argumento === '--verificar') await verificar();
else if (/^v\d+\.\d+\.\d+$/.test(argumento ?? '')) await sincronizar(argumento);
else throw new Error('Uso: npm run contratos:sync -- vX.Y.Z');
