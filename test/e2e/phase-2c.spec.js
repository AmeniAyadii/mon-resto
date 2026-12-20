'use strict';

const { test, expect, inspectTestDatabase, captureEvidenceScreenshot } = require('./fixtures/isolated-app');
const { TEST_CATALOG } = require('./fixtures/test-data');

const ADMIN = { email: 'textsql-admin@example.invalid', password: 'e2e-textsql-admin-01' };
const PASSWORD = 'phase2c-synthetic-password-01';

async function register(page, email, address = '') {
  await page.goto('/#/register');
  await page.getByLabel('Nom complet').fill('Client Synthétique Phase 2C');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.locator('form[data-form="register"] button').click();
  await expect(page.locator('#view')).toBeVisible();
  if (address) {
    const token = await page.evaluate(() => localStorage.getItem('mr_token'));
    const response = await page.request.put('/api/me', { headers: { Authorization: `Bearer ${token}` }, data: {
      name: 'Client Synthétique Phase 2C', phone: '', address,
    } });
    expect(response.status()).toBe(200);
  }
}

async function addItem(page, name = TEST_CATALOG.items.pizza) {
  const product = page.locator('.dish').filter({ hasText: name });
  await expect(product).toBeVisible();
  await product.getByRole('button', { name: /^Ajouter$/ }).click();
  await expect(page.locator('.toast').filter({ hasText: 'Ajouté au panier' }).last()).toBeVisible();
}

async function snapshotAtomicity(itemIds) {
  return inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS count FROM orders').get().count,
    payments: db.prepare('SELECT COUNT(*) AS count FROM payments').get().count,
    reservations: db.prepare('SELECT order_id,item_id,quantity,status FROM stock_reservations ORDER BY id').all(),
    movements: db.prepare('SELECT item_id,order_id,payment_id,type,quantity FROM stock_movements ORDER BY id').all(),
    stock: db.prepare(`SELECT item_id,quantity,reserved FROM stock WHERE item_id IN (${itemIds.map(() => '?').join(',')}) ORDER BY item_id`).all(...itemIds),
  }));
}

test('PHASE2C-AC-11.3 — refus atomique d’un panier multi-articles', async ({ appPage: page }) => {
  const itemsResponse = await page.request.get('/api/items');
  const items = await itemsResponse.json();
  const itemA = items.find((item) => item.name === TEST_CATALOG.items.pizza);
  const itemB = items.find((item) => item.name === TEST_CATALOG.items.vegetarian);
  expect(itemA).toBeTruthy(); expect(itemB).toBeTruthy();
  await register(page, 'phase2c-atomic@example.invalid');
  await addItem(page, itemA.name); await addItem(page, itemB.name);
  const customerToken = await page.evaluate(() => localStorage.getItem('mr_token'));
  const multiCart = await page.request.get('/api/cart', { headers: { Authorization: `Bearer ${customerToken}` } });
  expect(multiCart.status()).toBe(200);
  expect((await multiCart.json()).lines.map((line) => line.item_id).sort()).toEqual([itemA.id, itemB.id].sort());

  const adminLogin = await page.request.post('/api/auth/login', { data: ADMIN });
  expect(adminLogin.status()).toBe(200);
  const adminToken = (await adminLogin.json()).token;
  const forcedShortage = await page.request.patch(`/api/admin/stock/items/${itemB.id}`, {
    headers: { Authorization: `Bearer ${adminToken}` }, data: { quantity: 0, low_stock_threshold: 3 },
  });
  expect(forcedShortage.status()).toBe(200);

  const before = await snapshotAtomicity([itemA.id, itemB.id]);
  expect(before).toMatchObject({ orders: 0, payments: 0, stock: [
    { item_id: itemA.id, quantity: 20, reserved: 0 }, { item_id: itemB.id, quantity: 0, reserved: 0 },
  ] });
  expect(before.reservations).toEqual([]); expect(before.movements).toHaveLength(1);
  const refusal = await page.request.post('/api/orders', { headers: { Authorization: `Bearer ${customerToken}` }, data: {
    order_type: 'pickup', payment_method: 'cash', phone: '200000011',
  } });
  expect(refusal.status()).toBe(409);
  const refusalBody = await refusal.json();
  expect(refusalBody.error).toContain('Stock indisponible');
  expect(refusalBody.error).toContain(itemB.name);
  const after = await snapshotAtomicity([itemA.id, itemB.id]);
  expect(after).toEqual(before);
  await captureEvidenceScreenshot(page, 'panier-multi-lignes-refuse-atomique');
});

