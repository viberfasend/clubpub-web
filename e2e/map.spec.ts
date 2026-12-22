// Acceptance tests for the map island (spec §8, UI-AC14, UI-AC10 map).
// Needs a seeded backend on 127.0.0.1:8088 serving /map.geojson.
import { expect, test } from '@playwright/test';

// `npm start` has no reverse proxy, which serves /map.geojson in production
// (docs/deploy.md). Stand in for it.
test.beforeEach(async ({ page }) => {
  await page.route('**/map.geojson*', async (route) => {
    const { search } = new URL(route.request().url());
    await route.fulfill({ response: await route.fetch({ url: `http://127.0.0.1:8088/map.geojson${search}` }) });
  });
});

test('UI-AC14 map island renders on the start page with JS', async ({ page }) => {
  await page.goto('/');
  const map = page.locator('[data-map-island]');
  await expect(map).toBeVisible();
  // Wait for the map to initialize (map-ready class is added after load)
  await expect(map).toHaveClass(/map-ready/, { timeout: 15000 });
  // The MapLibre canvas should be visible
  await expect(map.locator('.maplibregl-canvas')).toBeVisible();
});

test('UI-AC14 map island renders on the event list with JS', async ({ page }) => {
  await page.goto('/termine');
  const map = page.locator('[data-map-island]');
  await expect(map).toBeVisible();
  await expect(map).toHaveClass(/map-ready/, { timeout: 15000 });
  await expect(map.locator('.maplibregl-canvas')).toBeVisible();
});

test('UI-AC14 map respects the active filter in the data URL', async ({ page }) => {
  await page.goto('/termine?category=church');
  const map = page.locator('[data-map-island]');
  await expect(map).toHaveAttribute('data-data-url', /category=church/);
});

test('UI-AC14 map shows a no-JS fallback note @nojs', async ({ page }) => {
  await page.goto('/');
  const fallback = page.locator('[data-map-fallback]');
  await expect(fallback).toBeVisible();
  await expect(fallback).toContainText('JavaScript');
  // The map canvas should NOT be visible without JS
  await expect(page.locator('.maplibregl-canvas')).not.toBeVisible();
});

test('UI-AC10 map makes no external requests', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== 'http://localhost:4322') {
      external.push(r.url());
    }
  });
  await page.goto('/');
  // Wait for the map to fully load
  await expect(page.locator('[data-map-island]')).toHaveClass(/map-ready/, { timeout: 15000 });
  // Give any lingering requests a moment
  await page.waitForTimeout(2000);
  expect(external).toEqual([]);
});

test('UI-AC22 map picker renders on the profile page', async ({ page }) => {
  // Login first
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill('chor@example.org');
  await page.getByLabel('Passwort', { exact: true }).fill('demo-password-123');
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/\/verwaltung/);

  await page.goto('/verwaltung/profil');
  // The picker sits in a collapsed section while no coordinates are set.
  await page.getByText('Koordinaten (optional)').click();
  const picker = page.locator('[data-map-picker]');
  await expect(picker).toBeVisible();
  await expect(picker).toHaveClass(/map-ready/, { timeout: 15000 });
  await expect(picker.locator('.maplibregl-canvas')).toBeVisible();
});

test('UI-AC22 map picker fallback without JS @nojs', async ({ page }) => {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill('chor@example.org');
  await page.getByLabel('Passwort', { exact: true }).fill('demo-password-123');
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/\/verwaltung/);

  await page.goto('/verwaltung/profil');
  // The numeric inputs must be usable without JS
  await page.getByText('Koordinaten (optional)').click();
  await expect(page.getByLabel('Breitengrad')).toBeVisible();
  await expect(page.getByLabel('Längengrad')).toBeVisible();
  // The map canvas should NOT be visible
  await expect(page.locator('[data-map-picker] .maplibregl-canvas')).not.toBeVisible();
});
