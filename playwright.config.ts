// Spec: §9. Needs a seeded backend on 127.0.0.1:8088 (README "Local backend").
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4322' },
  projects: [
    { name: 'js', use: { ...devices['Desktop Chrome'] }, grepInvert: /@nojs/ },
    { name: 'nojs', use: { ...devices['Desktop Chrome'], javaScriptEnabled: false }, grep: /@nojs/ },
  ],
  webServer: {
    command: 'npm run build && node dist/server/entry.mjs',
    url: 'http://localhost:4322',
    env: { PORT: '4322', PUBLIC_ORIGIN: 'http://localhost', SOURCE_URL: 'https://example.org/source', DEMO_MODE: 'true' },
  },
});