test('PHASE2C-AC-14.2 — paiement Cash explicitement choisi et persisté', async ({ appPage: page }) => {
  await register(page, 'phase2c-cash@example.invalid');
  await addItem(page);
  await page.goto('/#/cart'); await page.goto('/#/checkout');
  await page.locator('label:has(input[name="payment_method"][value="cash"])').click();
  await expect(page.locator('#card-fields')).toBeHidden();
  await page.locator('input[name="phone"]').fill('200000012');
  const responsePromise = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/orders' && response.request().method() === 'POST');
  await page.locator('#pay-btn').click();
  const response = await responsePromise;
  expect(response.status()).toBe(201);
  const created = await response.json();
  const snapshot = inspectTestDatabase((db) => ({
    order: db.prepare('SELECT id,payment_method,payment_status FROM orders WHERE id=?').get(created.id),
    payment: db.prepare('SELECT order_id,method,status,amount FROM payments WHERE order_id=?').get(created.id),
  }));
  expect(snapshot.order).toMatchObject({ id: created.id, payment_method: 'cash', payment_status: 'pending' });
  expect(snapshot.payment).toMatchObject({ order_id: created.id, method: 'cash', status: 'pending' });
  await expect(page.locator('h1')).toContainText(`Commande n° ${created.id}`);
  await captureEvidenceScreenshot(page, 'commande-paiement-cash');
});

test('PHASE2C-AC-14.3 — livraison persistée, frais et adresse obligatoire', async ({ appPage: page }) => {
  await register(page, 'phase2c-delivery@example.invalid');
  await addItem(page);
  const config = await (await page.request.get('/api/config')).json();
  await page.goto('/#/checkout');
  await page.locator('label:has(input[name="order_type"][value="delivery"])').click();
  await page.locator('label:has(input[name="payment_method"][value="cash"])').click();
  await expect(page.locator('input[name="payment_method"][value="cash"]')).toBeChecked();
  await expect(page.locator('#card-fields')).toBeHidden();
  await expect(page.locator('#addr-field')).toBeVisible();
  await page.locator('#address').fill('Adresse synthétique Phase 2C, 10');
  await page.locator('input[name="phone"]').fill('200000013');
  const money = (cents) => `${(cents / 100).toFixed(2).replace('.', ',')} ${config.currency}`;
  const item = (await (await page.request.get('/api/items')).json()).find((entry) => entry.name === TEST_CATALOG.items.pizza);
  const expectedFee = item.price < config.free_delivery_from ? config.delivery_fee : 0;
  await expect(page.locator('#co-receipt')).toContainText('Livraison');
  if (expectedFee) await expect(page.locator('#co-receipt')).toContainText(money(expectedFee));
  const responsePromise = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/orders' && response.request().method() === 'POST');
  await page.locator('#pay-btn').click();
  const response = await responsePromise; expect(response.status()).toBe(201);
  const created = await response.json();
  expect(created).toMatchObject({
    payment_method: 'cash', payment_status: 'pending',
    payment: { method: 'cash', status: 'pending' },
  });
  expect(created.payment.amount).toBe(created.total);
  const snapshot = inspectTestDatabase((db) => {
    const order = db.prepare(`SELECT id,order_type,address,delivery_fee,payment_method,payment_status,total
      FROM orders WHERE id=?`).get(created.id);
    const payment = db.prepare('SELECT order_id,method,status,amount FROM payments WHERE order_id=?').get(created.id);
    return { order: { ...order, addressMatchesSynthetic: order.address === 'Adresse synthétique Phase 2C, 10' }, payment };
  });
  expect(snapshot.order).toMatchObject({ id: created.id, order_type: 'delivery', addressMatchesSynthetic: true,
    delivery_fee: expectedFee, payment_method: 'cash', payment_status: 'pending' });
  expect(snapshot.payment).toMatchObject({ order_id: created.id, method: 'cash', status: 'pending' });
  expect(snapshot.payment.amount).toBe(snapshot.order.total);
  await captureEvidenceScreenshot(page, 'commande-livraison-adresse-frais');

  const noAddressRegistration = await page.request.post('/api/auth/register', { data: {
    name: 'Client synthétique sans adresse', email: 'phase2c-no-address@example.invalid', password: PASSWORD,
  } });
  expect(noAddressRegistration.status()).toBe(201);
  const noAddressToken = (await noAddressRegistration.json()).token;
  const addNoAddressLine = await page.request.post('/api/cart/lines', {
    headers: { Authorization: `Bearer ${noAddressToken}` }, data: { item_id: item.id, qty: 1 },
  });
  expect(addNoAddressLine.status()).toBe(201);
  const invalid = await page.request.post('/api/orders', {
    headers: { Authorization: `Bearer ${noAddressToken}` },
    data: { order_type: 'delivery', payment_method: 'cash', address: '', phone: '200000014' },
  });
  expect(invalid.status()).toBe(400);
  expect((await invalid.json()).error).toBe('Une adresse de livraison est requise');
  expect(inspectTestDatabase((db) => ({ orders: db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,
    payments: db.prepare('SELECT COUNT(*) AS n FROM payments').get().n }))).toEqual({ orders: 1, payments: 1 });
});

