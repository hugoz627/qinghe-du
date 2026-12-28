import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4180', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true },
  webServer: { command: 'npx vite preview --port 4180 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:4180', reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
