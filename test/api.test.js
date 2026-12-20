process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/index');
const { db, tx } = require('../server/lib/db');
const stock = require('../server/lib/stock');
const { reqInt } = require('../server/lib/util');

let server, base;
const TEST_STOCK_FIXTURE = [
  ["Brik à l'œuf", 10], ['Spaghetti bolognaise', 10], ['Limonade maison', 10],
  ['Margherita', 10], ['Tiramisu', 10], ['Classic', 10],
  ["Jus d'orange pressé", 10], ['Salade de fruits frais', 10],
];
function initializeStockFixture() {
  const set = db.prepare('UPDATE stock SET quantity=?,reserved=0 WHERE item_id=?');
  for (const [name, quantity] of TEST_STOCK_FIXTURE) {
    const item = db.prepare('SELECT id FROM items WHERE name=?').get(name);
    if (!item) throw new Error(`Article de fixture introuvable : ${name}`);
    const result = set.run(quantity, item.id);
    if (result.changes !== 1) throw new Error(`Stock de fixture introuvable : ${name}`);
  }
}
before(() => new Promise((ok) => {
  server = createApp().listen(0, () => {
    base = `http://localhost:${server.address().port}/api`;
    initializeStockFixture();
    ok();
  });
}));
after(() => server.close());

async function call(method, url, body, token) {
  const r = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null };
}
const login = async (email, password) => (await call('POST', '/auth/login', { email, password })).body.token;

const CARD = { number: '4242 4242 4242 4242', expiry: '12/39', cvv: '123' };
let client, admin;

test('catalogue public : catégories, articles, menus', async () => {
  assert.equal((await call('GET', '/categories')).body.length, 6);
  const items = (await call('GET', '/items?q=pizza')).body;
  assert.ok(Array.isArray(items));
  assert.ok((await call('GET', '/items?vegetarian=1')).body.every((i) => i.vegetarian));
  const menus = (await call('GET', '/menus')).body;
  assert.equal(menus.length, 3);
  assert.equal(menus[0].items.length, 3);
});

test('inscription, connexion et accès protégé', async () => {
  assert.equal((await call('GET', '/cart')).status, 401);
  assert.equal((await call('GET', '/auth/session')).status, 401);
  const reg = await call('POST', '/auth/register', { name: 'Test User', email: 'test@x.io', password: 'motdepasse1' });
  assert.equal(reg.status, 201);
  assert.equal((await call('POST', '/auth/register', { name: 'Test User', email: 'test@x.io', password: 'motdepasse1' })).status, 409);
  assert.equal((await call('POST', '/auth/register', { name: 'T', email: 'bad', password: '1' })).status, 400);
  assert.equal((await call('POST', '/auth/login', { email: 'test@x.io', password: 'faux' })).status, 401);
  client = await login('client@mon-resto.local', 'Client123!');
  admin = await login('admin@mon-resto.local', 'Admin123!');
  assert.equal((await call('GET', '/admin/stats', null, client)).status, 403);
  assert.equal((await call('GET', '/auth/session', null, admin)).body.role, 'admin');
  assert.equal((await call('GET', '/auth/session', null, client)).body.role, 'customer');
  for (const route of ['/me', '/favorites', '/cart', '/orders']) {
    assert.equal((await call('GET', route, null, admin)).status, 403, `admin must be refused at ${route}`);
  }
  assert.equal((await call('GET', '/cart', null)).status, 401);
  assert.equal((await call('GET', '/cart', null, client)).status, 200);
  assert.equal((await call('GET', '/favorites', null, client)).status, 200);
  assert.equal((await call('GET', '/orders', null, client)).status, 200);
});

