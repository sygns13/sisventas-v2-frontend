import { defineConfig } from 'orval';

// Clientes REST de los comandos (ADR-003) desde contratos/openapi. Un servicio Angular por tag.
const servicios = ['catalogo', 'clientes', 'inventario', 'organizacion', 'precios'];

export default defineConfig(
  Object.fromEntries(
    servicios.map((servicio) => [
      servicio,
      {
        input: `contratos/openapi/${servicio}.v1.yaml`,
        output: {
          target: `api/${servicio}/${servicio}.ts`,
          schemas: `api/${servicio}/modelo`,
          mode: 'tags-split' as const,
          client: 'angular' as const,
          clean: true,
          baseUrl: { getBaseUrlFromSpecification: true as const },
        },
      },
    ]),
  ),
);
