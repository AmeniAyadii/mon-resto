const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function runDatabaseMigrations(file) {
  const script = `
    const p=require.resolve('./server/lib/db');
    let m=require(p), first=m.db.prepare('SELECT version,name FROM schema_migrations ORDER BY version').all();
    m.db.close(); delete require.cache[p];
    m=require(p); const second=m.db.prepare('SELECT version,name FROM schema_migrations ORDER BY version').all();
    const data={first,second,user:m.db.prepare('SELECT name FROM users WHERE id=1').get(),
      item:m.db.prepare('SELECT name,image FROM items WHERE id=1').get(),
      category:m.db.prepare('SELECT image FROM categories WHERE id=1').get(),
      menu:m.db.prepare('SELECT image FROM menus WHERE id=1').get(),
      stock:m.db.prepare('SELECT quantity,reserved,low_stock_threshold FROM stock WHERE item_id=1').get(),
      supply:m.db.prepare('SELECT lead_time_days,is_promotion FROM item_supply_settings WHERE item_id=1').get() || null,
      supplierOrders:m.db.prepare('SELECT COUNT(*) AS n FROM supplier_orders').get().n,
      menuSnapshotTable:!!m.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='order_line_components'").get(),
      complaintsTable:!!m.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='complaints'").get(),
      complaintsCount:m.db.prepare('SELECT COUNT(*) AS n FROM complaints').get().n,
      history:m.db.prepare('SELECT order_id,old_status,new_status,actor_user_id,actor_role,description,created_at FROM order_status_history ORDER BY id').all(),
      integrity:m.db.prepare('PRAGMA integrity_check').get()};
    console.log(JSON.stringify(data)); m.db.close();
  `;
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, DB_FILE: file },
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
}

function runMigrationAttempt(file) {
  const script = `
    try { require('./server/lib/db'); console.log(JSON.stringify({failed:false})); }
    catch (error) {
      const {DatabaseSync}=require('node:sqlite'); const db=new DatabaseSync(process.env.DB_FILE);
      const result={failed:true,message:error.message,versions:db.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(x=>x.version),
        stock:db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='stock'").get() || null,
        history:db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='order_status_history'").get() || null,
        integrity:db.prepare('PRAGMA integrity_check').get()};
      console.log(JSON.stringify(result)); db.close();
    }
  `;
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, DB_FILE: file }, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
}

