process.env.DB_FILE = ':memory:';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/index');
const { db } = require('../server/lib/db');

let server;
let base;
let adminToken;
let clientA;
let clientB;
let deliveredOrderA;
let deliveredOrderB;
let pendingOrderA;
let complaintCount;

async function call(method, path, body, token) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body == null ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

async function register(name, email) {
  const result = await call('POST', '/auth/register', { name, email, password: 'claim-test-password' });
  assert.equal(result.status, 201);
  return { id: result.body.user.id, token: result.body.token };
}

async function createOrder(token, itemId) {
  const line = await call('POST', '/cart/lines', { item_id: itemId, qty: 1 }, token);
  assert.equal(line.status, 201);
  const order = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash', phone: '12345678' }, token);
  assert.equal(order.status, 201);
  return order.body;
}

async function deliverOrder(orderId) {
  for (const status of ['confirmed', 'preparing', 'ready', 'delivered']) {
    const result = await call('PATCH', `/admin/orders/${orderId}/status`, { status }, adminToken);
    assert.equal(result.status, 200, `transition vers ${status}`);
  }
}

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;

  const admin = await call('POST', '/auth/login', {
    email: 'admin@mon-resto.local', password: 'Admin123!',
  });
  assert.equal(admin.status, 200);
  adminToken = admin.body.token;
  clientA = await register('Réclamant A', 'complaint-a@test.local');
  clientB = await register('Réclamant B', 'complaint-b@test.local');

  const items = await call('GET', '/items');
  const pizza = items.body.find((item) => item.name === 'Margherita');
  assert.ok(pizza);
  assert.equal((await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 10 }, adminToken)).status, 200);

  pendingOrderA = await createOrder(clientA.token, pizza.id);
  deliveredOrderA = await createOrder(clientA.token, pizza.id);
  deliveredOrderB = await createOrder(clientB.token, pizza.id);
  await deliverOrder(deliveredOrderA.id);
  await deliverOrder(deliveredOrderB.id);
  complaintCount = () => db.prepare('SELECT COUNT(*) AS n FROM complaints').get().n;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('un client authentifié peut réclamer sur sa commande livrée', async () => {
  const result = await call('POST', `/orders/${deliveredOrderA.id}/complaints`, {
    category: 'Livraison',
    description: 'La commande est arrivée incomplète.',
  }, clientA.token);

  assert.equal(result.status, 201);
  assert.equal(result.body.order_id, deliveredOrderA.id);
  assert.equal(result.body.user_id, clientA.id);
  assert.equal(result.body.category, 'Livraison');
  assert.equal(result.body.description, 'La commande est arrivée incomplète.');
  assert.equal(result.body.status, 'Ouverte');
  assert.ok(result.body.id);
  assert.ok(result.body.created_at);
});

test('catégorie et description sont obligatoires et validées', async () => {
  const before = complaintCount();
  const path = `/orders/${deliveredOrderA.id}/complaints`;
  assert.equal((await call('POST', path, { description: 'Description suffisamment longue.' }, clientA.token)).status, 400);
  assert.equal((await call('POST', path, { category: 'Livraison' }, clientA.token)).status, 400);
  assert.equal((await call('POST', path, { category: ' ', description: 'Description suffisamment longue.' }, clientA.token)).status, 400);
  assert.equal((await call('POST', path, { category: 'Livraison', description: 'court' }, clientA.token)).status, 400);
  assert.equal((await call('POST', path, { category: 'c'.repeat(81), description: 'Description suffisamment longue.' }, clientA.token)).status, 400);
  assert.equal((await call('POST', path, { category: 'Livraison', description: 'd'.repeat(2001) }, clientA.token)).status, 400);
  assert.equal(complaintCount(), before);
});

test('une commande non livrée ne peut pas recevoir de réclamation', async () => {
  const before = complaintCount();
  const result = await call('POST', `/orders/${pendingOrderA.id}/complaints`, {
    category: 'Commande', description: 'Une information manque à la commande.',
  }, clientA.token);
  assert.equal(result.status, 409);
  assert.equal(complaintCount(), before);
});

test('un autre client ne peut pas réclamer sur la commande livrée de B', async () => {
  const before = complaintCount();
  const result = await call('POST', `/orders/${deliveredOrderB.id}/complaints`, {
    category: 'Qualité', description: 'Le plat était froid à la réception.',
  }, clientA.token);
  assert.equal(result.status, 404);
  assert.equal(complaintCount(), before);
});

test('la création exige une authentification', async () => {
  const before = complaintCount();
  const result = await call('POST', `/orders/${deliveredOrderA.id}/complaints`, {
    category: 'Commande', description: 'Un élément manque dans le sac.',
  });
  assert.equal(result.status, 401);
  assert.equal(complaintCount(), before);
});

test('un doublon exact est refusé, mais une réclamation distincte reste possible', async () => {
  const original = {
    category: 'Livraison',
    description: 'La commande est arrivée incomplète.',
  };
  const before = complaintCount();
  const duplicate = await call('POST', `/orders/${deliveredOrderA.id}/complaints`, original, clientA.token);
  assert.equal(duplicate.status, 409);
  assert.equal(complaintCount(), before);

  const distinct = await call('POST', `/orders/${deliveredOrderA.id}/complaints`, {
    category: 'Qualité', description: 'Le plat était froid à la réception.',
  }, clientA.token);
  assert.equal(distinct.status, 201);
  assert.equal(distinct.body.status, 'Ouverte');
  assert.equal(complaintCount(), before + 1);
});
