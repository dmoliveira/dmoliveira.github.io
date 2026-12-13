import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 20_000,
  use: {
    baseURL: 'http://127.0.0.1:4371',
    channel: process.env.CHROME_CHANNEL,
  },
  webServer: {
    command: 'npm run preview -- --ignore-lock --host 127.0.0.1 --port 4371',
    url: 'http://127.0.0.1:4371',
    timeout: 30_000,
  },
});