function legacySchema(db, { ledger = false, imageColumns = false, version = 2, lowThreshold = false, existingOrderStatus = null } = {}) {
  const hasImage = (table) => Array.isArray(imageColumns) ? imageColumns.includes(table) : imageColumns;
  if (ledger) {
    db.exec(`CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT DEFAULT (datetime('now')));
      INSERT INTO schema_migrations(version,name) VALUES ${Array.from({ length: version }, (_, i) => `(${i + 1},'fixture-v${i + 1}')`).join(',')};`);
  }
  db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer', points INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
    INSERT INTO users(id,name,email,password_hash) VALUES (1,'Legacy user','legacy@example.test','hash');
    CREATE TABLE categories (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT, emoji TEXT, position INTEGER NOT NULL DEFAULT 0${hasImage('categories') ? ', image TEXT' : ''});
    ${hasImage('categories') ? "INSERT INTO categories(id,name,image) VALUES (1,'Legacy category','category.png');" : "INSERT INTO categories(id,name) VALUES (1,'Legacy category');"}
    CREATE TABLE items (id INTEGER PRIMARY KEY, category_id INTEGER NOT NULL, name TEXT NOT NULL, description TEXT, price INTEGER NOT NULL,
      emoji TEXT, available INTEGER NOT NULL DEFAULT 1, vegetarian INTEGER NOT NULL DEFAULT 0, spicy INTEGER NOT NULL DEFAULT 0${hasImage('items') ? ', image TEXT' : ''});
    ${hasImage('items') ? "INSERT INTO items(id,category_id,name,price,image) VALUES (1,1,'Legacy item',100,'item.png');" : "INSERT INTO items(id,category_id,name,price) VALUES (1,1,'Legacy item',100);"}
    CREATE TABLE menus (id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT, price INTEGER NOT NULL, emoji TEXT, active INTEGER NOT NULL DEFAULT 1${hasImage('menus') ? ', image TEXT' : ''});
    ${hasImage('menus') ? "INSERT INTO menus(id,name,price,image) VALUES (1,'Legacy menu',200,'menu.png');" : "INSERT INTO menus(id,name,price) VALUES (1,'Legacy menu',200);"}
    CREATE TABLE orders (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), status TEXT NOT NULL,
      order_type TEXT NOT NULL DEFAULT 'pickup', address TEXT, phone TEXT, note TEXT, subtotal INTEGER NOT NULL DEFAULT 100,
      discount INTEGER NOT NULL DEFAULT 0, delivery_fee INTEGER NOT NULL DEFAULT 0, tax INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL DEFAULT 100, promo_code TEXT, payment_method TEXT NOT NULL DEFAULT 'cash',
      payment_status TEXT NOT NULL DEFAULT 'pending', points_earned INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));`);
  if (existingOrderStatus) db.prepare('INSERT INTO orders(id,user_id,status) VALUES (11,1,?)').run(existingOrderStatus);
  if (ledger) {
    db.exec(`CREATE TABLE stock (item_id INTEGER PRIMARY KEY, quantity INTEGER NOT NULL DEFAULT 0, reserved INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))${lowThreshold ? ', low_stock_threshold INTEGER NOT NULL DEFAULT 10' : ''});
      INSERT INTO stock(item_id,quantity,reserved${lowThreshold ? ',low_stock_threshold' : ''}) VALUES (1,7,2${lowThreshold ? ',5' : ''});`);
  }
}

test('migration versionnée adopte une base historique sans registre sans perdre ses données', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-migration-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'legacy.db');
  const db = new DatabaseSync(file);
  legacySchema(db, { existingOrderStatus: 'preparing' });
  db.close();

  const result = runDatabaseMigrations(file);
  assert.deepEqual(result.first.map((x) => x.version), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(result.second.map((x) => x.version), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(result.user.name, 'Legacy user');
  assert.equal(result.item.name, 'Legacy item');
  assert.equal(result.item.image, null);
  assert.equal(result.stock.quantity, 0);
  assert.equal(result.stock.low_stock_threshold, 10);
  assert.equal(result.supply, null);
  assert.equal(result.supplierOrders, 0);
  assert.equal(result.menuSnapshotTable, true);
  assert.equal(result.complaintsTable, true);
  assert.equal(result.complaintsCount, 0);
  assert.equal(result.history.length, 1);
  assert.deepEqual([result.history[0].order_id, result.history[0].old_status, result.history[0].new_status,
    result.history[0].actor_user_id, result.history[0].actor_role, result.history[0].description],
  [11, null, 'preparing', null, 'system', "Statut observé lors de l'initialisation de l'historique"]);
  assert.equal(result.integrity.integrity_check, 'ok');
});

test('migration complète partiellement présentes image et seuil en version 2', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-migration-v2-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'version-2.db');
  const db = new DatabaseSync(file);
  legacySchema(db, { ledger: true, version: 2, imageColumns: ['categories', 'menus'] });
  db.close();

  const result = runDatabaseMigrations(file);
  assert.deepEqual(result.first.map((x) => x.version), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(result.second.map((x) => x.version), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(result.user.name, 'Legacy user');
  assert.equal(result.item.image, null);
  assert.equal(result.category.image, 'category.png');
  assert.equal(result.menu.image, 'menu.png');
  assert.equal(result.menuSnapshotTable, true);
  assert.equal(result.complaintsTable, true);
  assert.deepEqual({ ...result.stock }, { quantity: 7, reserved: 2, low_stock_threshold: 10 });
  assert.equal(result.integrity.integrity_check, 'ok');
});

test('base déjà en version 4 conserve données, seuils et versions au second démarrage', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-migration-v4-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'version-4.db');
  const db = new DatabaseSync(file);
  legacySchema(db, { ledger: true, version: 4, imageColumns: ['categories', 'items', 'menus'], lowThreshold: true, existingOrderStatus: 'delivered' });
  db.close();

  const result = runDatabaseMigrations(file);
  assert.deepEqual(result.first.map((x) => x.version), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(result.second.map((x) => x.version), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(result.user.name, 'Legacy user');
  assert.equal(result.item.image, 'item.png');
  assert.deepEqual({ ...result.stock }, { quantity: 7, reserved: 2, low_stock_threshold: 5 });
  assert.equal(result.history.length, 1);
  assert.deepEqual({ ...result.history[0], created_at: undefined }, {
    order_id: 11, old_status: null, new_status: 'delivered', actor_user_id: null,
    actor_role: 'system', description: "Statut observé lors de l'initialisation de l'historique", created_at: undefined,
  });
  assert.match(result.history[0].created_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.equal(result.integrity.integrity_check, 'ok');
});

test('échec de la migration 2 annule intégralement ses DDL et ne marque pas la version', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-migration-rollback-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'rollback.db');
  const db = new DatabaseSync(file);
  legacySchema(db);
  db.exec('CREATE TABLE stock_reservations (id INTEGER PRIMARY KEY)'); // provoque un conflit après le premier CREATE de v2
  db.close();

  const result = runMigrationAttempt(file);
  assert.equal(result.failed, true);
  assert.deepEqual(result.versions, [1]);
  assert.equal(result.stock, null);
  assert.equal(result.integrity.integrity_check, 'ok');
});

test('échec de la migration 5 annule la table et les index créés avant le conflit', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-history-rollback-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'rollback-v5.db');
  const db = new DatabaseSync(file);
  legacySchema(db, { ledger: true, version: 4, existingOrderStatus: 'pending' });
  db.exec('CREATE TABLE idx_order_status_history_initial (fixture INTEGER)');
  db.close();

  const result = runMigrationAttempt(file);
  assert.equal(result.failed, true);
  assert.deepEqual(result.versions, [1, 2, 3, 4]);
  assert.equal(result.history, null);
  assert.equal(result.integrity.integrity_check, 'ok');
});

test('migration 7 ajoute les instantanés sur une base existante sans modifier les anciennes lignes', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-menu-snapshot-v7-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'existing-v6.db');
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY,name TEXT NOT NULL,applied_at TEXT DEFAULT (datetime('now')));
    INSERT INTO schema_migrations(version,name) VALUES ${Array.from({ length: 6 }, (_, i) => `(${i + 1},'fixture-v${i + 1}')`).join(',')};
    CREATE TABLE items(id INTEGER PRIMARY KEY,name TEXT);
    INSERT INTO items VALUES(1,'Existing item');
    CREATE TABLE order_lines(id INTEGER PRIMARY KEY,order_id INTEGER,item_id INTEGER,menu_id INTEGER,label TEXT,qty INTEGER);
    INSERT INTO order_lines VALUES(10,20,NULL,30,'Existing menu line',2);`);
  db.close();

  const script = `
    const {db}=require('./server/lib/db');
    const before=db.prepare('SELECT id,label,qty FROM order_lines').get();
    const versions=db.prepare('SELECT version FROM schema_migrations ORDER BY version').all().map(x=>x.version);
    db.prepare('INSERT INTO order_line_components(order_line_id,item_id,quantity) VALUES(?,?,?)').run(10,1,4);
    const snapshot=db.prepare('SELECT order_line_id,item_id,quantity FROM order_line_components').get();
    const integrity=db.prepare('PRAGMA integrity_check').get();
    console.log(JSON.stringify({before,versions,snapshot,integrity})); db.close();
  `;
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, DB_FILE: file }, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const migrated = JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
  assert.deepEqual({ ...migrated.before }, { id: 10, label: 'Existing menu line', qty: 2 });
  assert.deepEqual(migrated.versions, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual({ ...migrated.snapshot }, { order_line_id: 10, item_id: 1, quantity: 4 });
  assert.equal(migrated.integrity.integrity_check, 'ok');
});
