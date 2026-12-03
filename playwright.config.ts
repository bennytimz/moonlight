import { defineConfig } from '@playwright/test';

// Runs LOCALLY against `netlify dev` (http://localhost:8888). Start it first.
export default defineConfig({
  testDir: 'e2e',
  timeout: 12 * 60_000,
  workers: 1,
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8888',
    headless: true,
    actionTimeout: 15_000,
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
