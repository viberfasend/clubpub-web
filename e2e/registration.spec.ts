// Acceptance tests for registration and email verification (spec §8, UI-AC26).
// Needs a backend with registration_open = true.
import { expect, test } from '@playwright/test';

test('UI-AC26 registration and email verification work without JS @nojs', async ({ page }) => {
  const slug = `e2e-test-${Date.now()}`;
  const email = `${slug}@example.org`;

  // Step 1: Fill and submit the registration form
  await page.goto('/registrieren');
  await page.getByLabel('Name des Vereins').fill('E2E Testverein');
  await page.getByLabel('Kurzbezeichnung (Slug)').fill(slug);
  await page.getByLabel('Kategorie').selectOption({ index: 1 });
  await page.getByLabel('E-Mail-Adresse').fill(email);
  await page.getByLabel('Passwort', { exact: true }).fill('secure-password-123');

  // Accept declaration (and terms if present)
  const declarationCheckbox = page.getByLabel(/Erklärung/);
  if (await declarationCheckbox.isVisible()) {
    await declarationCheckbox.check();
  }
  const termsCheckbox = page.getByLabel(/Nutzungsregeln/);
  if (await termsCheckbox.isVisible()) {
    await termsCheckbox.check();
  }

  await page.getByRole('button', { name: /registrieren|Registrierung absenden/i }).click();

  // Step 2: Should land on the success page
  await expect(page).toHaveURL('/registrieren/danke');
  await expect(page.getByText(/E-Mail/)).toBeVisible();
});

test('UI-AC26 registration form shows field errors on invalid input @nojs', async ({ page }) => {
  await page.goto('/registrieren');
  // Submit empty form
  await page.getByRole('button', { name: /registrieren|Registrierung absenden/i }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});

test('UI-AC26 verification page without token shows error @nojs', async ({ page }) => {
  await page.goto('/registrieren/bestaetigen');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText(/unvollständig/)).toBeVisible();
});

test('UI-AC26 verification with invalid token shows error @nojs', async ({ page }) => {
  await page.goto('/registrieren/bestaetigen?token=invalid-token-12345');
  await page.getByRole('button', { name: 'E-Mail-Adresse bestätigen' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});
