// Acceptance tests for the club area (spec §8, UI-AC18–UI-AC23).
// Needs a seeded backend on 127.0.0.1:8088 with a known active club account.
import { expect, test, type Page } from '@playwright/test';

// The demo_seed example creates this club with a verified, active account.
// Credentials come from the backend's demo_seed (README "Local backend").
const SEED_EMAIL = 'chor@example.org';
const SEED_PASSWORD = 'demo-password-123';

async function login(page: Page, email = SEED_EMAIL, password = SEED_PASSWORD) {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Abmelden' }).click();
}

/** Creates an event of its own and opens its edit page, so tests do not depend
 *  on seeded events or on each other. */
async function newEvent(page: Page, name: string) {
  await page.goto('/verwaltung/termine/neu');
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Beginn').fill('2027-06-16T19:00');
  await page.getByRole('button', { name: 'Termin anlegen' }).click();
  await expect(page).toHaveURL('/verwaltung/termine');
  await page.getByRole('listitem').filter({ hasText: name }).first().getByRole('link', { name: 'Bearbeiten' }).click();
  await expect(page).toHaveURL(/\/verwaltung\/termine\/[0-9a-f-]+/);
}

test('UI-AC18 login without JS sets the session cookie and lands in the club area @nojs', async ({ page, context }) => {
  await login(page);
  await expect(page).toHaveURL(/\/verwaltung/);
  const cookies = await context.cookies();
  expect(cookies.some((c) => c.name === '__Host-session')).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('UI-AC18 wrong credentials show one German message @nojs', async ({ page }) => {
  await login(page, SEED_EMAIL, 'wrong-password');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/anmelden/);
});

test('UI-AC18 logout clears the session @nojs', async ({ page, context }) => {
  await login(page);
  await expect(page).toHaveURL(/\/verwaltung/);
  await logout(page);
  await expect(page).toHaveURL('/');
  const cookies = await context.cookies();
  expect(cookies.some((c) => c.name === '__Host-session' && c.value)).toBe(false);
});

test('UI-AC19 unauthenticated /verwaltung redirects to /anmelden?next= @nojs', async ({ page }) => {
  for (const path of ['/verwaltung', '/verwaltung/profil', '/verwaltung/termine', '/verwaltung/mitteilungen', '/verwaltung/passwort']) {
    // page.goto follows redirects, so read the 303 itself.
    const res = await page.request.get(path, { maxRedirects: 0 });
    expect(res.status(), path).toBe(303);
    expect(res.headers()['location'], path).toContain('/anmelden?next=');
  }
});

test('UI-AC20 club creates an event without JS @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/termine/neu');
  await page.getByLabel('Name', { exact: true }).fill('Testtermin E2E');
  await page.getByLabel('Beginn').fill('2027-06-15T19:00');
  await page.getByRole('button', { name: 'Termin anlegen' }).click();
  await expect(page).toHaveURL('/verwaltung/termine');
  await expect(page.getByText('Testtermin E2E')).toBeVisible();
});

test('UI-AC20 club edits an event without JS @nojs', async ({ page }) => {
  await login(page);
  await newEvent(page, 'Termin zum Bearbeiten');
  await page.getByLabel('Name', { exact: true }).fill('Geänderter Terminname');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Geänderter Terminname');
});

test('UI-AC20 club cancels an event with confirm step @nojs', async ({ page }) => {
  await login(page);
  await newEvent(page, 'Termin zum Absagen');
  const url = page.url();
  await page.getByRole('link', { name: 'Termin absagen' }).click();
  await expect(page).toHaveURL(new RegExp(`${url.replace(/[/]/g, '\\/')}\\?confirm=cancel`));
  await expect(page.getByRole('heading', { name: 'Termin absagen?' })).toBeVisible();
  await page.getByRole('button', { name: 'Termin absagen' }).click();
  await expect(page.getByText('Abgesagt').first()).toBeVisible();
});

test('UI-AC20 club deletes an event with confirm step @nojs', async ({ page }) => {
  await login(page);
  await newEvent(page, 'Termin zum Löschen');
  await page.getByRole('link', { name: 'Termin löschen' }).click();
  await expect(page.getByRole('heading', { name: 'Termin wirklich löschen?' })).toBeVisible();
  await page.getByRole('button', { name: 'Endgültig löschen' }).click();
  await expect(page).toHaveURL('/verwaltung/termine');
});

