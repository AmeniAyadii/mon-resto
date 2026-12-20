const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-textsql-'));
const queryDbFile = path.join(tempDir, 'witness.sqlite');
const apiDbFile = path.join(tempDir, 'api.sqlite');
process.env.DB_FILE = apiDbFile;
process.env.TEXT_TO_SQL_PROVIDER = 'mock';
process.env.JWT_SECRET = 'isolated-text-sql-test-secret';

const { validateCandidate } = require('../server/lib/textToSql/policy');
const { queryReadOnly } = require('../server/lib/textToSql/executor');
const { extractJson, generateSql } = require('../server/lib/textToSql/llm');
const { createApp } = require('../server');
const { db: apiDb } = require('../server/lib/db');

let server; let apiBase;
const from = '2026-12-01'; const to = '2026-12-31';
const params = { delivered: 'delivered', paid: 'paid', cancelled: 'cancelled', from, to, weekFrom: '2026-12-07', weekTo: '2026-12-13', item: 'Margherita' };
const soldCte = `WITH sold_items(item_id,qty,order_id) AS (
 SELECT ol.item_id,ol.qty,ol.order_id FROM order_lines ol JOIN orders o ON o.id=ol.order_id
 WHERE ol.item_id IS NOT NULL AND o.status=:delivered AND o.payment_status=:paid AND date(o.created_at) BETWEEN :from AND :to
 UNION ALL
 SELECT olc.item_id,olc.quantity,ol.order_id FROM order_line_components olc
 JOIN order_lines ol ON ol.id=olc.order_line_id JOIN orders o ON o.id=ol.order_id
 WHERE o.status=:delivered AND o.payment_status=:paid AND date(o.created_at) BETWEEN :from AND :to
)`;
const questions = [
  { question: 'Quels produits sont les plus vendus en décembre 2026 ?', sql: `${soldCte} SELECT i.name,SUM(si.qty) AS units FROM sold_items si JOIN items i ON i.id=si.item_id GROUP BY i.id,i.name ORDER BY units DESC,i.name LIMIT 20`, expected: [['Margherita',6],['Limonade maison',2],['Tiramisu',2],['Classic',1]] },
  { question: 'Quel chiffre d’affaires le tableau de bord affiche-t-il en décembre 2026 ?', sql: `SELECT SUM(o.total) AS revenue FROM orders o WHERE o.status<>:cancelled AND date(o.created_at) BETWEEN :from AND :to LIMIT 1`, expected: [[11500]] },
  { question: 'Combien de commandes ont été livrées et payées cette semaine ?', sql: `SELECT COUNT(*) AS order_count FROM orders o WHERE o.status=:delivered AND o.payment_status=:paid AND date(o.created_at) BETWEEN :weekFrom AND :weekTo LIMIT 1`, expected: [[3]] },
  { question: 'Quels articles sont les moins vendus, même sans vente ?', sql: `${soldCte} SELECT i.name,COALESCE(SUM(si.qty),0) AS units FROM items i LEFT JOIN sold_items si ON si.item_id=i.id GROUP BY i.id,i.name ORDER BY units ASC,i.name LIMIT 20`, expected: [['Salade de fruits frais',0],['Classic',1],['Limonade maison',2],['Tiramisu',2],['Margherita',6]] },
  { question: 'Quelles catégories vendent le plus d’unités menus compris ?', sql: `${soldCte} SELECT c.name,SUM(si.qty) AS units FROM sold_items si JOIN items i ON i.id=si.item_id JOIN categories c ON c.id=i.category_id GROUP BY c.id,c.name ORDER BY units DESC,c.name LIMIT 20`, expected: [['Pizzas',6],['Boissons',2],['Desserts',2],['Burgers',1]] },
  { question: 'Quel est le panier moyen des commandes livrées et payées ?', sql: `SELECT AVG(o.total) AS average_order FROM orders o WHERE o.status=:delivered AND o.payment_status=:paid AND date(o.created_at) BETWEEN :from AND :to LIMIT 1`, expected: [[9500/3]] },
  { question: 'Quel est le chiffre d’affaires payé et livré par jour ?', sql: `SELECT date(o.created_at) AS day,SUM(o.total) AS revenue FROM orders o WHERE o.status=:delivered AND o.payment_status=:paid AND date(o.created_at) BETWEEN :from AND :to GROUP BY date(o.created_at) ORDER BY day LIMIT 100`, expected: [['2026-12-10',2200],['2026-12-12',3300],['2026-12-13',4000]] },
  { question: 'Combien de Margherita ont été vendues, menus compris ?', sql: `${soldCte} SELECT COALESCE(SUM(si.qty),0) AS units FROM sold_items si JOIN items i ON i.id=si.item_id WHERE i.name=:item LIMIT 1`, expected: [[6]] },
  { question: 'Combien de commandes payées avons-nous par statut ?', sql: `SELECT o.status,COUNT(*) AS order_count FROM orders o WHERE o.payment_status=:paid AND date(o.created_at) BETWEEN :from AND :to GROUP BY o.status ORDER BY order_count DESC LIMIT 20`, expected: [['delivered',3],['pending',1]] },
  { question: 'Quel revenu vient des articles vendus directement par catégorie ?', sql: `SELECT c.name,SUM(ol.line_total) AS revenue FROM orders o JOIN order_lines ol ON ol.order_id=o.id JOIN items i ON i.id=ol.item_id JOIN categories c ON c.id=i.category_id WHERE ol.item_id IS NOT NULL AND o.status=:delivered AND o.payment_status=:paid AND date(o.created_at) BETWEEN :from AND :to GROUP BY c.id,c.name ORDER BY revenue DESC LIMIT 20`, expected: [['Pizzas',5500],['Burgers',1200],['Desserts',700],['Boissons',400]] },
];

