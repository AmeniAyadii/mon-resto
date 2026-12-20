'use strict';

const { test, expect, inspectTestDatabase, captureEvidenceScreenshot } = require('./fixtures/isolated-app');

const USERS = {
  first: { email: 'profile-ui-a@example.invalid', password: 'e2e-profile-password-01' },
  second: { email: 'profile-ui-b@example.invalid', password: 'e2e-profile-password-02' },
};

async function login(page, user) {
  await page.goto('/#/login');
  await expect(page.locator('form[data-form="login"]')).toBeVisible();
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Mot de passe').fill(user.password);
  await page.locator('form[data-form="login"] button').click();
}

test('TEST-09 — Afficher uniquement le profil associé à la session client', async ({ appPage: page }) => {
  expect(inspectTestDatabase((db) => db.prepare(
    "SELECT COUNT(*) AS count FROM users WHERE email LIKE 'profile-ui-%@example.invalid'",
  ).get().count)).toBe(2);

  await page.goto('/#/profile');
  await expect(page.locator('form[data-form="login"]')).toBeVisible();
  await expect(page).toHaveURL(/#\/login$/);

  await login(page, USERS.first);
  await page.goto('/#/profile');
  await expect(page.getByRole('heading', { name: 'Mon profil' })).toBeVisible();
  await expect(page.locator('#pname')).toHaveValue('Client Profil A E2E');
  await expect(page.locator('#pmail')).toHaveValue(USERS.first.email);
  await expect(page.locator('#pphone')).toHaveValue('11111111');
  await expect(page.locator('#paddr')).toHaveValue('Adresse synthétique A');

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.locator('#carte')).toBeVisible();
  await login(page, USERS.second);
  await page.goto('/#/profile');
  await expect(page.getByRole('heading', { name: 'Mon profil' })).toBeVisible();
  await expect(page.locator('#pname')).toHaveValue('Client Profil B E2E');
  await expect(page.locator('#pmail')).toHaveValue(USERS.second.email);
  await expect(page.locator('#pphone')).toHaveValue('22222222');
  await expect(page.locator('#paddr')).toHaveValue('Adresse synthétique B');
  await expect(page.locator('#pname')).not.toHaveValue('Client Profil A E2E');
  await expect(page.locator('#paddr')).not.toHaveValue('Adresse synthétique A');
  await captureEvidenceScreenshot(page, 'profil-second-client-isole');
});
