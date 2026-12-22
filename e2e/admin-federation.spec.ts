// Acceptance tests for the admin federation pages (spec §5.13, UI-AC39).
// Needs a seeded backend with the accounts of README "Local backend";
// the host health test writes into its database (CLUBPUB_DATA_DIR).
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['/admin', '/admin/sperren', '/admin/server', '/admin/protokoll'];

async function login(page: Page, email = 'admin@example.org', password = 'demo-admin-password-123') {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).not.toHaveURL(/\/anmelden/);
}

test('UI-AC39 anonymous visitors are sent to login @nojs', async ({ request }) => {
  for (const path of PAGES.slice(1)) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.status()).toBe(303);
    expect(res.headers().location).toBe(`/anmelden?next=${encodeURIComponent(path)}`);
  }
});

test('UI-AC39 non-admins get 403 @nojs', async ({ page }) => {
  await login(page, 'chor@example.org', 'demo-password-123');
  for (const path of PAGES.slice(1)) {
    const res = await page.goto(path);
    expect(res!.status()).toBe(403);
  }
});

test('UI-AC39 admin blocks and unblocks a domain without JS, each with a confirm step @nojs', async ({ page }) => {
  const domain = `spam-${Date.now().toString(36)}.example`;
  const row = () => page.getByRole('row').filter({ hasText: domain });
  await login(page);
  await page.goto('/admin');
  await page.getByRole('link', { name: 'Domain-Sperren' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Domain-Sperren');

  // Invalid input is refused before the confirmation.
  await page.getByRole('textbox', { name: 'Domain' }).fill('https://nicht/eine-domain');
  await page.getByRole('button', { name: 'Sperre prüfen' }).click();
  await expect(page.getByRole('alert')).toContainText('Domain');
  await expect(page.getByRole('textbox', { name: 'Domain' })).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Grund')).toHaveAttribute('aria-invalid', 'true');

  await page.getByRole('textbox', { name: 'Domain' }).fill(domain.toUpperCase());
  await page.getByLabel('Grund').fill('E2E: Werbung');
  await page.getByLabel('Öffentlicher Hinweis').fill('Spam');
  await page.getByRole('button', { name: 'Sperre prüfen' }).click();
  await expect(page.getByRole('heading', { name: `${domain} sperren?` })).toBeVisible();
  await expect(row()).toHaveCount(0); // nothing blocked yet
  await page.getByRole('button', { name: 'Domain sperren' }).click();

  await expect(page).toHaveURL('/admin/sperren');
  await expect(page.getByRole('status')).toContainText('gesperrt');
  await expect(row()).toContainText('E2E: Werbung');
  await expect(row()).toContainText('admin@example.org');

  // Blocking it again names the reason at the field.
  await page.getByRole('textbox', { name: 'Domain' }).fill(domain);
  await page.getByLabel('Grund').fill('nochmal');
  await page.getByRole('button', { name: 'Sperre prüfen' }).click();
  await page.getByRole('button', { name: 'Domain sperren' }).click();
  await expect(page.getByRole('alert')).toContainText('schon gesperrt');

  // Remove: cancel keeps it, confirming removes it.
  await page.getByRole('link', { name: `Sperre für ${domain} aufheben` }).click();
  await expect(page.getByRole('heading', { name: `Sperre für ${domain} aufheben?` })).toBeVisible();
  await page.getByRole('link', { name: 'Abbrechen' }).click();
  await expect(row()).toHaveCount(1);
  await page.getByRole('link', { name: `Sperre für ${domain} aufheben` }).click();
  await page.getByRole('button', { name: 'Sperre aufheben' }).click();
  await expect(page.getByRole('status')).toContainText('aufgehoben');
  await expect(row()).toHaveCount(0);

  // Both actions are in the audit log, with readable labels.
  await page.getByRole('link', { name: 'Protokoll', exact: true }).click();
  await expect(row().filter({ hasText: 'Domain gesperrt' })).toContainText('Weboberfläche');
  await expect(row().filter({ hasText: 'Sperre aufgehoben' })).toContainText('admin@example.org');
});

test('UI-AC39 host health and the counts on /admin @nojs', async ({ page }) => {
  const dir = process.env.CLUBPUB_DATA_DIR;
  test.skip(!dir, 'needs CLUBPUB_DATA_DIR of the scratch backend');
  const domain = `down-${Date.now().toString(36)}.example`;
  const db = new DatabaseSync(join(dir!, 'clubpub.sqlite'));
  db.exec('PRAGMA busy_timeout = 5000');
  db.prepare(
    `INSERT INTO host_health (domain, consecutive_failures, probe_count, first_failure_at, unavailable_since)
     VALUES (?, 7, 1, '2026-12-01T10:00:00Z', '2026-12-02T10:00:00Z')`,
  ).run(domain);
  try {
    await login(page);
    await page.goto('/admin');
    await expect(page.getByRole('link', { name: /Server mit Zustellfehlern/ })).toContainText(/[1-9]/);
    await page.getByRole('link', { name: /Server mit Zustellfehlern/ }).click();
    await expect(page).toHaveURL('/admin/server');
    const row = page.getByRole('row').filter({ hasText: domain });
    await expect(row).toContainText('Nicht erreichbar');
    await expect(row).toContainText('7');
  } finally {
    db.prepare('DELETE FROM host_health WHERE domain = ?').run(domain);
    db.close();
  }
});

test('UI-AC39 admin pages have no axe violations', async ({ page }) => {
  await login(page);
  // The demo banner is outside the landmarks on every page (not an admin matter).
  for (const path of [...PAGES, '/admin/sperren?entfernen=spam.example']) {
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).exclude('.demo').analyze();
    expect(violations, path).toEqual([]);
  }
});
