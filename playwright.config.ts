import { defineConfig, devices } from '@playwright/test';

// Proyecto app. SV_E2E_URL: la imagen sola (compose.humo.yaml, por defecto) o el stack (https://app.sisventas.localhost).
// Proyecto stack: login real y datos reales (`task e2e`).
// Proyecto ui: los componentes de /_ui, servidos desde el build de desarrollo (`npm run build:ui`), sin la imagen; por https, que
// crypto.subtle exige.
const enCI = Boolean(process.env.CI);
const chromium = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: enCI,
  retries: 0,
  // Capturas solo de Linux: las fuentes se dibujan distinto en cada sistema (en Windows, `task visual`)
  ignoreSnapshots: process.platform !== 'linux',
  snapshotPathTemplate: '{testDir}/capturas/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } }, // FE-NF4
  reporter: enCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.SV_E2E_URL ?? 'http://127.0.0.1:58080',
    // CA local de mkcert: Chromium de Playwright no usa el almacén del sistema
    ignoreHTTPSErrors: true,
    locale: 'es-PE',
    timezoneId: 'America/Lima',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'app', testMatch: 'humo.spec.ts', use: chromium },
    // Keycloak, router y organizacion reales; los datos se crean antes y se borran después
    { name: 'datos', testMatch: 'stack.datos.ts', teardown: 'limpieza' },
    { name: 'limpieza', testMatch: 'stack.limpieza.ts' },
    { name: 'stack', testMatch: 'stack.spec.ts', dependencies: ['datos'], use: chromium },
    // Empresa B con Inventario encendido: después de `stack`, que comprueba que lo tiene apagado (ver Taskfile)
    { name: 'inventario', testMatch: 'stack.inventario.ts', use: chromium },
    {
      name: 'ui',
      testMatch: ['ui.spec.ts', 'pantallas.spec.ts'],
      use: { ...chromium, baseURL: 'https://ui.test' },
      // Más estricto que FE-NF4: el color de un borde cambia menos del 1 % de los píxeles
      expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001 } },
    },
  ],
});