test('panier : ajout, quantités, promo et totaux', async () => {
  const items = (await call('GET', '/items')).body;
  const pizza = items.find((i) => i.name === 'Margherita');
  const burger = items.find((i) => i.name === 'Classic');
  await call('POST', '/cart/lines', { item_id: pizza.id, qty: 2 }, client);
  let cart = (await call('POST', '/cart/lines', { item_id: burger.id }, client)).body;
  assert.equal(cart.count, 3);
  assert.equal(cart.totals.subtotal, 2 * 1100 + 1200);
  assert.equal(cart.totals.delivery_fee, 0); // retrait par défaut

  cart = (await call('GET', '/cart?type=delivery', null, client)).body;
  assert.equal(cart.totals.delivery_fee, 300);

  assert.equal((await call('PUT', '/cart/promo', { code: 'NOPE' }, client)).status, 400);
});

test('panier : promo valide et retrait de ligne', async () => {
  let cart = (await call('GET', '/cart', null, client)).body;
  // sous-total 3400 >= min 3000 : MERCI5 doit passer
  const r = await call('PUT', '/cart/promo', { code: 'bienvenue10' }, client);
  assert.equal(r.status, 200);
  cart = r.body;
  assert.equal(cart.totals.discount, 340);
  assert.equal(cart.totals.total, 3400 - 340);
  const lineId = cart.lines[0].id;
  cart = (await call('PATCH', `/cart/lines/${lineId}`, { qty: 0 }, client)).body;
  assert.equal(cart.lines.length, 1);
  await call('DELETE', '/cart', null, client);
  assert.equal((await call('GET', '/cart', null, client)).body.count, 0);
});

test('commande : validation, paiement refusé, carte OK, historique', async () => {
  const menu = (await call('GET', '/menus')).body[0];
  assert.equal((await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client)).status, 400); // panier vide
  await call('POST', '/cart/lines', { menu_id: menu.id, qty: 2 }, client);

  const noAddr = await call('POST', '/orders', { order_type: 'delivery', payment_method: 'cash', address: '' }, client);
  assert.equal(noAddr.status, 201); // adresse reprise du profil (client démo)
  // le panier a été vidé : on le remplit à nouveau
  await call('POST', '/cart/lines', { menu_id: menu.id }, client);
  const declined = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'card', card: { ...CARD, number: '4000 0000 0000 0002' } }, client);
  assert.equal(declined.status, 402);
  assert.equal((await call('GET', '/cart', null, client)).body.count, 1); // rien n'a été débité ni vidé
  const badCard = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'card', card: { ...CARD, number: '1234 5678 9012 3456' } }, client);
  assert.equal(badCard.status, 400);

  const ok = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'card', card: CARD, created_at: '2000-01-01T00:00:00.000Z' }, client);
  assert.equal(ok.status, 201);
  assert.ok(Date.parse(ok.body.created_at) > Date.parse('2020-01-01T00:00:00.000Z'));
  assert.equal(ok.body.payment_status, 'paid');
  assert.equal(ok.body.payment.card_last4, '4242');
  assert.equal(ok.body.total, 1900);
  assert.equal(ok.body.lines[0].label, 'Menu Midi');
  assert.equal((await call('GET', `/orders/${ok.body.id}`, null, client)).status, 200);
  assert.equal((await call('GET', `/orders/${ok.body.id}`, null, admin)).status, 403);
  assert.equal((await call('GET', `/admin/orders/${ok.body.id}`, null, admin)).status, 200);
  assert.equal((await call('GET', `/admin/orders/${ok.body.id}`, null, client)).status, 403);
  assert.equal((await call('GET', `/admin/orders/${ok.body.id}`)).status, 401);
  const menuLineId = db.prepare('SELECT id FROM order_lines WHERE order_id=? AND menu_id IS NOT NULL').get(ok.body.id).id;
  assert.ok(db.prepare('SELECT COUNT(*) AS n FROM order_line_components WHERE order_line_id=?').get(menuLineId).n > 0);

  const history = (await call('GET', '/orders', null, client)).body;
  assert.equal(history.length, 2);
  assert.equal((await call('GET', '/cart', null, client)).body.count, 0);
});

