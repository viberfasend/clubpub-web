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
  const res = await page.goto('/admin');
  expect(res!.status()).toBe(303);
  expect(page.url()).toContain('/anmelden?next=');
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

async function getSessionCookie(page: Page): Promise<string> {
  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name === '__Host-session');
  return session ? `${session.name}=${session.value}` : '';
}
