import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './browser',
  timeout: 30_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // System Chrome: preinstalled on GitHub's ubuntu runners, so CI downloads no browser.
  // Set WEBCVT_CHROME to the path of another Chromium build to test with that instead.
  use: {
    baseURL: 'http://localhost:4174',
    ...(process.env.WEBCVT_CHROME
      ? { launchOptions: { executablePath: process.env.WEBCVT_CHROME } }
      : { channel: 'chrome' }),
  },
  webServer: {
    command:
      'vite build --config browser/vite.config.ts && vite preview --config browser/vite.config.ts',
    url: 'http://localhost:4174',
    timeout: 120_000,
  },
});
