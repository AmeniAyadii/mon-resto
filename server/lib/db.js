const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const os = require('node:os');

const file = process.env.DB_FILE || path.join(__dirname, '..', '..', 'data', 'mon-resto.db');

function normalized(value) {
  const resolved = path.resolve(value);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

function assertBootOnlyMigrationTarget() {
  const bootOnly = process.env.E2E_BOOT_ONLY;
  const migrationOptIn = process.env.E2E_ALLOW_TEMP_MIGRATIONS;
  if (bootOnly !== undefined && bootOnly !== '1') {
    throw new Error('Invalid E2E_BOOT_ONLY mode; refusing SQLite initialization.');
  }
  if (migrationOptIn !== undefined && migrationOptIn !== '1') {
    throw new Error('Invalid E2E_ALLOW_TEMP_MIGRATIONS option; refusing SQLite initialization.');
  }
  if (migrationOptIn === '1' && bootOnly !== '1') {
    throw new Error('Temporary migrations require E2E_BOOT_ONLY=1.');
  }
  if (bootOnly === '1' && process.env.E2E_SEED_DISABLED !== '1') {
    throw new Error('Boot-only SQLite initialization requires seed-disabled mode.');
  }
  if (bootOnly !== '1') return;
  if (migrationOptIn !== '1') {
    throw new Error('Boot-only SQLite migrations require explicit temporary migration authorization.');
  }

  const rawFile = process.env.DB_FILE || '';
  const rawExpected = process.env.E2E_EXPECTED_DB_FILE || '';
  const rawRunDir = process.env.E2E_RUN_DIR || '';
  if (!path.isAbsolute(rawFile) || !path.isAbsolute(rawExpected) || !path.isAbsolute(rawRunDir)) {
    throw new Error('Boot-only SQLite paths must be absolute.');
  }

  const projectRoot = fs.realpathSync(path.resolve(__dirname, '..', '..'));
  const dataDirectory = fs.realpathSync(path.join(projectRoot, 'data'));
  const tempRoot = fs.realpathSync(os.tmpdir());
  const runDir = fs.realpathSync(rawRunDir);
  const expectedRunDir = path.resolve(rawRunDir);
  const dbFile = path.resolve(rawFile);
  const expectedDbFile = path.resolve(rawExpected);
  const canonicalDbFile = path.join(runDir, 'mon-resto-e2e.sqlite');
  const protectedFiles = [
    path.join(dataDirectory, 'mon-resto.db'),
    path.join(dataDirectory, 'mon-resto-test.db'),
  ];

  if (fs.lstatSync(rawRunDir).isSymbolicLink()
      || normalized(runDir) !== normalized(expectedRunDir)
      || normalized(path.dirname(runDir)) !== normalized(tempRoot)
      || !path.basename(runDir).startsWith('mon-resto-e2e-boot-')
      || normalized(dbFile) !== normalized(expectedDbFile)
      || normalized(dbFile) !== normalized(canonicalDbFile)
      || !fs.existsSync(path.dirname(dbFile))
      || normalized(fs.realpathSync(path.dirname(dbFile))) !== normalized(runDir)
      || protectedFiles.some((protectedFile) => normalized(dbFile) === normalized(protectedFile))
      || isInside(dataDirectory, dbFile)
      || fs.existsSync(dbFile)) {
    throw new Error('Boot-only migration target is not a new database in its canonical temporary run directory.');
  }
}

assertBootOnlyMigrationTarget();

if (file !== ':memory:' && process.env.E2E_BOOT_ONLY !== '1') fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new DatabaseSync(file);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);`);

if (!db.prepare('SELECT 1 FROM schema_migrations WHERE version = 1').get()) {
db.exec('BEGIN IMMEDIATE');
try {
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  points INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  emoji TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  emoji TEXT,
  available INTEGER NOT NULL DEFAULT 1,
  vegetarian INTEGER NOT NULL DEFAULT 0,
  spicy INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS menus (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  emoji TEXT,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS menu_items (
  menu_id INTEGER NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (menu_id, item_id)
);
CREATE TABLE IF NOT EXISTS promo_codes (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('percent','fixed')),
  value INTEGER NOT NULL CHECK (value > 0),
  min_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT
);
CREATE TABLE IF NOT EXISTS carts (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  promo_code TEXT
);
CREATE TABLE IF NOT EXISTS cart_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id INTEGER REFERENCES items(id) ON DELETE CASCADE,
  menu_id INTEGER REFERENCES menus(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL CHECK (qty > 0),
  CHECK ((item_id IS NULL) != (menu_id IS NULL))
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending',
  order_type TEXT NOT NULL CHECK (order_type IN ('delivery','pickup')),
  address TEXT,
  phone TEXT,
  note TEXT,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  promo_code TEXT,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  points_earned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id INTEGER,
  menu_id INTEGER,
  label TEXT NOT NULL,
  emoji TEXT,
  unit_price INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  line_total INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  status TEXT NOT NULL,
  amount INTEGER NOT NULL,
  reference TEXT,
  card_last4 TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, item_id)
);
CREATE TABLE IF NOT EXISTS reviews (
  order_id INTEGER PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cart_user ON cart_lines(user_id);
`);