function createWitnessDatabase() {
  const db = new DatabaseSync(queryDbFile);
  db.exec(`CREATE TABLE orders(id INTEGER PRIMARY KEY,status TEXT,payment_status TEXT,created_at TEXT,total INTEGER,order_type TEXT);
    CREATE TABLE order_lines(id INTEGER PRIMARY KEY,order_id INTEGER,item_id INTEGER,menu_id INTEGER,label TEXT,unit_price INTEGER,qty INTEGER,line_total INTEGER);
    CREATE TABLE order_line_components(order_line_id INTEGER,item_id INTEGER,quantity INTEGER);
    CREATE TABLE items(id INTEGER PRIMARY KEY,category_id INTEGER,name TEXT,price INTEGER,available INTEGER);
    CREATE TABLE categories(id INTEGER PRIMARY KEY,name TEXT);`);
  db.prepare('INSERT INTO categories VALUES(?,?)').run(1, 'Pizzas'); db.prepare('INSERT INTO categories VALUES(?,?)').run(2, 'Burgers');
  db.prepare('INSERT INTO categories VALUES(?,?)').run(3, 'Boissons'); db.prepare('INSERT INTO categories VALUES(?,?)').run(4, 'Desserts'); db.prepare('INSERT INTO categories VALUES(?,?)').run(5, 'Entrées');
  const item = db.prepare('INSERT INTO items VALUES(?,?,?,?,1)');
  item.run(1,1,'Margherita',1100); item.run(2,2,'Classic',1200); item.run(3,3,'Limonade maison',400); item.run(4,4,'Tiramisu',700); item.run(5,5,'Salade de fruits frais',500);
  const order = db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?)');
  order.run(1,'delivered','paid','2026-12-10T12:00:00Z',2200,'pickup'); order.run(2,'delivered','paid','2026-12-12T12:00:00Z',3300,'pickup');
  order.run(3,'delivered','paid','2026-12-13T12:00:00Z',4000,'pickup'); order.run(4,'pending','paid','2026-12-14T12:00:00Z',2000,'pickup');
  order.run(5,'cancelled','refunded','2026-12-11T12:00:00Z',9900,'pickup');
  const line = db.prepare('INSERT INTO order_lines VALUES(?,?,?,?,?,?,?,?)');
  line.run(1,1,1,null,'Margherita',1100,2,2200); line.run(2,2,2,null,'Classic',1200,1,1200);
  line.run(3,2,3,null,'Limonade maison',400,1,400); line.run(4,3,1,null,'Margherita',1100,3,3300);
  line.run(5,3,4,null,'Tiramisu',700,1,700); line.run(6,4,2,null,'Classic',1200,1,1200);
  line.run(7,2,null,2,'Menu Pizza',1700,1,1700);
  const component = db.prepare('INSERT INTO order_line_components VALUES(?,?,?)');
  component.run(7,1,1); component.run(7,3,1); component.run(7,4,1);
  db.close();
}