test('annulation client et cycle de vie administrateur', async () => {
  const [last, first] = (await call('GET', '/orders', null, client)).body;
  const cancel = await call('POST', `/orders/${last.id}/cancel`, null, client);
  assert.equal(cancel.body.status, 'cancelled');
  assert.equal(cancel.body.payment_status, 'refunded');

  assert.equal((await call('PATCH', `/admin/orders/${first.id}/status`, { status: 'delivered' }, admin)).status, 409);
  for (const s of ['confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered']) {
    assert.equal((await call('PATCH', `/admin/orders/${first.id}/status`, { status: s }, admin)).status, 200, s);
  }
  const me = (await call('GET', '/me', null, client)).body;
  assert.equal(me.points, Math.floor(first.total / 100));
  assert.equal((await call('POST', `/orders/${first.id}/cancel`, null, client)).status, 409);

  const rev = await call('POST', `/orders/${first.id}/review`, { rating: 5, comment: 'Délicieux' }, client);
  assert.equal(rev.body.review.rating, 5);
  assert.equal((await call('POST', `/orders/${first.id}/review`, { rating: 4 }, client)).status, 409);

  const stats = (await call('GET', '/admin/stats', null, admin)).body;
  assert.ok(stats.orders >= 1 && stats.revenue > 0 && stats.top_items.length > 0);
});

test('commander à nouveau et favoris', async () => {
  const [o] = (await call('GET', '/orders', null, client)).body;
  const re = (await call('POST', `/orders/${o.id}/reorder`, null, client)).body;
  assert.ok(re.cart.count > 0);
  const item = (await call('GET', '/items')).body[0];
  assert.equal((await call('PUT', `/favorites/${item.id}`, null, client)).status, 204);
  assert.equal((await call('GET', '/favorites', null, client)).body.length, 1);
  assert.equal((await call('DELETE', `/favorites/${item.id}`, null, client)).status, 204);
});

test('administration : CRUD catégories, articles, menus, promos', async () => {
  const cat = (await call('POST', '/admin/categories', { name: 'Salades', emoji: '🥬' }, admin)).body;
  assert.equal((await call('POST', '/admin/categories', { name: 'Salades' }, admin)).status, 409);
  const item = (await call('POST', '/admin/items', { category_id: cat.id, name: 'Salade César', price: 1300, vegetarian: false }, admin)).body;
  assert.equal((await call('DELETE', `/admin/categories/${cat.id}`, null, admin)).status, 409);
  assert.equal((await call('PUT', `/admin/items/${item.id}`, { ...item, price: 1400 }, admin)).body.price, 1400);
  assert.equal((await call('PATCH', `/admin/items/${item.id}/availability`, { available: false }, admin)).status, 204);
  assert.equal((await call('POST', '/cart/lines', { item_id: item.id }, client)).status, 409); // épuisé

  const menu = (await call('POST', '/admin/menus', { name: 'Menu Test', price: 1000, items: [{ item_id: item.id, qty: 1 }] }, admin)).body;
  assert.equal(menu.items.length, 1);
  const menuRefusal = await call('DELETE', `/admin/items/${item.id}`, null, admin);
  assert.equal(menuRefusal.status, 409);
  assert.match(menuRefusal.body.error, /utilisé dans/);
  assert.ok((await call('GET', '/items')).body.some((x) => x.id === item.id));
  assert.equal((await call('POST', '/admin/menus', { name: 'Vide', price: 1, items: [] }, admin)).status, 400);
  assert.equal((await call('DELETE', `/admin/menus/${menu.id}`, null, admin)).status, 204);
  await call('PATCH', `/admin/stock/items/${item.id}`, { quantity: 1 }, admin); // mouvement d'ajustement conservé
  const historyRefusal = await call('DELETE', `/admin/items/${item.id}`, null, admin);
  assert.equal(historyRefusal.status, 409);
  assert.match(historyRefusal.body.error, /mouvements, réservations/);
  assert.ok((await call('GET', `/items/${item.id}`)).body);

  assert.equal((await call('POST', '/admin/promos', { code: 'ete20', type: 'percent', value: 20 }, admin)).status, 201);
  assert.equal((await call('POST', '/admin/promos', { code: 'bad', type: 'percent', value: 150 }, admin)).status, 400);
  assert.equal((await call('DELETE', `/admin/categories/${cat.id}`, null, admin)).status, 409);
});

