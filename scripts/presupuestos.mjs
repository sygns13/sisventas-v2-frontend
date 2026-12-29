// FE-NF1: bundle inicial ≤ 300 KB gzip y cada ruta diferida ≤ 200 KB gzip. Los presupuestos de angular.json miden
// bytes sin comprimir, así que aquí se comprime lo que genera `npm run build` (usa su browser-stats.json).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

export const LIMITES = { inicial: 300 * 1024, diferida: 200 * 1024 };

function alcance(salidas, raices, excluidos = new Set()) {
  const vistos = new Set();
  const pendientes = [...raices];
  while (pendientes.length > 0) {
    const archivo = pendientes.pop();
    if (vistos.has(archivo) || excluidos.has(archivo) || !salidas[archivo]) continue;
    vistos.add(archivo);
    for (const i of salidas[archivo].imports) {
      if (!i.external && i.kind !== 'dynamic-import') pendientes.push(i.path);
    }
  }
  return vistos;
}

/** Grupos de descarga: el inicial y, por cada import() de la aplicación, lo que agrega a lo ya cargado. */
export function grupos(salidas, iniciales) {
  const inicial = alcance(salidas, iniciales);
  const diferidas = new Set();
  for (const { imports } of Object.values(salidas)) {
    for (const i of imports) if (!i.external && i.kind === 'dynamic-import') diferidas.add(i.path);
  }
  return [
    { nombre: 'inicial', tope: LIMITES.inicial, archivos: [...inicial] },
    ...[...diferidas]
      .filter((d) => !inicial.has(d))
      .map((d) => ({
        nombre: salidas[d].entryPoint ?? d,
        tope: LIMITES.diferida,
        archivos: [...alcance(salidas, [d], inicial)],
      })),
  ];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { outputs } = JSON.parse(await readFile('dist/frontend/browser-stats.json', 'utf8'));
  const dir = 'dist/frontend/browser';
  const html = await readFile(join(dir, 'index.html'), 'utf8');
  const iniciales = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  if (!iniciales.some((a) => outputs[a]))
    throw new Error('index.html y browser-stats.json no coinciden');
  let excedidos = 0;
  for (const { nombre, tope, archivos } of grupos(outputs, iniciales)) {
    const tamanos = await Promise.all(
      archivos.map(async (a) => gzipSync(await readFile(join(dir, a)), { level: 6 }).length),
    );
    const total = tamanos.reduce((a, b) => a + b, 0);
    if (total > tope) excedidos++;
    const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
    console.log(`${total > tope ? 'FALLA' : 'OK   '} ${kb(total)} / ${kb(tope)} gzip  ${nombre}`);
  }
  if (excedidos > 0) process.exitCode = 1;
}
