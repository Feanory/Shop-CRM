import { defineConfig, devices } from '@playwright/test';
import { WEB_URL } from './stand.js';

const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: '.',
  workers: 1,
  retries: isCi ? 1 : 0,
  reporter: isCi ? [['list'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: WEB_URL,
    timezoneId: 'Europe/Kyiv',
    locale: 'uk-UA',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', testIgnore: /auth\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    // Runs last: it makes a sale today, which would change the revenue that sale-returns.spec.ts asserts.
    { name: 'auth', testMatch: /auth\.spec\.ts/, dependencies: ['chromium'], use: { ...devices['Desktop Chrome'] } },
  ],
});