test('menu historique incomplet reste lisible dans catalogue et panier, mais ne peut être commandé', async () => {
  const item = (await call('GET', '/items')).body.find((x) => x.name === 'Classic');
  const menu = (await call('POST', '/admin/menus', { name: 'Menu composant manquant', price: 1000,
    items: [{ item_id: item.id, qty: 1 }] }, admin)).body;
  assert.equal((await call('POST', '/cart/lines', { menu_id: menu.id }, client)).status, 201);

  // Simule une ancienne base où une suppression en cascade a laissé une recette vide.
  db.prepare('DELETE FROM menu_items WHERE menu_id=?').run(menu.id);
  const catalogMenu = (await call('GET', '/menus')).body.find((x) => x.id === menu.id);
  assert.equal(catalogMenu.available, false);
  assert.equal(catalogMenu.stock_shortages[0].reason, 'missing_components');

  const cart = await call('GET', '/cart', null, client);
  assert.equal(cart.status, 200);
  assert.equal(cart.body.stock_sufficient, false);
  assert.equal(cart.body.stock_insufficiencies[0].reason, 'missing_components');
  assert.equal((await call('POST', '/cart/lines', { menu_id: menu.id }, client)).status, 409);
  const before = (await call('GET', '/orders', null, client)).body.length;
  assert.equal((await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client)).status, 409);
  assert.equal((await call('GET', '/orders', null, client)).body.length, before);
  assert.equal((await call('GET', '/cart', null, client)).body.count, cart.body.count);
  await call('DELETE', '/cart', null, client);
  await call('DELETE', `/admin/menus/${menu.id}`, null, admin);
});

