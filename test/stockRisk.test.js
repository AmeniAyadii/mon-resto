process.env.DB_FILE = ':memory:';
process.env.AI_SERVICE_URL = 'http://127.0.0.1:8001';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/index');
const { db } = require('../server/lib/db');
const { buildPredictionInputs } = require('../server/lib/stockRisk');

let server;
let base;
let adminToken;
let clientToken;
let targetItem;
let menuOrderLineId;
const realFetch = global.fetch;

async function call(method, path, body, token) {
  const response = await realFetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body == null ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

async function login(email, password) {
  const result = await call('POST', '/auth/login', { email, password });
  assert.equal(result.status, 200);
  return result.body.token;
}

function futureTunisDate(offsetDays) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = (type) => parts.find((value) => value.type === type).value;
  const date = new Date(`${part('year')}-${part('month')}-${part('day')}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  adminToken = await login('admin@mon-resto.local', 'Admin123!');
  clientToken = await login('client@mon-resto.local', 'Client123!');

  const categories = (await call('GET', '/categories')).body;
  const burger = categories.find((category) => category.name === 'Burgers');
  const created = await call('POST', '/admin/items', {
    category_id: burger.id, name: 'Article analyse IA', price: 900,
  }, adminToken);
  assert.equal(created.status, 201);
  targetItem = created.body.id;
  await call('PATCH', `/admin/stock/items/${targetItem}`, { quantity: 50 }, adminToken);
  await call('PUT', `/admin/supply/items/${targetItem}`, { lead_time_days: 3, is_promotion: false }, adminToken);

  const menu = await call('POST', '/admin/menus', {
    name: 'Menu analyse IA', price: 1200, items: [{ item_id: targetItem, qty: 2 }],
  }, adminToken);
  assert.equal(menu.status, 201);
  await call('POST', '/cart/lines', { item_id: targetItem, qty: 2 }, clientToken);
  await call('POST', '/cart/lines', { menu_id: menu.body.id }, clientToken);
  const order = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, clientToken);
  assert.equal(order.status, 201);
  menuOrderLineId = db.prepare('SELECT id FROM order_lines WHERE order_id=? AND menu_id IS NOT NULL').get(order.body.id).id;
  assert.deepEqual({ ...db.prepare('SELECT item_id,quantity FROM order_line_components WHERE order_line_id=?').get(menuOrderLineId) }, {
    item_id: targetItem, quantity: 2,
  });
  for (const status of ['confirmed', 'preparing', 'ready', 'delivered']) {
    assert.equal((await call('PATCH', `/admin/orders/${order.body.id}/status`, { status }, adminToken)).status, 200);
  }

  // Une commande annulée ne doit pas contribuer aux ventes observées.
  await call('POST', '/cart/lines', { item_id: targetItem, qty: 5 }, clientToken);
  const cancelled = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, clientToken);
  assert.equal(cancelled.status, 201);
  assert.equal((await call('POST', `/orders/${cancelled.body.id}/cancel`, null, clientToken)).status, 200);
});

after(async () => {
  global.fetch = realFetch;
  if (server) await new Promise((resolve) => server.close(resolve));
});

test('préparation : ventes finalisées 30 jours, composants menu, catégories et champs absents', async () => {
  const prepared = buildPredictionInputs();
  const target = prepared.evaluable.find((item) => item.item_id === targetItem);
  assert.ok(target);
  assert.equal(target.category, 'burger');
  assert.equal(target.stock_available, 46);
  assert.equal(target.avg_daily_sales, Number((4 / 30).toFixed(4)));
  assert.equal(target.lead_time_days, 3);
  assert.equal(target.incoming_quantity, 0);
  assert.equal(target.is_promotion, 0);
  assert.ok(['hiver', 'printemps', 'ete', 'automne'].includes(target.season));

  const reasons = new Map(prepared.non_evaluable.map((item) => [item.item_id, item.reasons.map((reason) => reason.code)]));
  const appetizer = db.prepare("SELECT i.id FROM items i JOIN categories c ON c.id=i.category_id WHERE c.name='Entrées' LIMIT 1").get();
  assert.ok(reasons.get(appetizer.id).includes('NO_SALES_IN_30_DAYS'));
  assert.ok(reasons.get(appetizer.id).includes('CATEGORY_UNMAPPED'));
  assert.ok(reasons.get(appetizer.id).includes('LEAD_TIME_MISSING'));
  assert.ok(reasons.get(appetizer.id).includes('PROMOTION_UNKNOWN'));

  const firstReceipt = await call('POST', '/admin/supplier-orders', {
    item_id: targetItem, quantity: 7, expected_at: futureTunisDate(4),
  }, adminToken);
  assert.equal(firstReceipt.status, 201);
  const receiptPrepared = buildPredictionInputs();
  const withReceipt = receiptPrepared.evaluable.find((item) => item.item_id === targetItem);
  assert.equal(withReceipt.lead_time_days, 4);
  assert.equal(withReceipt.incoming_quantity, 7);
  assert.ok(receiptPrepared.warnings.some((warning) => warning.code === 'EXPECTED_DATE_USED_AS_LEAD_TIME'));

  const secondReceipt = await call('POST', '/admin/supplier-orders', {
    item_id: targetItem, quantity: 3, expected_at: futureTunisDate(6),
  }, adminToken);
  assert.equal(secondReceipt.status, 201);
  const incompatible = buildPredictionInputs();
  assert.equal(incompatible.evaluable.some((item) => item.item_id === targetItem), false);
  assert.ok(incompatible.non_evaluable.find((item) => item.item_id === targetItem).reasons
    .some((reason) => reason.code === 'INCOMING_SCHEDULES_UNREPRESENTABLE'));
  await call('PATCH', `/admin/supplier-orders/${secondReceipt.body.id}/status`, { status: 'cancelled' }, adminToken);
  await call('PATCH', `/admin/supplier-orders/${firstReceipt.body.id}/status`, { status: 'cancelled' }, adminToken);

  // Une ancienne commande menu sans capture rend l'attribution par article incertaine.
  db.prepare('DELETE FROM order_line_components WHERE order_line_id=?').run(menuOrderLineId);
  const legacy = buildPredictionInputs();
  assert.equal(legacy.evaluable.some((item) => item.item_id === targetItem), false);
  assert.ok(legacy.non_evaluable.find((item) => item.item_id === targetItem).reasons
    .some((reason) => reason.code === 'LEGACY_MENU_SALES_UNATTRIBUTABLE'));
});

test('route admin IA : batch, filtrage des non-évaluables et stock inchangé', async () => {
  assert.equal((await call('GET', '/admin/ai/predictions')).status, 401);
  assert.equal((await call('GET', '/admin/ai/predictions', null, clientToken)).status, 403);

  // Restore the snapshot after the legacy-history test, then test the complete API path.
  db.prepare('INSERT INTO order_line_components(order_line_id,item_id,quantity) VALUES(?,?,?)')
    .run(menuOrderLineId, targetItem, 2);
  const before = db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(targetItem);
  let aiCalls = 0;
  global.fetch = async (input, options) => {
    if (String(input).startsWith('http://127.0.0.1:8001/')) {
      aiCalls++;
      const request = JSON.parse(options.body);
      await new Promise((resolve) => setTimeout(resolve, 40));
      return new Response(JSON.stringify({ predictions: request.items.map((item) => ({
        item_id: item.item_id, item_name: item.item_name, risk_class: 1, risk_label: 'HIGH_RISK',
        risk_probability: 0.8125, forecast_horizon_days: 7,
      })) }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(input, options);
  };

  const [first, second] = await Promise.all([
    call('GET', '/admin/ai/predictions', null, adminToken),
    call('GET', '/admin/ai/predictions', null, adminToken),
  ]);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal(aiCalls, 1);
  assert.equal(first.body.predictions.length, 1);
  assert.equal(first.body.predictions[0].item_id, targetItem);
  assert.equal(first.body.predictions[0].risk_probability, 0.8125);
  assert.ok(first.body.non_evaluable.length > 0);
  assert.equal(first.body.evaluated_count, 1);
  assert.equal(first.body.high_risk_count, 1);
  assert.deepEqual({ ...db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(targetItem) }, { ...before });
  assert.ok(aiCalls <= 1);

  global.fetch = async (input, options) => {
    if (String(input).startsWith('http://127.0.0.1:8001/')) throw new TypeError('fetch failed', { cause: new Error('offline') });
    return realFetch(input, options);
  };
  const unavailable = await call('GET', '/admin/ai/predictions', null, adminToken);
  assert.equal(unavailable.status, 200);
  assert.equal(unavailable.body.status, 'service_unavailable');
  assert.equal(unavailable.body.predictions.length, 0);
  assert.ok(unavailable.body.failed.some((item) => item.code === 'AI_SERVICE_UNAVAILABLE'));
  assert.deepEqual({ ...db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(targetItem) }, { ...before });
});
