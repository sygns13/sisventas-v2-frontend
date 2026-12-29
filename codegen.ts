import type { CodegenConfig } from '@graphql-codegen/cli';

// Un X.generated.ts junto a cada X.graphql: así cada ruta diferida solo descarga sus operaciones.
// El esquema es el del supergrafo fijado en contratos.lock; una operación que no valida rompe el codegen.
const config: CodegenConfig = {
  schema: 'contratos/esquema.graphql',
  documents: 'src/app/**/*.graphql',
  generates: {
    'src/app/': {
      preset: 'near-operation-file',
      presetConfig: { extension: '.generated.ts' },
      plugins: ['typescript-operations', 'typed-document-node'],
      config: {
        useTypeImports: true,
        enumsAsTypes: true,
        strictScalars: true,
        // Importes y fechas viajan como texto: nunca number (ADR-013, ADR-012).
        scalars: {
          ID: 'string',
          Decimal: 'string',
          Date: 'string',
          DateTime: 'string',
          JSON: 'unknown',
        },
      },
    },
  },
};

export default config;