before(async () => {
  createWitnessDatabase();
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  apiBase = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  apiDb.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('les dix questions métier valident le SQL et retournent les valeurs témoins', async () => {
  const beforeDb = new DatabaseSync(queryDbFile, { readOnly: true });
  const snapshot = ['orders','order_lines','order_line_components','items','categories'].map((table) => beforeDb.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n);
  beforeDb.close();
  for (const item of questions) {
    const used = [...new Set([...item.sql.matchAll(/:([A-Za-z][A-Za-z0-9_]*)/g)].map((match) => match[1]))];
    const parameters = Object.fromEntries(used.map((key) => [key, params[key]]));
    const valid = validateCandidate({ sql: item.sql, parameters });
    const rows = await queryReadOnly(valid, { dbFile: queryDbFile });
    const actual = rows.map((row) => Object.values(row));
    assert.deepEqual(actual, item.expected, item.question);
  }
  const db = new DatabaseSync(queryDbFile, { readOnly: true });
  assert.deepEqual(['orders','order_lines','order_line_components','items','categories'].map((table) => db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n), snapshot);
  assert.throws(() => db.prepare('DELETE FROM orders').run(), /readonly|read-only/i);
  db.close();
});

test('la politique AST refuse les mutations, les lectures privées et les contournements', async () => {
  const denied = [
    'DELETE FROM orders LIMIT 1', 'UPDATE orders SET total=0 LIMIT 1', 'INSERT INTO orders(status) VALUES(:status)',
    'DROP TABLE orders', 'ALTER TABLE orders ADD COLUMN x', 'CREATE TABLE x(a)', 'PRAGMA table_info(orders)', 'ATTACH DATABASE :file AS x', 'DETACH DATABASE x',
    'SELECT total FROM orders; DELETE FROM orders', 'SELECT password_hash FROM users LIMIT 1',
    'SELECT phone FROM orders LIMIT 1', 'SELECT note FROM orders LIMIT 1', 'SELECT email FROM users LIMIT 1', 'SELECT reference FROM payments LIMIT 1',
    'SELECT * FROM items LIMIT 1', "SELECT name FROM items WHERE name='Margherita' LIMIT 1",
    'SELECT load_extension(:name) AS x LIMIT 1', 'SELECT o.total FROM orders o JOIN items i ON o.id=i.id LIMIT 1',
    'WITH RECURSIVE x(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM x) SELECT n FROM x LIMIT 10',
    'SELECT total FROM orders UNION SELECT price FROM items LIMIT 10',
  ];
  for (const sql of denied) assert.throws(() => validateCandidate({ sql, parameters: { name: 'x', file: 'x', status: 'pending' } }), undefined, sql);
  assert.throws(() => validateCandidate({ sql: 'SELECT total FROM orders LIMIT 1', parameters: { unused: 'x' } }), /paramètres/i);
  assert.throws(() => validateCandidate({ sql: 'SELECT total FROM orders LIMIT 101', parameters: {} }), /LIMIT/i);
  assert.throws(() => validateCandidate({ sql: 'SELECT total FROM orders', parameters: {} }), /LIMIT/i);
  const nested = validateCandidate({
    sql: 'WITH base AS (SELECT o.total AS amount FROM orders o WHERE o.status=:status LIMIT 100), totals AS (SELECT b.amount AS revenue FROM base b LIMIT 100) SELECT d.revenue FROM (SELECT t.revenue FROM totals t LIMIT 50) d LIMIT 10',
    parameters: { status: 'delivered' },
  });
  assert.ok(nested.sql.includes('WITH base'));
  assert.equal((await queryReadOnly(nested, { dbFile: queryDbFile })).length, 3);
  assert.throws(() => validateCandidate({ sql: 'SELECT o.total FROM orders o JOIN items i USING(total) LIMIT 1', parameters: {} }), /USING|non autorisée/i);
  const injection = validateCandidate({ sql: 'SELECT i.name FROM items i WHERE i.name=:name LIMIT 10', parameters: { name: "'; DROP TABLE orders; --" } });
  assert.deepEqual(await queryReadOnly(injection, { dbFile: queryDbFile }), []);
});

test('la sortie du fournisseur est validée et le délai Worker est appliqué', async () => {
  assert.deepEqual(extractJson('{"sql":"SELECT :x LIMIT 1","parameters":[{"name":"x","value":3}]}'), { sql: 'SELECT :x LIMIT 1', parameters: { x: 3 } });
  assert.throws(() => extractJson('not json'), /JSON invalide/i);
  assert.throws(() => extractJson('{"sql":"SELECT 1","parameters":[{"name":"x","value":1},{"name":"x","value":2}]}'), /paramètres/i);
  await assert.rejects(generateSql('question', { env: { TEXT_TO_SQL_PROVIDER: 'openai', OPENAI_API_KEY: '' } }), /OPENAI_API_KEY/);
  const candidate = validateCandidate({ sql: 'SELECT 1 AS value LIMIT 1', parameters: {} });
  await assert.rejects(queryReadOnly(candidate, { dbFile: queryDbFile, timeoutMs: 0 }), /Délai maximal/);
});

test('route Text-to-SQL réservée à un administrateur et utilisable sans clé en mode Mock', async () => {
  const request = (url, options = {}) => fetch(`${apiBase}${url}`, options);
  const anon = await request('/admin/ai/text-to-sql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Total des ventes ?' }) });
  assert.equal(anon.status, 401);
  async function login(email, password) {
    const response = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    return (await response.json()).token;
  }
  const customerToken = await login('client@mon-resto.local', 'Client123!');
  const forbidden = await request('/admin/ai/text-to-sql', { method: 'POST', headers: { Authorization: `Bearer ${customerToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Total des ventes ?' }) });
  assert.equal(forbidden.status, 403);
  const adminToken = await login(process.env.ADMIN_EMAIL || 'admin@mon-resto.local', process.env.ADMIN_PASSWORD || 'Admin123!');
  const priorProvider = process.env.TEXT_TO_SQL_PROVIDER; const priorKey = process.env.OPENAI_API_KEY;
  process.env.TEXT_TO_SQL_PROVIDER = 'openai'; process.env.OPENAI_API_KEY = '';
  const noKey = await request('/admin/ai/text-to-sql', { method: 'POST', headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Total des ventes ?' }) });
  assert.equal(noKey.status, 503);
  process.env.TEXT_TO_SQL_PROVIDER = priorProvider; if (priorKey == null) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = priorKey;
  const beforeOrders = apiDb.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
  const response = await request('/admin/ai/text-to-sql', { method: 'POST', headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question: "Quelle est la valeur de '; DROP TABLE orders; -- ?" }) });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.provider, 'mock'); assert.equal(body.rows[0].mock_question, "Quelle est la valeur de '; DROP TABLE orders; -- ?");
  assert.equal(body.generatedSql, 'SELECT :question AS mock_question LIMIT 1');
  assert.equal(apiDb.prepare('SELECT COUNT(*) AS n FROM orders').get().n, beforeOrders);
  assert.equal((await request('/admin/ai/text-to-sql', { method: 'POST', headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'abc' }) })).status, 400);
});
