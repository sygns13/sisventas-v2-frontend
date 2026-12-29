// Lighthouse CI con el Chromium de Playwright, contra la imagen de compose.humo.yaml.
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const { status } = spawnSync(
  process.execPath,
  ['node_modules/@lhci/cli/src/cli.js', 'autorun', '--config=lighthouserc.json'],
  {
    stdio: 'inherit',
    env: { ...process.env, CHROME_PATH: chromium.executablePath() },
  },
);
process.exitCode = status ?? 1;