// Migration 1 installs the legacy core schema; IF NOT EXISTS preserves existing data.
db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(1, 'legacy-core-schema');
db.exec('COMMIT');
} catch (error) {
  db.exec('ROLLBACK');
  throw error;
}
}

const migrations = [
  {
    version: 2,
    name: 'stock-inventory-reservations-and-movements',
    sql: `
      CREATE TABLE stock (
        item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
        reserved INTEGER NOT NULL DEFAULT 0 CHECK (reserved >= 0 AND reserved <= quantity),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE stock_reservations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        status TEXT NOT NULL CHECK (status IN ('reserved','consumed','released','restocked')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (order_id, item_id)
      );
      CREATE TABLE stock_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
        order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
        payment_id INTEGER REFERENCES payments(id) ON DELETE SET NULL,
        type TEXT NOT NULL CHECK (type IN ('opening','reservation','release','consumption','restock','adjustment')),
        quantity INTEGER NOT NULL CHECK (quantity <> 0),
        idempotency_key TEXT NOT NULL UNIQUE,
        note TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE stock_receipts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
        status TEXT NOT NULL CHECK (status IN ('consumed','restocked')),
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO stock (item_id, quantity, reserved)
        SELECT id, 0, 0 FROM items;
    `,
  },
  {
    version: 3,
    name: 'legacy-image-columns',
    up() {
      for (const table of ['categories', 'items', 'menus']) {
        if (!db.prepare(`PRAGMA table_info(${table})`).all().some((column) => column.name === 'image')) {
          db.exec(`ALTER TABLE ${table} ADD COLUMN image TEXT`);
        }
      }
    },
  },
  {
    version: 4,
    name: 'stock-low-threshold',
    up() {
      if (!db.prepare('PRAGMA table_info(stock)').all().some((column) => column.name === 'low_stock_threshold')) {
        db.exec('ALTER TABLE stock ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 10 CHECK (low_stock_threshold >= 0)');
      }
    },
  },
  {
    version: 5,
    name: 'order-status-history',
    sql: `
      CREATE TABLE order_status_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
        old_status TEXT,
        new_status TEXT NOT NULL,
        actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        actor_role TEXT NOT NULL CHECK (actor_role IN ('customer','admin','system')),
        description TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE UNIQUE INDEX idx_order_status_history_initial
        ON order_status_history(order_id) WHERE old_status IS NULL;
      CREATE UNIQUE INDEX idx_order_status_history_transition
        ON order_status_history(order_id, old_status, new_status) WHERE old_status IS NOT NULL;
      CREATE INDEX idx_order_status_history_timeline
        ON order_status_history(order_id, created_at, id);
      INSERT INTO order_status_history (order_id, old_status, new_status, actor_user_id, actor_role, description)
        SELECT id, NULL, status, NULL, 'system', 'Statut observé lors de l''initialisation de l''historique'
        FROM orders;
    `,
  },
  {
    version: 6,
    name: 'supplier-orders-and-item-supply-settings',
    sql: `
      CREATE TABLE item_supply_settings (
        item_id INTEGER PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
        lead_time_days INTEGER CHECK (lead_time_days IS NULL OR lead_time_days BETWEEN 1 AND 365),
        is_promotion INTEGER CHECK (is_promotion IS NULL OR is_promotion IN (0,1)),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE supplier_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
        expected_at TEXT CHECK (expected_at IS NULL OR (length(expected_at)=10 AND date(expected_at)=expected_at)),
        status TEXT NOT NULL DEFAULT 'ordered' CHECK (status IN ('ordered','received','cancelled')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        received_at TEXT
      );
      CREATE INDEX idx_supplier_orders_status_item ON supplier_orders(status,item_id,expected_at);
      CREATE UNIQUE INDEX idx_supplier_orders_open_deduplicate
        ON supplier_orders(item_id, quantity, COALESCE(expected_at,'')) WHERE status='ordered';
    `,
  },
  {
    version: 7,
    name: 'order-line-menu-component-snapshots',
    sql: `
      CREATE TABLE order_line_components (
        order_line_id INTEGER NOT NULL REFERENCES order_lines(id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL CHECK (quantity > 0),
        PRIMARY KEY (order_line_id, item_id)
      );
      CREATE INDEX idx_order_line_components_item ON order_line_components(item_id, order_line_id);
    `,
  },
  {
    version: 8,
    name: 'customer-order-complaints',
    sql: `
      CREATE TABLE complaints (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        category TEXT NOT NULL CHECK (length(trim(category)) BETWEEN 2 AND 80),
        description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 10 AND 2000),
        status TEXT NOT NULL DEFAULT 'Ouverte' CHECK (status IN ('Ouverte','En cours','Résolue','Fermée')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (order_id, category, description)
      );
      CREATE INDEX idx_complaints_user_created ON complaints(user_id, created_at DESC);
    `,
  },
];
for (const migration of migrations) {
  if (db.prepare('SELECT 1 FROM schema_migrations WHERE version = ?').get(migration.version)) continue;
  db.exec('BEGIN IMMEDIATE');
  try {
    if (migration.sql) db.exec(migration.sql);
    else migration.up();
    db.prepare('INSERT INTO schema_migrations (version, name) VALUES (?, ?)').run(migration.version, migration.name);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Exécute fn dans une transaction (annulée si fn lève une erreur). */
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { db, tx, file };
