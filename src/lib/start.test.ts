// Spec: UQ-08 (UI-AC31) – the start script refuses an invalid configuration.
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const run = (env: Record<string, string>) =>
  spawnSync(process.execPath, ['scripts/start.mjs'], { env: { PATH: process.env.PATH ?? '', ...env }, encoding: 'utf8', timeout: 10_000 });

describe('UI-AC31 start script', () => {
  it('exits 1 without PUBLIC_ORIGIN', () => {
    const r = run({ SOURCE_URL: 'https://example.org/src' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/PUBLIC_ORIGIN/);
  });
  it('exits 1 without SOURCE_URL in production', () => {
    const r = run({ PUBLIC_ORIGIN: 'https://vereine.example' });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/SOURCE_URL/);
  });
});
