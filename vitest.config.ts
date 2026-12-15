import { defineConfig } from 'vitest/config';

// Unit tests only; end-to-end tests live in e2e/ and run with Playwright
// (spec §9).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
