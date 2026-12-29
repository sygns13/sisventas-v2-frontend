import assert from 'node:assert/strict';
import { test } from 'node:test';
import { grupos } from './presupuestos.mjs';

const salida = (imports, entryPoint) => ({ imports, entryPoint });
const estatico = (path) => ({ path, kind: 'import-statement' });
const diferido = (path) => ({ path, kind: 'dynamic-import' });

test('separa el inicial de cada ruta y no cuenta dos veces lo ya cargado', () => {
  const salidas = {
    'main.js': salida([estatico('comun.js'), diferido('ventas.js')], 'src/main.ts'),
    'comun.js': salida([]),
    'styles.css': salida([]),
    'ventas.js': salida(
      [estatico('comun.js'), estatico('tabla.js'), diferido('dialogo.js')],
      'ventas.ts',
    ),
    'tabla.js': salida([]),
    'dialogo.js': salida([estatico('tabla.js')], 'dialogo.ts'),
  };
  const resultado = Object.fromEntries(
    grupos(salidas, ['main.js', 'styles.css']).map((g) => [g.nombre, g.archivos.sort()]),
  );
  assert.deepEqual(resultado, {
    inicial: ['comun.js', 'main.js', 'styles.css'],
    'ventas.ts': ['tabla.js', 'ventas.js'],
    'dialogo.ts': ['dialogo.js', 'tabla.js'],
  });
});