test('stock : réservation espèces, annulation, consommation carte idempotente et menu atomique', async () => {
  const items = (await call('GET', '/items')).body;
  const pizza = items.find((i) => i.name === 'Margherita');
  await call('DELETE', '/cart', null, client);
  assert.equal((await call('GET', '/admin/stock', null, client)).status, 403);
  assert.equal((await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 2 }, client)).status, 403);
  for (const value of [true, false, [], {}, null, 1.5, '', '  ']) assert.throws(() => reqInt(value, 'Quantité', { min: 0 }));
  assert.equal(reqInt('12', 'Quantité', { min: 0 }), 12);
  assert.equal((await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: true }, admin)).status, 400);
  assert.equal((await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: '' }, admin)).status, 400);
  assert.equal((await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 2, low_stock_threshold: false }, admin)).status, 400);
  assert.equal((await call('PATCH', '/admin/stock/items/nope', { quantity: 2 }, admin)).status, 400);
  assert.equal((await call('PATCH', `/admin/stock/items/${pizza.id}`, undefined, admin)).status, 400);
  assert.throws(() => stock.setQuantity(pizza.id, true));
  assert.throws(() => stock.setQuantity(pizza.id, 2, 'test', false));
  assert.equal((await call('POST', '/cart/lines', { item_id: true }, client)).status, 400);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 2, low_stock_threshold: 3 }, admin);
  let catalogItem = (await call('GET', `/items/${pizza.id}`)).body;
  assert.equal(catalogItem.stock_status, 'low');
  assert.equal(catalogItem.available, true);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 0, low_stock_threshold: 3 }, admin);
  catalogItem = (await call('GET', `/items/${pizza.id}`)).body;
  assert.equal(catalogItem.stock_status, 'out');
  assert.equal(catalogItem.available, false);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 2, low_stock_threshold: 3 }, admin);
  await call('PATCH', `/admin/items/${pizza.id}/availability`, { available: false }, admin);
  catalogItem = (await call('GET', `/items/${pizza.id}`)).body;
  assert.equal(catalogItem.stock_status, 'low');
  assert.equal(catalogItem.manually_available, false);
  assert.equal(catalogItem.available, false);
  await call('PATCH', `/admin/items/${pizza.id}/availability`, { available: true }, admin);
  await call('POST', '/cart/lines', { item_id: pizza.id }, client);
  assert.equal((await call('POST', '/orders', { order_type: 'pickup', payment_method: 'card',
    card: { ...CARD, number: '4000 0000 0000 0002' } }, client)).status, 402);
  let row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.deepEqual([row.quantity, row.reserved], [2, 0]);
  await call('DELETE', '/cart', null, client);
  await call('POST', '/cart/lines', { item_id: pizza.id, qty: 2 }, client);
  const cash = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client);
  assert.equal(cash.status, 201);
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.deepEqual([row.quantity, row.reserved, row.available], [2, 2, 0]);
  const movementCount = db.prepare('SELECT COUNT(*) n FROM stock_movements WHERE order_id=?').get(cash.body.id).n;
  assert.equal(tx(() => stock.reserve(cash.body.id, [{ item_id: pizza.id, qty: 1 }, { item_id: pizza.id, qty: 1 }])).idempotent, true);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM stock_movements WHERE order_id=?').get(cash.body.id).n, movementCount);
  assert.throws(() => tx(() => stock.reserve(cash.body.id, [{ item_id: pizza.id, qty: 1 }])), (err) => err.status === 409);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM stock_movements WHERE order_id=?').get(cash.body.id).n, movementCount);
  assert.equal((await call('POST', '/cart/lines', { item_id: pizza.id }, client)).status, 409);
  assert.equal((await call('POST', `/orders/${cash.body.id}/cancel`, null, client)).status, 200);
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.deepEqual([row.quantity, row.reserved, row.available], [2, 0, 2]);

  await call('POST', '/cart/lines', { item_id: pizza.id }, client);
  const paid = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'card', card: CARD }, client);
  assert.equal(paid.body.payment_status, 'paid');
  const paymentId = db.prepare('SELECT id FROM payments WHERE order_id=?').get(paid.body.id).id;
  tx(() => stock.consume(paid.body.id, paymentId));
  tx(() => stock.consume(paid.body.id, paymentId));
  assert.equal(tx(() => stock.reserve(paid.body.id, [{ item_id: pizza.id, qty: 1 }])).idempotent, true);
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.deepEqual([row.quantity, row.reserved], [1, 0]);
  tx(() => stock.restock(paid.body.id, paymentId));
  tx(() => stock.restock(paid.body.id, paymentId));
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.equal(row.quantity, 2);
  assert.equal((await call('POST', `/orders/${paid.body.id}/cancel`, null, client)).body.payment_status, 'refunded');
  assert.equal((await call('POST', `/orders/${paid.body.id}/cancel`, null, client)).status, 409);
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.equal(row.quantity, 2);

  const menu = (await call('GET', '/menus')).body[0];
  const component = menu.items[0].item_id;
  await call('POST', '/cart/lines', { menu_id: menu.id }, client);
  await call('PATCH', `/admin/stock/items/${component}`, { quantity: 0 }, admin);
  assert.equal((await call('POST', '/cart/lines', { item_id: component }, client)).status, 409);
  const failed = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client);
  assert.equal(failed.status, 409);
  assert.equal((await call('GET', '/cart', null, client)).body.count, 1);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM stock_reservations WHERE status='reserved'").get().n, 0);

  await call('DELETE', '/cart', null, client);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 3, low_stock_threshold: 1 }, admin);
  await call('PATCH', `/admin/stock/items/${component}`, { quantity: 2, low_stock_threshold: 1 }, admin);
  const overlapA = (await call('POST', '/admin/menus', { name: 'Chevauchement A', price: 1000,
    items: [{ item_id: pizza.id, qty: 1 }, { item_id: component, qty: 2 }] }, admin)).body;
  const overlapB = (await call('POST', '/admin/menus', { name: 'Chevauchement B', price: 1000,
    items: [{ item_id: pizza.id, qty: 2 }] }, admin)).body;
  await call('POST', '/cart/lines', { menu_id: overlapA.id }, client);
  await call('POST', '/cart/lines', { menu_id: overlapB.id }, client);
  const multipleMenus = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client);
  assert.equal(multipleMenus.status, 201);
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.deepEqual([row.quantity, row.reserved], [3, 3]);
  const componentRow = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === component);
  assert.deepEqual([componentRow.quantity, componentRow.reserved], [2, 2]);
  await call('POST', `/orders/${multipleMenus.body.id}/cancel`, null, client);

  await call('DELETE', '/cart', null, client);
  await call('POST', '/cart/lines', { item_id: pizza.id }, client);
  const cashDelivery = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client);
  for (const status of ['confirmed', 'preparing', 'ready', 'delivered']) {
    assert.equal((await call('PATCH', `/admin/orders/${cashDelivery.body.id}/status`, { status }, admin)).status, 200);
  }
  assert.equal((await call('PATCH', `/admin/orders/${cashDelivery.body.id}/status`, { status: 'delivered' }, admin)).status, 409);
  row = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === pizza.id);
  assert.deepEqual([row.quantity, row.reserved], [2, 0]);

  await call('DELETE', '/cart', null, client);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 4, low_stock_threshold: 1 }, admin);
  await call('POST', '/cart/lines', { menu_id: overlapB.id, qty: 2 }, client);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 3, low_stock_threshold: 1 }, admin);
  assert.equal((await call('GET', '/cart', null, client)).body.stock_sufficient, false);
  assert.equal((await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client)).status, 409);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM stock_reservations WHERE status='reserved'").get().n, 0);

  await call('DELETE', '/cart', null, client);
  await call('PATCH', `/admin/stock/items/${component}`, { quantity: 0, low_stock_threshold: 1 }, admin);
  assert.equal((await call('POST', '/cart/lines', { menu_id: overlapA.id }, client)).status, 409);
  await call('PATCH', `/admin/stock/items/${pizza.id}`, { quantity: 1, low_stock_threshold: 1 }, admin);
  const summary = (await call('GET', '/admin/stats', null, admin)).body.stock;
  assert.ok(summary.low_stock >= 1);
  assert.ok(summary.out_of_stock >= 1);
  assert.ok(summary.available_items >= 0);
  assert.ok(summary.total_quantity >= 0);
  assert.ok(summary.restock_items.some((x) => x.item_id === component));
});

