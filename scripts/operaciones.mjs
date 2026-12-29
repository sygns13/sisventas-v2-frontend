// Manifiesto de operaciones persistidas (H-FE-04): operaciones/operaciones.json = { "<sha256>": "<documento>" }.
// graphql-router lo convierte a su formato en 13-graphql-lectura T5. El hash es el del documento que envía el cliente:
// sale de los *.generated.ts reales, con el __typename que agrega Apollo (lo comprueba operaciones.spec.ts).
import { createHash } from 'node:crypto';
import { glob, mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { addTypenameToDocument, print } from '@apollo/client/utilities';
import { build } from 'esbuild';

const NOMBRE = /^[A-Z][A-Za-z0-9]*_[A-Z][A-Za-z0-9]*$/;

/** @param {import('graphql').DocumentNode[]} documentos */
export function manifiesto(documentos) {
  const nombres = new Set();
  const entradas = [];
  for (const documento of documentos) {
    const operaciones = documento.definitions.filter((d) => d.kind === 'OperationDefinition');
    if (operaciones.length === 0) continue; // solo fragmentos
    if (operaciones.length > 1) throw new Error('un documento persistido lleva una sola operación');
    const [{ name, operation }] = operaciones;
    const nombre = name?.value ?? '';
    if (!NOMBRE.test(nombre)) throw new Error(`operación "${nombre}": se espera Pantalla_Accion`);
    if (operation === 'mutation') throw new Error(`${nombre}: los comandos van por REST (ADR-003)`);
    if (nombres.has(nombre)) throw new Error(`${nombre}: operación repetida`);
    nombres.add(nombre);
    const cuerpo = print(addTypenameToDocument(documento));
    entradas.push([nombre, createHash('sha256').update(cuerpo).digest('hex'), cuerpo]);
  }
  entradas.sort(([a], [b]) => (a < b ? -1 : 1));
  return Object.fromEntries(entradas.map(([, hash, cuerpo]) => [hash, cuerpo]));
}

async function documentosGenerados() {
  const modulos = await Array.fromAsync(glob('src/app/**/*.generated.ts'));
  const { outputFiles } = await build({
    stdin: {
      contents: modulos
        .sort()
        .map((m) => `export * from ${JSON.stringify('./' + m.replaceAll('\\', '/'))};`)
        .join('\n'),
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'esm',
    write: false,
  });
  const codigo = Buffer.from(outputFiles[0].contents).toString('base64');
  const exportados = await import(`data:text/javascript;base64,${codigo}`);
  return Object.values(exportados).filter((v) => v?.kind === 'Document');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const salida = JSON.stringify(manifiesto(await documentosGenerados()), null, 2) + '\n';
  await mkdir('operaciones', { recursive: true });
  await writeFile('operaciones/operaciones.json', salida);
  const total = Object.keys(
    JSON.parse(await readFile('operaciones/operaciones.json', 'utf8')),
  ).length;
  console.log(`operaciones persistidas: ${total}`);
}