test('PHASE2C-AC-14.4 — Pickup choisi, persisté et affiché au détail', async ({ appPage: page }) => {
  await register(page, 'phase2c-pickup@example.invalid'); await addItem(page); await page.goto('/#/checkout');
  await page.locator('label:has(input[name="order_type"][value="pickup"])').click();
  await expect(page.locator('input[name="order_type"][value="pickup"]')).toBeChecked();
  await expect(page.locator('#addr-field')).toBeHidden();
  await page.locator('input[name="phone"]').fill('200000015');
  await page.locator('label:has(input[name="payment_method"][value="cash"])').click();
  await expect(page.locator('input[name="payment_method"][value="cash"]')).toBeChecked();
  await expect(page.locator('#card-fields')).toBeHidden();
  const responsePromise = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/orders' && r.request().method() === 'POST');
  await page.locator('#pay-btn').click(); const response = await responsePromise;
  expect(response.status()).toBe(201); const created = await response.json();
  const snapshot = inspectTestDatabase((db) => ({
    order: db.prepare(`SELECT order_type,address,payment_method,payment_status,delivery_fee,total
      FROM orders WHERE id=?`).get(created.id),
    payment: db.prepare('SELECT order_id,method,status,amount FROM payments WHERE order_id=?').get(created.id),
  }));
  expect(snapshot.order).toMatchObject({ order_type: 'pickup', address: null, payment_method: 'cash',
    payment_status: 'pending', delivery_fee: 0 });
  expect(snapshot.payment).toMatchObject({ order_id: created.id, method: 'cash', status: 'pending' });
  expect(snapshot.payment.amount).toBe(snapshot.order.total);
  await expect(page.getByRole('heading', { name: 'Retrait au restaurant' })).toBeVisible();
  await expect(page.getByText('Présentez le numéro de commande au comptoir.')).toBeVisible();
  await captureEvidenceScreenshot(page, 'commande-pickup-detail');
});

