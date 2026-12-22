// Acceptance test for password forgotten / reset (spec §5.9, UI-AC41).
// Needs `CLUBPUB_DATA_DIR`, the data directory of the running backend: the
// test reads the mail links from `pending_mail` (backend without `[smtp]`).
// It registers its own account, so no other test's login is affected.
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const BACKEND = process.env.BACKEND_URL ?? 'http://127.0.0.1:8088';
const ORIGIN = process.env.PUBLIC_ORIGIN ?? 'http://localhost';
const DATA_DIR = process.env.CLUBPUB_DATA_DIR;
const OLD = 'Kirschbluete!Anfang#2027';
const NEW = 'Apfelernte!Neubeginn#2028';
const CONFIRMATION = 'Wenn es ein Konto für diese E-Mail-Adresse gibt';

test.skip(!DATA_DIR, 'CLUBPUB_DATA_DIR is not set');

function mails(to: string): { kind: string; body: string }[] {
  const db = new DatabaseSync(join(DATA_DIR!, 'clubpub.sqlite'), { readOnly: true });
  try {
    return db.prepare('SELECT kind, body FROM pending_mail WHERE to_address = ? ORDER BY id')
      .all(to) as { kind: string; body: string }[];
  } finally {
    db.close();
  }
}

/** Path and query of the link in the newest mail of this kind. */
function mailLink(to: string, kind: string): string {
  const body = mails(to).filter((m) => m.kind === kind).at(-1)?.body ?? '';
  const url = new URL(body.match(/https?:\/\/\S+\?token=[0-9a-f]+/)![0]);
  return url.pathname + url.search;
}

/** A verified club account that only this test uses. */
async function createAccount(request: APIRequestContext): Promise<string> {
  const slug = `e2e-reset-${Date.now().toString(36)}`;
  const email = `${slug}@example.org`;
  const headers = { origin: ORIGIN };
  const get = async (path: string) => (await request.get(`${BACKEND}/api/v1/${path}`)).json();
  const instance = await get('instance');
  const terms = await request.get(`${BACKEND}/api/v1/terms`);
  const [category] = (await get('categories')) as { slug: string }[];
  const registered = await request.post(`${BACKEND}/api/v1/auth/register`, {
    headers,
    data: {
      name: 'Reset Testverein',
      slug,
      legal_form: 'unregistered',
      category: category!.slug,
      address: { street: 'Teststraße 1', postal_code: '66111', locality: 'Saarbrücken' },
      email,
      password: OLD,
      declaration_accepted: true,
      declaration_version: instance.declaration.version,
      ...(terms.ok() ? { terms_version: (await terms.json()).version } : {}),
    },
  });
  expect(registered.ok(), await registered.text()).toBe(true);
  const token = new URL(mailLink(email, 'm01'), ORIGIN).searchParams.get('token');
  const verified = await request.post(`${BACKEND}/api/v1/auth/verify-email`, { headers, data: { token } });
  expect(verified.ok(), await verified.text()).toBe(true);
  return email;
}

async function login(page: Page, email: string, password: string) {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

async function requestLink(page: Page, email: string) {
  await page.goto('/passwort-vergessen');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByRole('button', { name: 'Link zum Zurücksetzen schicken' }).click();
}

async function setPassword(page: Page, password: string, repeat = password) {
  await page.getByLabel(/^Neues Passwort(?! wiederholen)/).fill(password);
  await page.getByLabel('Neues Passwort wiederholen').fill(repeat);
  await page.getByRole('button', { name: 'Passwort speichern' }).click();
}

async function expectDeadLink(page: Page) {
  await expect(page.getByRole('alert')).toContainText('Der Link ist ungültig oder wurde schon benutzt.');
  await expect(page.getByRole('link', { name: 'Neuen Link anfordern' })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
}

test('UI-AC41 password reset works from request to login without JS @nojs', async ({ page, request, context }) => {
  const email = await createAccount(request);
  await login(page, email, OLD);
  await expect(page).toHaveURL(/\/verwaltung/);
  const oldSession = await context.cookies();
  await context.clearCookies();

  await page.goto('/anmelden');
  await page.getByRole('link', { name: 'Passwort vergessen?' }).click();
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByRole('button', { name: 'Link zum Zurücksetzen schicken' }).click();
  await expect(page.getByRole('status')).toContainText(CONFIRMATION);

  const link = mailLink(email, 'm07');
  const opened = await page.goto(link);
  expect(opened!.headers()['cache-control']).toBe('no-store');

  await setPassword(page, NEW, `${NEW}x`);
  const repeat = page.getByLabel('Neues Passwort wiederholen');
  await expect(repeat).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Die Passwörter stimmen nicht überein.')).toBeVisible();
  await expect(repeat).toHaveValue('');

  await setPassword(page, 'zu-kurz');
  await expect(page.getByText('Das Passwort muss mindestens 15 Zeichen lang sein.')).toBeVisible();

  // Neither attempt used up the token.
  await setPassword(page, NEW);
  await expect(page).toHaveURL('/anmelden?reset=success');
  await expect(page.getByRole('status')).toBeVisible();

  await context.addCookies(oldSession);
  await page.goto('/verwaltung');
  await expect(page).toHaveURL(/\/anmelden\?next=/);
  await context.clearCookies();

  await login(page, email, OLD);
  await expect(page.getByRole('alert')).toBeVisible();
  await login(page, email, NEW);
  await expect(page).toHaveURL(/\/verwaltung/);
  await context.clearCookies();

  // The link works once.
  await page.goto(link);
  await setPassword(page, OLD);
  await expectDeadLink(page);
});

test('UI-AC41 an unknown address gets the same confirmation and no mail @nojs', async ({ page }) => {
  const email = `nobody-${Date.now().toString(36)}@example.org`;
  await requestLink(page, email);
  await expect(page.getByRole('status')).toContainText(CONFIRMATION);
  expect(mails(email)).toEqual([]);
});

test('UI-AC41 an empty address is a field error @nojs', async ({ page }) => {
  await requestLink(page, '');
  await expect(page.getByLabel('E-Mail-Adresse')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Bitte ausfüllen.')).toBeVisible();
  await expect(page.getByRole('status')).toHaveCount(0);
});

test('UI-AC41 an unknown or missing token offers a new link @nojs', async ({ page }) => {
  await page.goto('/passwort-zuruecksetzen?token=no-such-token');
  await setPassword(page, NEW);
  await expectDeadLink(page);

  await page.goto('/passwort-zuruecksetzen');
  await expect(page.getByRole('alert')).toContainText('unvollständig');
  await expect(page.getByRole('link', { name: 'Neuen Link anfordern' })).toBeVisible();
});
