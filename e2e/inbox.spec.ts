// Acceptance tests for the inbox / postfach (spec §8, UI-AC43).
// Needs a seeded backend on 127.0.0.1:8088 with a known active club account.
import { expect, test, type Page } from '@playwright/test';

// The demo_seed example creates this club with a verified, active account.
const SEED_EMAIL = 'chor@example.org';
const SEED_PASSWORD = 'demo-password-123';

async function login(page: Page) {
  await page.goto('/anmelden');
  await page.getByLabel('E-Mail-Adresse').fill(SEED_EMAIL);
  await page.getByLabel('Passwort', { exact: true }).fill(SEED_PASSWORD);
  await page.getByRole('button', { name: 'Anmelden' }).click();
}

test('UI-AC43 postfach renders with filters without JS @nojs', async ({ page }) => {
  await login(page);
  await page.goto('/verwaltung/postfach');
  await expect(page.getByRole('heading', { name: 'Postfach' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ungelesen' })).toBeVisible();
  await page.getByRole('link', { name: 'Ungelesen' }).click();
  await expect(page).toHaveURL(/\/verwaltung\/postfach\?unread=true/);
});

test.fixme('UI-AC43 club replies to a public inbox item without JS and the reply appears under Mitteilungen (needs a seeded inbox item; demo_seed creates none)', () => {});

test.fixme('UI-AC43 a private inbox item shows why it cannot be answered (needs a seeded private inbox item)', () => {});
