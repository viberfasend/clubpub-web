// Acceptance test for the email change (spec §8, UI-AC40). Needs a seeded
// backend without SMTP and `CLUBPUB_DATA_DIR`: mails land in `pending_mail`.
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const DATA_DIR = process.env.CLUBPUB_DATA_DIR;
const PASSWORD = 'demo-password-123';
// An own account, so that no other test loses its login.
const run = Date.now().toString(36);
const OLD = `email-old-${run}@example.org`;
const NEW = `email-new-${run}@example.org`;

test.skip(!DATA_DIR, 'CLUBPUB_DATA_DIR of the backend is not set');

function db<T>(use: (d: DatabaseSync) => T): T {
  const d = new DatabaseSync(join(DATA_DIR!, 'clubpub.sqlite'));
  try {
    d.exec('PRAGMA busy_timeout = 5000');
    return use(d);
  } finally {
    d.close();
  }
}

/** The path of the confirmation link mailed to `to`. */
function mailedLink(to: string): string {
  const row = db((d) => d.prepare('SELECT body FROM pending_mail WHERE to_address = ? ORDER BY id DESC').get(to));
  // The mail ends the sentence right after the link; the token is hex.
  const link = String(row?.body).match(/https?:\/\/\S+\/registrieren\/bestaetigen\?token=[0-9a-f]+/)?.[0];
  expect(link, `link mailed to ${to}`).toBeTruthy();
  const url = new URL(link!);
  return url.pathname + url.search;
}

/** A second UI server with registration disabled, on a free port. */
async function startWithoutRegistration(): Promise<{ base: string; server: ChildProcess }> {
  const port = await new Promise<number>((resolve) => {
    const probe = createServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
  const server = spawn('node', ['scripts/start.mjs'], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(port),
      PUBLIC_ORIGIN: 'http://localhost',
      SOURCE_URL: 'https://example.org/source',
      REGISTRATION_ENABLED: 'false',
    },
    stdio: 'ignore',
  });
  const base = `http://localhost:${port}`;
  await expect.poll(() => fetch(`http://127.0.0.1:${port}/ui-health`).then((r) => r.ok, () => false)).toBe(true);
  return { base, server };
}

async function login(page: Page, email: string) {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

async function requestChange(page: Page, email: string, password: string) {
  await page.getByLabel('Neue E-Mail-Adresse').fill(email);
  // Not exact: a field error is part of the label.
  await page.getByLabel(/^Passwort/).fill(password);
  await page.getByRole('button', { name: 'Bestätigungslink senden' }).click();
}

test('UI-AC40 a club changes its login email without JS, also with registration disabled @nojs', async ({ page, browser }) => {
  // Copy the seeded club account's password hash into an account of its own.
  db((d) =>
    d.prepare(
      `INSERT INTO account (email, pw_hash, email_verified_at)
       SELECT ?, pw_hash, email_verified_at FROM account WHERE email = 'chor@example.org'`,
    ).run(OLD),
  );

  await page.goto('/verwaltung/email');
  expect(page.url()).toContain('/anmelden?next=%2Fverwaltung%2Femail');

  await login(page, OLD);
  await expect(page).toHaveURL(/\/verwaltung/);
  await page.goto('/verwaltung/email');
  await expect(page.getByText(OLD)).toBeVisible();

  await requestChange(page, NEW, 'wrong-password');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('Das Passwort ist falsch.')).toBeVisible();
  await expect(page.getByLabel('Neue E-Mail-Adresse')).toHaveValue(NEW);

  await requestChange(page, 'no-address', PASSWORD);
  await expect(page.getByText('Das Format stimmt nicht.')).toBeVisible();

  await requestChange(page, OLD, PASSWORD);
  await expect(page.getByText('Das ist schon deine Adresse.')).toBeVisible();

  await requestChange(page, NEW, PASSWORD);
  await expect(page.getByRole('status')).toContainText(NEW);

  const link = mailedLink(NEW);
  const { base, server } = await startWithoutRegistration();
  try {
    const context = await browser.newContext({ baseURL: base, javaScriptEnabled: false });
    const other = await context.newPage();
    expect((await other.goto('/registrieren'))!.status()).toBe(404);

    expect((await other.goto(link))!.status()).toBe(200);
    await expect(other.getByRole('heading', { level: 1 })).toHaveText('E-Mail bestätigen');
    await expect(other.getByRole('main')).not.toContainText('Registrierung');
    await other.getByRole('button', { name: 'E-Mail-Adresse bestätigen' }).click();
    await expect(other.getByText('meldest du dich ab jetzt mit der neuen an')).toBeVisible();

    // A used link: German error, no link into the disabled registration.
    await other.goto(link);
    await other.getByRole('button', { name: 'E-Mail-Adresse bestätigen' }).click();
    await expect(other.getByRole('alert')).toContainText('schon benutzt');
    await expect(other.locator('main a[href="/registrieren"]')).toHaveCount(0);
    await context.close();
  } finally {
    server.kill();
  }

  await page.context().clearCookies();
  await login(page, OLD);
  await expect(page.getByRole('alert')).toBeVisible();
  await login(page, NEW);
  await expect(page).toHaveURL(/\/verwaltung/);
});

test('UI-AC40 the email change page has no axe violations', async ({ page }) => {
  await login(page, 'chor@example.org');
  await expect(page).toHaveURL(/\/verwaltung/);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/verwaltung/email');
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(violations, colorScheme).toEqual([]);
  }
});
