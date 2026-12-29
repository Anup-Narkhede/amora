import { defineConfig, devices } from '@playwright/test';
import { testEnv } from './env';

// A second server on its own port and database, so tests never touch the data you are working with.
const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;
Object.assign(process.env, testEnv());

export default defineConfig({
  testDir: './flows',
  globalSetup: './reset-limits.ts',
  outputDir: './test-results',
  // `next dev` compiles each page on first visit, so allow for a slow first load.
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  workers: 6,
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    timezoneId: 'Asia/Kolkata',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    cwd: '../apps/web',
    url: `${baseURL}/login`,
    env: { ...testEnv(), NEXT_DIST_DIR: '.next-test' },
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
