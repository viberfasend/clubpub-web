// Acceptance tests for the admin area (spec §8, UI-AC27).
// Needs a seeded backend with an admin account and a pending club registration.
import { expect, test, type Page } from '@playwright/test';

const BACKEND = 'http://127.0.0.1:8088/api/v1';

// The demo_seed example creates this admin account.
// Credentials come from the backend's demo_seed (README "Local backend").
const ADMIN_EMAIL = 'admin@example.org';
const ADMIN_PASSWORD = 'demo-admin-password-123';

async function adminLogin(page: Page) {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(ADMIN_EMAIL);
  await page.getByLabel('Passwort', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

test('UI-AC27 non-admin gets 403 on /admin @nojs', async ({ page }) => {
  // Login as a regular club (not admin)
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill('chor@example.org');
  await page.getByLabel('Passwort', { exact: true }).fill('demo-password-123');
  await page.getByRole('button', { name: 'Anmelden' }).click();

  const res = await page.goto('/admin');
  expect(res!.status()).toBe(403);
});

test('UI-AC27 unauthenticated /admin redirects to login @nojs', async ({ page }) => {
  const res = await page.request.get('/admin', { maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers()['location']).toContain('/anmelden?next=');
});

test('UI-AC27 admin sees pending registrations list @nojs', async ({ page }) => {
  await adminLogin(page);
  await page.goto('/admin');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Anmeldungen');
});

test('UI-AC27 admin approves a pending club @nojs', async ({ page, request }) => {
  await adminLogin(page);

  // Find a pending club via the backend API
  const res = await request.get(`${BACKEND}/admin/clubs?status=pending`, {
    headers: { cookie: await getSessionCookie(page) },
  });
  if (!res.ok()) {
    test.skip(true, 'No pending clubs available');
    return;
  }
  const data = await res.json();
  if (data.items.length === 0) {
    test.skip(true, 'No pending clubs available');
    return;
  }
  const club = data.items[0];

  await page.goto(`/admin/vereine/${club.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(club.name);

  // Click approve, then confirm
  await page.getByRole('link', { name: 'Verein freischalten' }).click();
  await expect(page.getByRole('heading', { name: 'Verein freischalten?' })).toBeVisible();
  await page.getByRole('button', { name: 'Verein freischalten' }).click();

  // Should redirect back to /admin
  await expect(page).toHaveURL('/admin');
});

test('UI-AC27 admin rejects a pending club with reason @nojs', async ({ page, request }) => {
  await adminLogin(page);

  const res = await request.get(`${BACKEND}/admin/clubs?status=pending`, {
    headers: { cookie: await getSessionCookie(page) },
  });
  if (!res.ok()) {
    test.skip(true, 'No pending clubs available');
    return;
  }
  const data = await res.json();
  if (data.items.length === 0) {
    test.skip(true, 'No pending clubs available');
    return;
  }
  const club = data.items[0];

  await page.goto(`/admin/vereine/${club.id}`);

  // Click reject, fill reason, confirm
  await page.getByRole('link', { name: 'Registrierung ablehnen' }).click();
  await expect(page.getByRole('heading', { name: 'Registrierung ablehnen?' })).toBeVisible();
  await page.getByLabel('Grund').fill('E2E-Test: Unvollständige Angaben');
  await page.getByRole('button', { name: 'Registrierung ablehnen' }).click();

  await expect(page).toHaveURL('/admin');
});

test('UI-AC27 admin reject requires a reason @nojs', async ({ page, request }) => {
  await adminLogin(page);

  const res = await request.get(`${BACKEND}/admin/clubs?status=pending`, {
    headers: { cookie: await getSessionCookie(page) },
  });
  if (!res.ok()) {
    test.skip(true, 'No pending clubs available');
    return;
  }
  const data = await res.json();
  if (data.items.length === 0) {
    test.skip(true, 'No pending clubs available');
    return;
  }
  const club = data.items[0];

  await page.goto(`/admin/vereine/${club.id}?confirm=reject`);
  // Submit without reason
  await page.getByRole('button', { name: 'Registrierung ablehnen' }).click();
  await expect(page.getByText(/Grund/)).toBeVisible();
});

// The moderation tests use demo_seed clubs no other test relies on; the
// delete test is irreversible and needs a freshly seeded backend.
async function openActiveClub(page: Page, name: string) {
  await adminLogin(page);
  await expect(page).not.toHaveURL(/\/anmelden/);
  await page.goto('/admin/vereine?status=active');
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
}

test('UI-AC27 admin suspends and unsuspends a club @nojs', async ({ page }) => {
  await openActiveClub(page, 'Förderverein Freiwillige Feuerwehr Saarlouis e.V.');
  const detail = new URL(page.url()).pathname;
  await expect(page.getByRole('link', { name: 'Sperre aufheben' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Verein sperren' }).click();
  await expect(page.getByRole('heading', { name: 'Verein sperren?' })).toBeVisible();
  // Blank passes the browser's `required`, so the server has to reject it.
  await page.getByLabel('Grund').fill('   ');
  await page.getByRole('button', { name: 'Verein sperren' }).click();
  await expect(page.locator('#reason-error')).toHaveText('Bitte ausfüllen.');

  await page.getByLabel('Grund').fill('E2E-Test: Verstoß gegen die Nutzungsregeln');
  await page.getByRole('button', { name: 'Verein sperren' }).click();
  await expect(page).toHaveURL(detail);
  await expect(page.getByRole('status')).toContainText('gesperrt');
  await expect(page.locator('.hero .lead')).toContainText('Gesperrt');
  await expect(page.locator('.hero .lead')).toContainText('Verstoß gegen die Nutzungsregeln');
  await expect(page.getByRole('link', { name: 'Verein sperren' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Sperre aufheben' }).click();
  await expect(page.getByRole('heading', { name: 'Sperre aufheben?' })).toBeVisible();
  await page.getByRole('button', { name: 'Sperre aufheben' }).click();
  await expect(page).toHaveURL(detail);
  await expect(page.locator('.hero .lead')).toContainText('Aktiv');
});

test('UI-AC27 admin deletes a club after an explicit confirmation @nojs', async ({ page }) => {
  const name = 'Naturfreunde Homburg e.V.';
  await openActiveClub(page, name);
  const detail = new URL(page.url()).pathname;

  await page.getByRole('link', { name: 'Verein löschen' }).click();
  await expect(page.getByRole('heading', { name: 'Verein löschen?' })).toBeVisible();
  await expect(page.getByText('kann nicht rückgängig gemacht werden')).toBeVisible();
  await page.getByRole('link', { name: 'Abbrechen' }).click();
  await expect(page).toHaveURL(detail);
  await expect(page.locator('.hero .lead')).toContainText('Aktiv');

  await page.getByRole('link', { name: 'Verein löschen' }).click();
  await page.getByRole('button', { name: 'Verein endgültig löschen' }).click();
  await expect(page).toHaveURL('/admin/vereine?status=deleted');
  await expect(page.getByRole('status')).toContainText('gelöscht');

  await page.goto(`${detail}?confirm=delete`);
  await expect(page.locator('.hero .lead')).toContainText('Gelöscht');
  await expect(page.getByRole('button', { name: 'Verein endgültig löschen' })).toHaveCount(0);
});

async function getSessionCookie(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name === '__Host-session');
  return session ? `${session.name}=${session.value}` : '';
}

test('UI-AC38 admin lands on /admin after login and can log out @nojs', async ({ page }) => {
  await adminLogin(page);
  await expect(page).toHaveURL('/admin');

  const nav = page.getByRole('navigation', { name: 'Hauptnavigation' });
  await expect(nav.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  await expect(nav.getByRole('link', { name: 'Anmelden' })).toHaveCount(0);

  // Already signed in: the login page leads back to the admin area.
  await page.goto('/anmelden');
  await expect(page).toHaveURL('/admin');

  await nav.getByRole('button', { name: 'Abmelden' }).click();
  await expect(page).toHaveURL('/');
  await expect(nav.getByRole('link', { name: 'Anmelden' })).toBeVisible();
});

test('UI-AC38 club pages send an admin to /admin, the password page stays @nojs', async ({ page }) => {
  await adminLogin(page);
  await expect(page).toHaveURL('/admin');

  for (const path of ['/verwaltung', '/verwaltung/profil', '/verwaltung/termine/neu', '/verwaltung/mitteilungen', '/verwaltung/feeds']) {
    await page.goto(path);
    await expect(page, path).toHaveURL('/admin');
  }

  await page.getByRole('link', { name: 'Passwort ändern' }).click();
  await expect(page).toHaveURL('/verwaltung/passwort');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Passwort ändern');
});

test('UI-AC38 login follows next only within this site @nojs', async ({ page, context }) => {
  const login = async (next: string) => {
    await context.clearCookies();
    await page.goto(`/anmelden?next=${encodeURIComponent(next)}`);
    await page.getByLabel('E-Mail-Adresse').fill(ADMIN_EMAIL);
    await page.getByLabel('Passwort', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Anmelden' }).click();
  };

  await login('/admin/vereine?status=pending');
  await expect(page).toHaveURL('/admin/vereine?status=pending');
  for (const next of ['//evil.example', '/\\evil.example', 'https://evil.example/']) {
    await login(next);
    await expect(page, next).toHaveURL('/admin');
  }
});
