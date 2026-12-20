'use strict';

const TEST_CATALOG = Object.freeze({
  categories: ['Entrées E2E', 'Pizzas E2E', 'Burgers E2E'],
  items: {
    pizza: 'Pizza Soleil E2E',
    vegetarian: 'Salade Verte E2E',
    nonVegetarian: 'Burger Maison E2E',
    unavailable: 'Plat Rupture E2E',
  },
  menu: 'Formule Midi E2E',
  prices: { pizza: 1234, vegetarian: 876, nonVegetarian: 1420, unavailable: 990, menu: 2450 },
});

/** Seed only the newly-created E2E database; called after the runner's path guard. */
function seedTestDatabase(db, { scenario = 'TEST-01' } = {}) {
  db.exec('BEGIN IMMEDIATE');
  try {
    // This sentinel makes createApp() skip the regular demo-data seed.
    db.prepare(`INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'customer')`)
      .run('E2E Fixture', 'catalog-fixture@example.invalid', 'unused-e2e-password-hash');

    const insertCategory = db.prepare('INSERT INTO categories (name,description,emoji,position) VALUES (?,?,?,?)');
    const categoryIds = new Map();
    TEST_CATALOG.categories.forEach((name, index) => {
      categoryIds.set(name, Number(insertCategory.run(name, 'Catégorie de test déterministe', '•', index).lastInsertRowid));
    });

    const image = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
    const insertItem = db.prepare(`INSERT INTO items
      (category_id,name,description,price,emoji,available,vegetarian,spicy,image)
      VALUES (?,?,?,?,?,1,?,?,?)`);
    const items = [
      [TEST_CATALOG.categories[1], TEST_CATALOG.items.pizza, 'Pizza de fixture', TEST_CATALOG.prices.pizza, '🍕', 1, 0, image],
      [TEST_CATALOG.categories[0], TEST_CATALOG.items.vegetarian, 'Salade de fixture', TEST_CATALOG.prices.vegetarian, '🥗', 1, 0, '/e2e-missing-image.jpg'],
      [TEST_CATALOG.categories[2], TEST_CATALOG.items.nonVegetarian, 'Burger de fixture', TEST_CATALOG.prices.nonVegetarian, '🍔', 0, 0, null],
    ];
    if (scenario === 'TEST-02') {
      items.push([TEST_CATALOG.categories[0], TEST_CATALOG.items.unavailable, 'Produit avec stock nul pour TEST-02', TEST_CATALOG.prices.unavailable, '🥘', 0, 0, image]);
    }
    const itemIds = new Map();
    for (const [category, name, description, price, emoji, vegetarian, spicy, photo] of items) {
      itemIds.set(name, Number(insertItem.run(categoryIds.get(category), name, description, price, emoji, vegetarian, spicy, photo).lastInsertRowid));
    }
    const insertStock = db.prepare('INSERT INTO stock (item_id,quantity,reserved,low_stock_threshold) VALUES (?,?,0,3)');
    for (const [name, id] of itemIds) {
      const quantity = name === TEST_CATALOG.items.unavailable ? 0
        : ['TEST-04', 'TEST-05', 'TEST-06'].includes(scenario) && name === TEST_CATALOG.items.pizza ? 2 : 20;
      insertStock.run(id, quantity);
    }

    const menuId = Number(db.prepare(`INSERT INTO menus (name,description,price,emoji,image)
      VALUES (?,?,?,'🍽',?)`).run(TEST_CATALOG.menu, 'Menu composé de deux produits de fixture.', TEST_CATALOG.prices.menu, image).lastInsertRowid);
    const addMenuItem = db.prepare('INSERT INTO menu_items (menu_id,item_id,qty) VALUES (?,?,?)');
    addMenuItem.run(menuId, itemIds.get(TEST_CATALOG.items.pizza), 1);
    addMenuItem.run(menuId, itemIds.get(TEST_CATALOG.items.vegetarian), 1);

    if (scenario === 'TEST-07') seedOrderHistoryScenario(db, itemIds.get(TEST_CATALOG.items.pizza));
    if (scenario === 'TEST-08') seedComplaintUiScenario(db, itemIds.get(TEST_CATALOG.items.pizza));
    if (scenario === 'TEST-09') seedProfileUiScenario(db);
    if (scenario === 'TEST-10') seedTextSqlUiScenario(db);
    if (scenario === 'PHASE-2C') seedTextSqlUiScenario(db);

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function seedComplaintUiScenario(db, itemId) {
  const { hashPassword } = require('../../../server/lib/auth');
  const customerId = Number(db.prepare(`INSERT INTO users (name,email,password_hash,role,phone,address)
    VALUES (?,?,?,'customer',?,?)`).run(
    'Client Réclamation E2E', 'complaint-ui@example.invalid', hashPassword('e2e-complaint-password-01'),
    '+216 20 000 008', 'Adresse TEST08',
  ).lastInsertRowid);
  const item = db.prepare('SELECT name,price,emoji FROM items WHERE id=?').get(itemId);
  const orderId = Number(db.prepare(`INSERT INTO orders
    (user_id,status,order_type,phone,subtotal,total,payment_method,payment_status,created_at,updated_at)
    VALUES (?,'delivered','pickup','+216 20 000 008',?,?, 'cash','paid','2026-12-01T10:00:00.000Z','2026-12-01T10:00:00.000Z')`)
    .run(customerId, item.price, item.price).lastInsertRowid);
  db.prepare(`INSERT INTO order_lines (order_id,item_id,menu_id,label,emoji,unit_price,qty,line_total)
    VALUES (?, ?, NULL, ?, ?, ?, 1, ?)`)
    .run(orderId, itemId, item.name, item.emoji, item.price, item.price);
  db.prepare(`INSERT INTO payments (order_id,method,status,amount,created_at)
    VALUES (?,'cash','paid',?,'2026-12-01T10:00:00.000Z')`).run(orderId, item.price);
  db.prepare(`INSERT INTO order_status_history (order_id,old_status,new_status,actor_user_id,actor_role,created_at)
    VALUES (?,NULL,'delivered',?,'customer','2026-12-01T10:00:00.000Z')`).run(orderId, customerId);
}

function seedProfileUiScenario(db) {
  const { hashPassword } = require('../../../server/lib/auth');
  const insert = db.prepare(`INSERT INTO users (name,email,password_hash,role,phone,address)
    VALUES (?,?,?,'customer',?,?)`);
  insert.run('Client Profil A E2E', 'profile-ui-a@example.invalid', hashPassword('e2e-profile-password-01'),
    '11111111', 'Adresse synthétique A');
  insert.run('Client Profil B E2E', 'profile-ui-b@example.invalid', hashPassword('e2e-profile-password-02'),
    '22222222', 'Adresse synthétique B');
}

function seedTextSqlUiScenario(db) {
  const { hashPassword } = require('../../../server/lib/auth');
  db.prepare(`INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,'admin')`).run('Administrateur Text SQL E2E', 'textsql-admin@example.invalid',
    hashPassword('e2e-textsql-admin-01'));
}

function seedOrderHistoryScenario(db, itemId) {
  const { hashPassword } = require('../../../server/lib/auth');
  const orderHistory = require('../../../server/lib/orderHistory');
  const { transitionOrder } = require('../../../server/lib/orderService');
  const addUser = db.prepare('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)');
  const customer1 = Number(addUser.run('Client Historique E2E', 'history-one@example.invalid', hashPassword('e2e-history-password-01'), 'customer').lastInsertRowid);
  const customer2 = Number(addUser.run('Autre Client E2E', 'history-two@example.invalid', hashPassword('e2e-history-password-02'), 'customer').lastInsertRowid);
  const emptyCustomer = Number(addUser.run('Client Sans Commande E2E', 'history-empty@example.invalid', hashPassword('e2e-history-password-03'), 'customer').lastInsertRowid);
  const adminId = Number(addUser.run('Administrateur Historique E2E', 'history-admin@example.invalid', hashPassword('e2e-history-admin-01'), 'admin').lastInsertRowid);
  const insertOrder = db.prepare(`INSERT INTO orders
    (user_id,status,order_type,phone,subtotal,total,payment_method,payment_status,created_at,updated_at)
    VALUES (?,'pending','pickup','+216 20 000 007',?,?, 'cash','pending',?,?)`);
  const insertLine = db.prepare(`INSERT INTO order_lines
    (order_id,item_id,menu_id,label,emoji,unit_price,qty,line_total) VALUES (?, ?, NULL, ?, '🍕', ?, 1, ?)`);
  const insertPayment = db.prepare(`INSERT INTO payments (order_id,method,status,amount,created_at) VALUES (?,'cash','pending',?,?)`);

  function createOrder(userId, createdAt, statusChanges = []) {
    const price = db.prepare('SELECT price,name FROM items WHERE id=?').get(itemId);
    const orderId = Number(insertOrder.run(userId, price.price, price.price, createdAt, createdAt).lastInsertRowid);
    insertLine.run(orderId, itemId, price.name, price.price, price.price);
    insertPayment.run(orderId, price.price, createdAt);
    orderHistory.record(orderId, null, 'pending', { userId, role: 'customer', at: createdAt });
    let previous = 'pending';
    for (const [next, at] of statusChanges) {
      transitionOrder({ orderId, to: next, actor: { userId: adminId, role: 'admin' }, at });
      previous = next;
    }
    return { id: orderId, status: previous };
  }

  createOrder(customer1, '2026-10-01T10:00:00.000Z', [
    ['confirmed', '2026-10-01T10:05:00.000Z'],
    ['preparing', '2026-10-01T10:10:00.000Z'],
  ]);
  createOrder(customer1, '2026-10-02T11:00:00.000Z');
  createOrder(customer2, '2026-10-03T12:00:00.000Z', [
    ['confirmed', '2026-10-03T12:05:00.000Z'],
  ]);
  // The third customer deliberately has no orders to exercise the empty state.
  void emptyCustomer;
}

module.exports = { TEST_CATALOG, seedTestDatabase };
