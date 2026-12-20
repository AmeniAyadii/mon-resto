'use strict';

const { test, expect, inspectTestDatabase, captureEvidenceScreenshot } = require('./fixtures/isolated-app');

const USER = { email: 'complaint-ui@example.invalid', password: 'e2e-complaint-password-01' };

test('TEST-08 — Créer une réclamation depuis le détail d’une commande livrée', async ({ appPage: page }) => {
  const initial = inspectTestDatabase((db) => ({
    user: db.prepare('SELECT id FROM users WHERE email=?').get(USER.email),
    order: db.prepare("SELECT id,status FROM orders WHERE user_id=(SELECT id FROM users WHERE email=?)").get(USER.email),
    complaintCount: db.prepare('SELECT COUNT(*) AS count FROM complaints').get().count,
  }));
  expect(initial.user).toBeTruthy();
  expect(initial.order).toMatchObject({ status: 'delivered' });
  expect(initial.complaintCount).toBe(0);

  await page.goto('/#/login');
  await page.getByLabel('Email').fill(USER.email);
  await page.getByLabel('Mot de passe').fill(USER.password);
  await page.locator('form[data-form="login"] button').click();
  await page.goto('/#/orders');
  const orderLink = page.locator(`a[href="#/orders/${initial.order.id}"]`);
  await expect(orderLink).toBeVisible();
  await orderLink.click();

  const form = page.locator('form[data-form="complaint"]');
  await expect(form).toBeVisible();
  await expect(form.getByLabel('Catégorie')).toHaveAttribute('required', '');
  await expect(form.getByLabel('Catégorie')).toHaveAttribute('minlength', '2');
  await expect(form.getByLabel('Description')).toHaveAttribute('required', '');
  await expect(form.getByLabel('Description')).toHaveAttribute('minlength', '10');
  await expect(form.getByRole('button', { name: 'Envoyer la réclamation' })).toBeVisible();
  let complaintPosts = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === `/api/orders/${initial.order.id}/complaints`
        && request.method() === 'POST') complaintPosts += 1;
  });
  await form.evaluate((element) => element.requestSubmit());
  expect(await form.evaluate((element) => element.checkValidity())).toBe(false);
  expect(complaintPosts).toBe(0);

  await form.getByLabel('Catégorie').fill('Livraison');
  await form.getByLabel('Description').fill('Le colis de test est arrivé incomplet.');
  const valid = await form.evaluate((element) => element.checkValidity());
  expect(valid).toBe(true);
  const responsePromise = page.waitForResponse((response) =>
    new URL(response.url()).pathname === `/api/orders/${initial.order.id}/complaints`
      && response.request().method() === 'POST');
  await form.getByRole('button', { name: 'Envoyer la réclamation' }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  const complaint = await response.json();
  expect(complaint).toMatchObject({ order_id: initial.order.id, category: 'Livraison', status: 'Ouverte' });
  expect(complaint.description).toBe('Le colis de test est arrivé incomplet.');
  await expect(page.locator('[data-complaint-section] [role="status"]')).toContainText('réclamation');
  await expect(page.locator('[data-complaint-section]')).toContainText('ouverte');
  await captureEvidenceScreenshot(page, 'reclamation-creee-confirmation');

  const saved = inspectTestDatabase((db) => ({
    count: db.prepare('SELECT COUNT(*) AS count FROM complaints').get().count,
    row: db.prepare('SELECT order_id,category,description,status FROM complaints').get(),
  }));
  expect(saved).toEqual({
    count: 1,
    row: { order_id: initial.order.id, category: 'Livraison', description: 'Le colis de test est arrivé incomplet.', status: 'Ouverte' },
  });

  // Reloading the order brings the form back; the real API duplicate refusal is rendered in the UI.
  await page.reload();
  const retryForm = page.locator('form[data-form="complaint"]');
  await expect(retryForm).toBeVisible();
  await retryForm.getByLabel('Catégorie').fill('Livraison');
  await retryForm.getByLabel('Description').fill('Le colis de test est arrivé incomplet.');
  const duplicatePromise = page.waitForResponse((candidate) =>
    new URL(candidate.url()).pathname === `/api/orders/${initial.order.id}/complaints`
      && candidate.request().method() === 'POST');
  await retryForm.getByRole('button', { name: 'Envoyer la réclamation' }).click();
  const duplicateResponse = await duplicatePromise;
  expect(duplicateResponse.status()).toBe(409);
  await expect(page.locator('.toast')).toContainText('Cette réclamation existe déjà');
  expect(inspectTestDatabase((db) => db.prepare('SELECT COUNT(*) AS count FROM complaints').get().count)).toBe(1);
});