test('historique de commande : accès isolé, transitions et atomicité', async () => {
  const target = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.reserved === 0);
  assert.ok(target);
  await call('PATCH', `/admin/stock/items/${target.item_id}`, { quantity: Math.max(target.quantity, 20) }, admin);
  await call('POST', '/cart/lines', { item_id: target.item_id }, client);
  const created = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client);
  assert.equal(created.status, 201);
  let events = (await call('GET', `/orders/${created.body.id}/history`, null, client)).body;
  assert.equal(events.length, 1);
  assert.deepEqual([events[0].old_status, events[0].new_status, events[0].actor_role, events[0].actor_user_id],
    [null, 'pending', 'customer', created.body.user_id]);
  assert.throws(() => db.prepare('DELETE FROM orders WHERE id=?').run(created.body.id));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM order_status_history WHERE order_id=?').get(created.body.id).n, 1);

  const other = await call('POST', '/auth/register', { name: 'Other Client', email: 'other-history@x.io', password: 'motdepasse1' });
  assert.equal(other.status, 201);
  const otherToken = await login('other-history@x.io', 'motdepasse1');
  assert.equal((await call('GET', `/orders/${created.body.id}/history`, null, otherToken)).status, 404);
  assert.equal((await call('GET', `/orders/not-an-id/history`, null, client)).status, 400);
  assert.equal((await call('GET', `/admin/orders/${created.body.id}/history`, null, client)).status, 403);
  assert.equal((await call('GET', `/admin/orders/${created.body.id}/history`, null, admin)).status, 200);

  assert.equal((await call('POST', `/orders/${created.body.id}/cancel`, null, client)).status, 200);
  assert.equal((await call('POST', `/orders/${created.body.id}/cancel`, null, client)).status, 409);
  events = (await call('GET', `/orders/${created.body.id}/history`, null, client)).body;
  assert.equal(events.length, 2);
  assert.deepEqual([events[1].old_status, events[1].new_status, events[1].actor_role], ['pending', 'cancelled', 'customer']);

  await call('POST', '/cart/lines', { item_id: target.item_id }, client);
  const adminOrder = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'cash' }, client);
  assert.equal(adminOrder.status, 201);
  assert.equal((await call('PATCH', `/admin/orders/${adminOrder.body.id}/status`, { status: 'delivered' }, admin)).status, 409);
  assert.equal((await call('GET', `/admin/orders/${adminOrder.body.id}/history`, null, admin)).body.length, 1);

  for (const status of ['confirmed', 'preparing', 'ready']) {
    assert.equal((await call('PATCH', `/admin/orders/${adminOrder.body.id}/status`, { status }, admin)).status, 200);
  }
  assert.equal((await call('PATCH', `/admin/orders/${adminOrder.body.id}/status`, { status: 'preparing' }, admin)).status, 409);
  const beforeFailedDelivery = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === target.item_id);
  const pointsBeforeFailedDelivery = db.prepare('SELECT points FROM users WHERE id=?').get(created.body.user_id).points;
  db.exec(`CREATE TRIGGER fail_order_history BEFORE INSERT ON order_status_history
    WHEN NEW.order_id=${adminOrder.body.id} AND NEW.new_status='delivered'
    BEGIN SELECT RAISE(ABORT, 'history failure fixture'); END`);
  const originalConsoleError = console.error;
  console.error = () => {};
  let failedDelivery;
  try { failedDelivery = await call('PATCH', `/admin/orders/${adminOrder.body.id}/status`, { status: 'delivered' }, admin); }
  finally { console.error = originalConsoleError; }
  assert.equal(failedDelivery.status, 500);
  assert.equal((await call('GET', `/orders/${adminOrder.body.id}`, null, client)).body.status, 'ready');
  assert.equal((await call('GET', `/admin/orders/${adminOrder.body.id}/history`, null, admin)).body.length, 4);
  const afterFailedDelivery = (await call('GET', '/admin/stock', null, admin)).body.find((x) => x.item_id === target.item_id);
  assert.deepEqual([afterFailedDelivery.quantity, afterFailedDelivery.reserved], [beforeFailedDelivery.quantity, beforeFailedDelivery.reserved]);
  assert.equal(db.prepare('SELECT points FROM users WHERE id=?').get(created.body.user_id).points, pointsBeforeFailedDelivery);
  db.exec('DROP TRIGGER fail_order_history');

  assert.equal((await call('PATCH', `/admin/orders/${adminOrder.body.id}/status`, { status: 'delivered' }, admin)).status, 200);
  assert.equal((await call('PATCH', `/admin/orders/${adminOrder.body.id}/status`, { status: 'delivered' }, admin)).status, 409);
  events = (await call('GET', `/admin/orders/${adminOrder.body.id}/history`, null, admin)).body;
  assert.equal(events.length, 5);
  assert.deepEqual([events[4].old_status, events[4].new_status, events[4].actor_role], ['ready', 'delivered', 'admin']);
  assert.equal(events[4].actor_user_id, db.prepare('SELECT id FROM users WHERE role=?').get('admin').id);
  assert.match(events[0].created_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
});

