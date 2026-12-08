process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server/index');

let server, base;
before(() => new Promise((ok) => { server = createApp().listen(0, () => { base = `http://localhost:${server.address().port}/api`; ok(); }); }));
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
  const reg = await call('POST', '/auth/register', { name: 'Test User', email: 'test@x.io', password: 'motdepasse1' });
  assert.equal(reg.status, 201);
  assert.equal((await call('POST', '/auth/register', { name: 'Test User', email: 'test@x.io', password: 'motdepasse1' })).status, 409);
  assert.equal((await call('POST', '/auth/register', { name: 'T', email: 'bad', password: '1' })).status, 400);
  assert.equal((await call('POST', '/auth/login', { email: 'test@x.io', password: 'faux' })).status, 401);
  client = await login('client@mon-resto.local', 'Client123!');
  admin = await login('admin@mon-resto.local', 'Admin123!');
  assert.equal((await call('GET', '/admin/stats', null, client)).status, 403);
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

  const ok = await call('POST', '/orders', { order_type: 'pickup', payment_method: 'card', card: CARD }, client);
  assert.equal(ok.status, 201);
  assert.equal(ok.body.payment_status, 'paid');
  assert.equal(ok.body.payment.card_last4, '4242');
  assert.equal(ok.body.total, 1900);
  assert.equal(ok.body.lines[0].label, 'Menu Midi');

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
  assert.equal((await call('POST', '/admin/menus', { name: 'Vide', price: 1, items: [] }, admin)).status, 400);
  assert.equal((await call('DELETE', `/admin/menus/${menu.id}`, null, admin)).status, 204);

  assert.equal((await call('POST', '/admin/promos', { code: 'ete20', type: 'percent', value: 20 }, admin)).status, 201);
  assert.equal((await call('POST', '/admin/promos', { code: 'bad', type: 'percent', value: 150 }, admin)).status, 400);
  assert.equal((await call('DELETE', `/admin/items/${item.id}`, null, admin)).status, 204);
  assert.equal((await call('DELETE', `/admin/categories/${cat.id}`, null, admin)).status, 204);
});