test('PHASE2C-AC-09.1-09.2 — colonnes admin et ajustement stock vérifiés', async ({ appPage: page }) => {
  await page.goto('/#/admin/stock'); await expect(page.locator('form[data-form="login"]')).toBeVisible();
  await page.getByLabel('Email').fill(ADMIN.email); await page.getByLabel('Mot de passe').fill(ADMIN.password);
  await page.locator('form[data-form="login"] button').click(); await page.goto('/#/admin/stock');
  await expect(page.getByRole('heading', { name: 'Quantités par article' })).toBeVisible();
  for (const column of ['Physique', 'Réservé', 'Disponible']) await expect(page.getByRole('columnheader', { name: column })).toBeVisible();
  const token = await page.evaluate(() => localStorage.getItem('mr_token'));
  const stockResponse = await page.request.get('/api/admin/stock', { headers: { Authorization: `Bearer ${token}` } });
  expect(stockResponse.status()).toBe(200);
  const apiRows = await stockResponse.json();
  const apiBefore = apiRows.find((entry) => entry.name === TEST_CATALOG.items.pizza);
  expect(apiBefore).toBeTruthy();
  const row = page.locator('.adm-stock-table tbody tr').filter({ hasText: TEST_CATALOG.items.pizza });
  await expect(row.locator('input[data-stock-qty]')).toHaveValue(String(apiBefore.quantity));
  await expect(row.locator('td').nth(2)).toContainText(String(apiBefore.reserved));
  await expect(row.locator('td').nth(3)).toContainText(String(apiBefore.available));
  const input = row.locator('input[data-stock-qty]'); await input.fill(String(apiBefore.quantity - 2));
  const patchPromise = page.waitForResponse((r) => new URL(r.url()).pathname === `/api/admin/stock/items/${apiBefore.item_id}` && r.request().method() === 'PATCH');
  await row.getByRole('button', { name: 'Enregistrer' }).click();
  const patch = await patchPromise; expect(patch.status()).toBe(200); const apiAfter = await patch.json();
  expect(apiAfter).toMatchObject({ quantity: apiBefore.quantity - 2, reserved: apiBefore.reserved,
    available: apiBefore.quantity - 2 - apiBefore.reserved });
  const stockSnapshot = inspectTestDatabase((db) => ({
    stock: db.prepare('SELECT item_id,quantity FROM stock WHERE item_id=?').get(apiBefore.item_id),
    movement: db.prepare(`SELECT type,quantity,note FROM stock_movements
      WHERE item_id=? AND type='adjustment' ORDER BY id DESC LIMIT 1`).get(apiBefore.item_id),
  }));
  expect(stockSnapshot.stock.item_id).toBe(apiBefore.item_id);
  expect(stockSnapshot.stock.quantity).toBe(apiAfter.quantity);
  expect(stockSnapshot.stock.quantity).toBe(apiBefore.quantity - 2);
  expect(stockSnapshot.movement).toMatchObject({ type: 'adjustment', quantity: -2 });
  await expect(row.locator('input[data-stock-qty]')).toHaveValue(String(apiAfter.quantity));
  await expect(row.locator('td').nth(2)).toContainText(String(apiAfter.reserved));
  await expect(row.locator('td').nth(3)).toContainText(String(apiAfter.available));
  await expect(page.locator('.adm-movements-table')).toContainText('adjustment');
  await captureEvidenceScreenshot(page, 'admin-stock-physique-reserve-disponible-ajustement');
});

test('PHASE2C-AC-13.2 — soumission checkout avec panier devenu vide', async ({ appPage: page }) => {
  await register(page, 'phase2c-empty@example.invalid'); await addItem(page); await page.goto('/#/checkout');
  const token = await page.evaluate(() => localStorage.getItem('mr_token'));
  const cleared = await page.request.delete('/api/cart', { headers: { Authorization: `Bearer ${token}` } });
  expect(cleared.status()).toBe(200);
  await page.locator('input[name="phone"]').fill('200000016');
  await page.locator('label:has(input[name="payment_method"][value="cash"])').click();
  const countsBefore = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,
    payments: db.prepare('SELECT COUNT(*) AS n FROM payments').get().n,
  }));
  const responsePromise = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/orders' && r.request().method() === 'POST');
  await page.locator('#pay-btn').click(); const response = await responsePromise;
  expect(response.status()).toBe(400);
  expect((await response.json()).error).toBe('Votre panier est vide');
  await expect(page.locator('#form-error [role="alert"]')).toHaveText('Votre panier est vide');
  const countsAfter = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT COUNT(*) AS n FROM orders').get().n,
    payments: db.prepare('SELECT COUNT(*) AS n FROM payments').get().n,
  }));
  expect(countsAfter).toEqual({ orders: 0, payments: 0 });
  expect(countsAfter).toEqual(countsBefore);
  await captureEvidenceScreenshot(page, 'checkout-panier-vide-message-refus');
});