test('approvisionnement fournisseur : paramètres, doublons, réception et stock physique', async () => {
  const category = (await call('POST', '/admin/categories', { name: 'Approvisionnement test' }, admin)).body;
  const item = (await call('POST', '/admin/items', { category_id: category.id, name: 'Article fournisseur test', price: 500 }, admin)).body;
  const stockBefore = (await call('GET', '/admin/stock', null, admin)).body.find((row) => row.item_id === item.id).quantity;

  assert.equal((await call('GET', `/admin/supply/items/${item.id}`, null, client)).status, 403);
  assert.equal((await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: 4, is_promotion: true }, client)).status, 403);
  assert.equal((await call('POST', '/admin/supplier-orders', { item_id: item.id, quantity: 6 }, client)).status, 403);
  assert.equal((await call('GET', '/admin/supply/items/999999', null, admin)).status, 404);

  assert.equal((await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: 0, is_promotion: true }, admin)).status, 400);
  assert.equal((await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: 366, is_promotion: true }, admin)).status, 400);
  assert.equal((await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: 4, is_promotion: 'maybe' }, admin)).status, 400);
  const settings = await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: 4, is_promotion: true }, admin);
  assert.equal(settings.status, 200);
  assert.deepEqual([settings.body.lead_time_days, settings.body.is_promotion, settings.body.incoming_quantity], [4, 1, 0]);
  const updated = await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: 7, is_promotion: false }, admin);
  assert.deepEqual([updated.body.lead_time_days, updated.body.is_promotion], [7, 0]);
  assert.equal((await call('PUT', `/admin/supply/items/${item.id}`, { lead_time_days: null, is_promotion: null }, admin)).body.lead_time_days, null);

  for (const quantity of [0, -1, 1000001, 1.5, true]) {
    assert.equal((await call('POST', '/admin/supplier-orders', { item_id: item.id, quantity }, admin)).status, 400);
  }
  for (const expected_at of ['2030-02-30', '30/12/2030', '2030-2-01']) {
    assert.equal((await call('POST', '/admin/supplier-orders', { item_id: item.id, quantity: 6, expected_at }, admin)).status, 400);
  }
  const created = await call('POST', '/admin/supplier-orders', { item_id: item.id, quantity: 6, expected_at: '2030-12-30' }, admin);
  assert.equal(created.status, 201);
  assert.equal((await call('POST', '/admin/supplier-orders', { item_id: item.id, quantity: 6, expected_at: '2030-12-30' }, admin)).status, 409);
  assert.equal((await call('GET', '/admin/supply/items/' + item.id, null, admin)).body.incoming_quantity, 6);
  assert.equal((await call('GET', '/admin/supplier-orders?status=invalid', null, admin)).status, 400);
  assert.equal((await call('PATCH', `/admin/supplier-orders/${created.body.id}`, { quantity: 8, expected_at: '2031-01-05' }, admin)).body.quantity, 8);

  const stockStillBeforeReceipt = (await call('GET', '/admin/stock', null, admin)).body.find((row) => row.item_id === item.id).quantity;
  assert.equal(stockStillBeforeReceipt, stockBefore);
  const received = await call('PATCH', `/admin/supplier-orders/${created.body.id}/status`, { status: 'received' }, admin);
  assert.equal(received.body.status, 'received');
  assert.equal(received.body.received_at?.slice(0, 10), new Date().toISOString().slice(0, 10));
  const stockAfterReceipt = (await call('GET', '/admin/stock', null, admin)).body.find((row) => row.item_id === item.id).quantity;
  assert.equal(stockAfterReceipt, stockBefore + 8);
  assert.equal((await call('PATCH', `/admin/supplier-orders/${created.body.id}/status`, { status: 'received' }, admin)).status, 409);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_movements WHERE item_id=? AND note=?").get(item.id, `Réception fournisseur #${created.body.id}`).n, 1);

  const cancelled = await call('POST', '/admin/supplier-orders', { item_id: item.id, quantity: 3 }, admin);
  assert.equal(cancelled.status, 201);
  assert.equal((await call('PATCH', `/admin/supplier-orders/${cancelled.body.id}/status`, { status: 'cancelled' }, admin)).body.status, 'cancelled');
  assert.equal((await call('GET', `/admin/supply/items/${item.id}`, null, admin)).body.incoming_quantity, 0);
  assert.equal((await call('GET', '/admin/stock', null, admin)).body.find((row) => row.item_id === item.id).quantity, stockAfterReceipt);
});
