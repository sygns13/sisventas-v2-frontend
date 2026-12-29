import { defineConfig, devices } from '@playwright/test';

// SV_E2E_URL: la imagen sola (compose.humo.yaml, por defecto) o el stack (https://app.sisventas.localhost).
const enCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: enCI,
  retries: 0,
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
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
});
