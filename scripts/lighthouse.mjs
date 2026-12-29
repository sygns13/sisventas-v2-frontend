// Lighthouse CI con el Chromium de Playwright, contra la imagen de compose.humo.yaml.
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';

// Ubuntu (AppArmor) no deja usar el sandbox de Chromium en el runner; Playwright ya lo desactiva. Solo en la CI: abre
// nada más que la imagen recién construida.
const sinSandbox = process.env.CI
  ? ['--collect.settings.chromeFlags=--headless=new --no-sandbox']
  : [];

const { status } = spawnSync(
  process.execPath,
  ['node_modules/@lhci/cli/src/cli.js', 'autorun', '--config=lighthouserc.json', ...sinSandbox],
  {
    stdio: 'inherit',
    env: { ...process.env, CHROME_PATH: chromium.executablePath() },
  },
);
process.exitCode = status ?? 1;
