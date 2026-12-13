import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4175',
    headless: true,
    viewport: { width: 1280, height: 900 },
  },
  webServer: [
    {
      command: 'python3 ../backend/tests/captcha_browser_server.py --port 3017',
      url: 'http://127.0.0.1:3017/health',
      reuseExistingServer: false,
      timeout: 20_000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 4175 --strictPort',
      url: 'http://127.0.0.1:4175/login',
      env: { VITE_API_URL: 'http://127.0.0.1:3017' },
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
})