test('UI-AC20 validation errors appear at the fields @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/termine/neu');
  // Submit without required fields
  await page.getByRole('button', { name: 'Termin anlegen' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('UI-AC21 club creates and deletes an announcement without JS @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/mitteilungen/neu');
  await page.getByLabel('Mitteilung').fill('E2E Testmitteilung');
  await page.getByRole('button', { name: 'Veröffentlichen' }).click();
  await expect(page).toHaveURL('/verwaltung/mitteilungen');
  await expect(page.getByText('E2E Testmitteilung')).toBeVisible();

  // Delete it
  const row = page.locator('.note-row', { hasText: 'E2E Testmitteilung' });
  await row.getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByText('E2E Testmitteilung')).not.toBeVisible();
});

test('UI-AC44 club edits an announcement without JS @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/mitteilungen/neu');
  await page.getByLabel('Mitteilung').fill('E2E Mitteilung vorher');
  await page.getByRole('button', { name: 'Veröffentlichen' }).click();
  await expect(page).toHaveURL('/verwaltung/mitteilungen');

  const row = page.locator('.note-row', { hasText: 'E2E Mitteilung vorher' });
  await row.getByRole('link', { name: 'Bearbeiten' }).click();
  await expect(page).toHaveURL(/\/verwaltung\/mitteilungen\/[0-9a-f-]+/);
  await page.getByLabel('Mitteilung').fill('E2E Mitteilung nachher');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page).toHaveURL('/verwaltung/mitteilungen');
  await expect(page.getByText('E2E Mitteilung nachher')).toBeVisible();

  // Validation error at the field: empty content is refused
  const row2 = page.locator('.note-row', { hasText: 'E2E Mitteilung nachher' });
  await row2.getByRole('link', { name: 'Bearbeiten' }).click();
  await page.getByLabel('Mitteilung').fill('');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // Cleanup
  await page.goto('/verwaltung/mitteilungen');
  await page.locator('.note-row', { hasText: 'E2E Mitteilung nachher' }).getByRole('button', { name: 'Löschen' }).click();
  await expect(page.getByText('E2E Mitteilung nachher')).not.toBeVisible();
});

test('UI-AC45 wrong slug or password shows field errors and keeps the club @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/loeschen?confirm=1');
  await page.getByLabel('Kurzbezeichnung des Vereins').fill('falsch');
  await page.getByLabel('Passwort', { exact: true }).fill('wrong-password');
  await page.getByRole('button', { name: 'Verein endgültig löschen' }).click();
  await expect(page).toHaveURL(/\/verwaltung\/loeschen/);
  await expect(page.getByRole('alert')).toBeVisible();
  // The club area still works: the club was not deleted
  await page.goto('/verwaltung');
  await expect(page.getByRole('heading', { name: /Vereinsbereich|Chor/i })).toBeVisible();
});

test.fixme('UI-AC45 club deletes its own club after the confirm step (needs a dedicated seed club; deleting the shared seed club breaks other tests)', () => {});

test('UI-AC22 club edits its profile without JS @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/profil');
  await page.getByLabel('Beschreibung').fill('Neue Beschreibung vom E2E-Test');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByText('Gespeichert', { exact: false })).toBeVisible();
});

test('UI-AC23 password change without JS; wrong current password shows field error @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/passwort');

  // Wrong current password
  await page.getByLabel('Aktuelles Passwort').fill('wrong-current');
  await page.getByLabel(/^Neues Passwort(?! wiederholen)/).fill('new-secure-password-123');
  await page.getByLabel('Neues Passwort wiederholen').fill('new-secure-password-123');
  await page.getByRole('button', { name: 'Passwort ändern' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  // Mismatched new passwords
  await page.getByLabel('Aktuelles Passwort').fill(SEED_PASSWORD);
  await page.getByLabel(/^Neues Passwort(?! wiederholen)/).fill('new-secure-password-123');
  await page.getByLabel('Neues Passwort wiederholen').fill('different-password-456');
  await page.getByRole('button', { name: 'Passwort ändern' }).click();
  await expect(page.getByText('Die Passwörter stimmen nicht überein')).toBeVisible();
});

test('UI-AC24 session-dependent responses carry Cache-Control: no-store', async ({ page }) => {
  await login(page);
  const res = await page.goto('/verwaltung');
  expect(res!.headers()['cache-control']).toContain('no-store');
});
