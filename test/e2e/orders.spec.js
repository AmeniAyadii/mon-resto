'use strict';

const { test, expect, inspectTestDatabase, captureEvidenceScreenshot } = require('./fixtures/isolated-app');

const USERS = {
  first: { email: 'history-one@example.invalid', password: 'e2e-history-password-01' },
  second: { email: 'history-two@example.invalid', password: 'e2e-history-password-02' },
  empty: { email: 'history-empty@example.invalid', password: 'e2e-history-password-03' },
};

async function loginInBrowser(page, user) {
  await page.goto('/#/login');
  await expect(page.locator('form[data-form="login"]')).toBeVisible();
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Mot de passe').fill(user.password);
  await page.locator('form[data-form="login"] button').click();
  await expect(page.locator('#view')).toBeVisible();
}

test('TEST-07 — Consulter et sécuriser l’historique des commandes', async ({ appPage: page }) => {
  const before = inspectTestDatabase((db) => ({
    customers: db.prepare("SELECT id,email FROM users WHERE email LIKE 'history-%@example.invalid' ORDER BY id").all(),
    orders: db.prepare(`SELECT id,user_id,status,created_at,total,payment_method,payment_status
      FROM orders ORDER BY id`).all(),
    lines: db.prepare('SELECT order_id,label,qty,unit_price,line_total FROM order_lines ORDER BY order_id,id').all(),
    payments: db.prepare('SELECT order_id,method,status,amount,created_at FROM payments ORDER BY order_id,id').all(),
    events: db.prepare(`SELECT order_id,old_status,new_status,actor_user_id,actor_role,description,created_at
      FROM order_status_history ORDER BY order_id,created_at,id`).all(),
    stock: db.prepare('SELECT item_id,quantity,reserved FROM stock ORDER BY item_id').all(),
    reservations: db.prepare('SELECT order_id,item_id,quantity,status FROM stock_reservations ORDER BY order_id,item_id').all(),
    movements: db.prepare('SELECT order_id,item_id,type,quantity FROM stock_movements ORDER BY id').all(),
  }));
  expect(before.customers).toHaveLength(4); // trois clients et un acteur administrateur
  const [firstCustomer, secondCustomer] = before.customers;
  const firstOrders = before.orders.filter((order) => order.user_id === firstCustomer.id);
  const secondOrders = before.orders.filter((order) => order.user_id === secondCustomer.id);
  const emptyCustomer = before.customers.find((customer) => customer.email === USERS.empty.email);
  expect(firstOrders).toHaveLength(2);
  expect(secondOrders).toHaveLength(1);
  expect(before.orders.filter((order) => order.user_id === emptyCustomer.id)).toHaveLength(0);
  const progressed = firstOrders.find((order) => order.status === 'preparing');
  const foreignOrder = secondOrders[0];
  expect(progressed).toBeTruthy();

  await loginInBrowser(page, USERS.first);
  await page.goto('/#/orders');
  await expect(page.getByRole('heading', { level: 1, name: 'Mes commandes' })).toBeVisible();
  const cards = page.locator('.order-card');
  await expect(cards).toHaveCount(2);
  for (const order of firstOrders) {
    const card = cards.filter({ has: page.locator(`a[href="#/orders/${order.id}"]`) });
    await expect(card).toBeVisible();
    await expect(card).toContainText(`Commande n° ${order.id}`);
    await expect(card.locator('time')).toHaveAttribute('datetime', order.created_at);
    await expect(card.locator('.price')).toContainText(`${(order.total / 100).toFixed(2).replace('.', ',')} TND`);
    await expect(card.locator('.status')).toContainText(({ pending: 'En attente', preparing: 'En préparation' })[order.status]);
  }
  const visibleOrderLinks = await cards.locator('a[href^="#/orders/"]').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(visibleOrderLinks).toHaveLength(2);
  expect(visibleOrderLinks).not.toContain(`#/orders/${foreignOrder.id}`);

  await page.goto(`/#/orders/${progressed.id}`);
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`Commande n° ${progressed.id}`) })).toBeVisible();
  const history = page.locator('#order-history-slot');
  await expect(history.getByText('Statut actuel :')).toContainText('En préparation');
  const eventRows = history.locator('.order-history__event');
  const ownEvents = before.events.filter((event) => event.order_id === progressed.id);
  await expect(eventRows).toHaveCount(ownEvents.length);
  const expectedTitles = ['Commande créée', 'En attente → Confirmée', 'Confirmée → En préparation'];
  for (let index = 0; index < ownEvents.length; index += 1) {
    const row = eventRows.nth(index);
    await expect(row.locator('strong')).toHaveText(expectedTitles[index]);
    await expect(row.locator('time')).toHaveAttribute('datetime', ownEvents[index].created_at);
    await expect(row.locator('.status')).toHaveText(({ pending: 'En attente', confirmed: 'Confirmée', preparing: 'En préparation' })[ownEvents[index].new_status]);
  }
  await captureEvidenceScreenshot(page, 'historique-statuts-commande');

  const firstToken = await page.evaluate(() => localStorage.getItem('mr_token'));
  expect(firstToken).toBeTruthy();
  const firstListResponse = await page.request.get('/api/orders', { headers: { Authorization: `Bearer ${firstToken}` } });
  expect(firstListResponse.status()).toBe(200);
  expect((await firstListResponse.json()).map((order) => order.id).sort((a, b) => a - b))
    .toEqual(firstOrders.map((order) => order.id).sort((a, b) => a - b));
  const ownHistoryResponse = await page.request.get(`/api/orders/${progressed.id}/history`, {
    headers: { Authorization: `Bearer ${firstToken}` },
  });
  expect(ownHistoryResponse.status()).toBe(200);
  const apiEvents = await ownHistoryResponse.json();
  expect(apiEvents).toHaveLength(ownEvents.length);
  expect(apiEvents.map(({ old_status, new_status, actor_user_id, actor_role, actor_name, created_at }) =>
    ({ old_status, new_status, actor_user_id, actor_role, actor_name, created_at }))).toEqual([
    { old_status: null, new_status: 'pending', actor_user_id: firstCustomer.id, actor_role: 'customer', actor_name: 'Client Historique E2E', created_at: ownEvents[0].created_at },
    { old_status: 'pending', new_status: 'confirmed', actor_user_id: before.customers.find((user) => user.email === 'history-admin@example.invalid').id,
      actor_role: 'admin', actor_name: 'Administrateur Historique E2E', created_at: ownEvents[1].created_at },
    { old_status: 'confirmed', new_status: 'preparing', actor_user_id: before.customers.find((user) => user.email === 'history-admin@example.invalid').id,
      actor_role: 'admin', actor_name: 'Administrateur Historique E2E', created_at: ownEvents[2].created_at },
  ]);

  const foreignDetail = await page.request.get(`/api/orders/${foreignOrder.id}`, {
    headers: { Authorization: `Bearer ${firstToken}` },
  });
  const foreignHistory = await page.request.get(`/api/orders/${foreignOrder.id}/history`, {
    headers: { Authorization: `Bearer ${firstToken}` },
  });
  expect(foreignDetail.status()).toBe(404);
  expect(await foreignDetail.json()).toEqual({ error: 'Commande introuvable' });
  expect(foreignHistory.status()).toBe(404);
  expect(await foreignHistory.json()).toEqual({ error: 'Commande introuvable' });

  const secondLogin = await page.request.post('/api/auth/login', { data: USERS.second });
  expect(secondLogin.status()).toBe(200);
  const secondToken = (await secondLogin.json()).token;
  const secondList = await page.request.get('/api/orders', { headers: { Authorization: `Bearer ${secondToken}` } });
  expect(secondList.status()).toBe(200);
  const secondVisible = await secondList.json();
  expect(secondVisible.map((order) => order.id)).toEqual([foreignOrder.id]);
  expect(JSON.stringify(secondVisible)).not.toContain('Client Historique E2E');

  // Logout is an actual UI action; then verify the intentional empty-history state.
  await page.goto('/#/profile');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page.locator('#carte')).toBeVisible();
  await loginInBrowser(page, USERS.empty);
  await page.goto('/#/orders');
  await expect(page.getByRole('heading', { name: 'Aucune commande pour le moment' })).toBeVisible();
  await expect(page.locator('.order-card')).toHaveCount(0);
  const emptyToken = await page.evaluate(() => localStorage.getItem('mr_token'));
  const emptyList = await page.request.get('/api/orders', { headers: { Authorization: `Bearer ${emptyToken}` } });
  expect(emptyList.status()).toBe(200);
  expect(await emptyList.json()).toEqual([]);

  const after = inspectTestDatabase((db) => ({
    orders: db.prepare('SELECT id,user_id,status,created_at,total,payment_method,payment_status FROM orders ORDER BY id').all(),
    lines: db.prepare('SELECT order_id,label,qty,unit_price,line_total FROM order_lines ORDER BY order_id,id').all(),
    payments: db.prepare('SELECT order_id,method,status,amount,created_at FROM payments ORDER BY order_id,id').all(),
    events: db.prepare(`SELECT order_id,old_status,new_status,actor_user_id,actor_role,description,created_at
      FROM order_status_history ORDER BY order_id,created_at,id`).all(),
    stock: db.prepare('SELECT item_id,quantity,reserved FROM stock ORDER BY item_id').all(),
    reservations: db.prepare('SELECT order_id,item_id,quantity,status FROM stock_reservations ORDER BY order_id,item_id').all(),
    movements: db.prepare('SELECT order_id,item_id,type,quantity FROM stock_movements ORDER BY id').all(),
  }));
  expect(after).toEqual({
    orders: before.orders, lines: before.lines, payments: before.payments, events: before.events,
    stock: before.stock, reservations: before.reservations, movements: before.movements,
  });
});
