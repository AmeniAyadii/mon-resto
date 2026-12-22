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

test('erreurs OpenAI 401/403 mappées en 502 sans casser 400, 401, 403 et 504', async () => {
  const request = (url, options = {}) => fetch(`${apiBase}${url}`, options);
  async function login(email, password) {
    const response = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    return (await response.json()).token;
  }
  const adminToken = await login(process.env.ADMIN_EMAIL || 'admin@mon-resto.local', process.env.ADMIN_PASSWORD || 'Admin123!');
  const customerToken = await login('client@mon-resto.local', 'Client123!');

  // 401 sans token et 403 avec token client
  assert.equal((await request('/admin/ai/text-to-sql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ?' }) })).status, 401);
  assert.equal((await request('/admin/ai/text-to-sql', { method: 'POST', headers: { Authorization: `Bearer ${customerToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ?' }) })).status, 403);

  const priorProvider = process.env.TEXT_TO_SQL_PROVIDER;
  const priorKey = process.env.OPENAI_API_KEY;
  const realFetch = globalThis.fetch;
  let openAiMockMode = '401';

  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('api.openai.com')) {
      if (openAiMockMode === '401') {
        return new Response(JSON.stringify({ error: { message: 'Incorrect API key', type: 'invalid_request_error' } }), { status: 401, headers: { 'Content-Type': 'application/json' } });
      }
      if (openAiMockMode === '403') {
        return new Response(JSON.stringify({ error: { message: 'Forbidden', type: 'permission_error' } }), { status: 403, headers: { 'Content-Type': 'application/json' } });
      }
      if (openAiMockMode === '429') {
        return new Response(JSON.stringify({ error: { message: 'Rate limit exceeded', type: 'rate_limit_error' } }), { status: 429, headers: { 'Content-Type': 'application/json' } });
      }
      if (openAiMockMode === '500') {
        return new Response(JSON.stringify({ error: { message: 'OpenAI server error', type: 'server_error' } }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      }
      if (openAiMockMode === 'bad_sql') {
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ sql: 'DELETE FROM orders LIMIT 1', parameters: [] }) } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return realFetch(url, opts);
  };

  try {
    process.env.TEXT_TO_SQL_PROVIDER = 'openai';
    process.env.OPENAI_API_KEY = 'sk-test-simulated-key';

    // OpenAI 401 -> 502 (jamais 401)
    openAiMockMode = '401';
    const res401 = await request('/admin/ai/text-to-sql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ce mois-ci ?' }),
    });
    assert.equal(res401.status, 502);
    const body401 = await res401.json();
    assert.match(body401.error, /indisponible|refusée/i);
    assert.doesNotMatch(body401.error, /sk-test-simulated-key/);

    // OpenAI 403 -> 502 (jamais 403)
    openAiMockMode = '403';
    const res403 = await request('/admin/ai/text-to-sql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ce mois-ci ?' }),
    });
    assert.equal(res403.status, 502);

    // OpenAI 429 -> 502
    openAiMockMode = '429';
    const res429 = await request('/admin/ai/text-to-sql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ce mois-ci ?' }),
    });
    assert.equal(res429.status, 502);

    // OpenAI 500 -> 502
    openAiMockMode = '500';
    const res500 = await request('/admin/ai/text-to-sql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ce mois-ci ?' }),
    });
    assert.equal(res500.status, 502);

    // SQL refusé par policy.js -> 400
    openAiMockMode = 'bad_sql';
    const res400 = await request('/admin/ai/text-to-sql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ce mois-ci ?' }),
    });
    assert.equal(res400.status, 400);

    // Timeout 504 préservé via le routeur
    const express = require('express');
    const http = require('node:http');
    const llmPath = require.resolve('../server/lib/textToSql/llm');
    const executorPath = require.resolve('../server/lib/textToSql/executor');
    const routePath = require.resolve('../server/routes/textToSql');
    const savedLlm = require.cache[llmPath];
    const savedExec = require.cache[executorPath];
    const savedRoute = require.cache[routePath];
    delete require.cache[routePath];
    require.cache[llmPath] = { id: llmPath, filename: llmPath, loaded: true, exports: { generateSql: async () => ({ sql: 'SELECT 1 AS ok LIMIT 1', parameters: {}, provider: 'mock' }) } };
    require.cache[executorPath] = { id: executorPath, filename: executorPath, loaded: true, exports: { queryReadOnly: async () => { const e = new Error('Délai maximal d’exécution SQL dépassé.'); e.status = 504; throw e; } } };
    const { router: isolatedRouter } = require('../server/routes/textToSql');
    const miniApp = express();
    miniApp.use(express.json());
    miniApp.use((req, _res, next) => { req.user = { id: 1, role: 'admin' }; next(); });
    miniApp.use('/', isolatedRouter);
    const miniSrv = http.createServer(miniApp);
    await new Promise((r) => miniSrv.listen(0, '127.0.0.1', r));
    try {
      const res504 = await realFetch(`http://127.0.0.1:${miniSrv.address().port}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: 'Quels sont les produits les plus vendus ?' }),
      });
      assert.equal(res504.status, 504);
    } finally {
      miniSrv.close();
      delete require.cache[routePath];
      if (savedLlm) require.cache[llmPath] = savedLlm;
      if (savedExec) require.cache[executorPath] = savedExec;
      if (savedRoute) require.cache[routePath] = savedRoute;
    }
  } finally {
    globalThis.fetch = realFetch;
    process.env.TEXT_TO_SQL_PROVIDER = priorProvider;
    if (priorKey == null) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = priorKey;
  }
});

test('fournisseur Ollama : succès, extraction paramètres, erreurs et sécurité SQL', async () => {
  const request = (url, options = {}) => fetch(`${apiBase}${url}`, options);
  const loginRes = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL || 'admin@mon-resto.local', password: process.env.ADMIN_PASSWORD || 'Admin123!' }),
  });
  const adminToken = (await loginRes.json()).token;

  const priorProvider = process.env.TEXT_TO_SQL_PROVIDER;
  const priorKey = process.env.OPENAI_API_KEY;
  const priorOllamaUrl = process.env.OLLAMA_BASE_URL;
  const priorOllamaModel = process.env.OLLAMA_MODEL;
  const realFetch = globalThis.fetch;
  let mode = 'ok';
  let openAiCalled = false;

  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes('api.openai.com')) {
      openAiCalled = true;
      throw new Error('OpenAI ne doit pas être appelé en mode ollama');
    }
    if (u.includes('/api/chat')) {
      if (mode === 'ok') {
        return new Response(JSON.stringify({
          message: {
            role: 'assistant',
            content: JSON.stringify({
              sql: 'SELECT i.name, i.price FROM items i WHERE i.available = :avail ORDER BY i.name LIMIT 10',
              parameters: [{ name: 'avail', value: 1 }],
            }),
          },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'invalid_json') {
        return new Response(JSON.stringify({ message: { content: 'not valid json {' } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'empty') {
        return new Response(JSON.stringify({ message: { content: '   ' } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'conn_refused') {
        const e = new TypeError('fetch failed');
        e.cause = { code: 'ECONNREFUSED' };
        throw e;
      }
      if (mode === 'timeout') {
        const e = new Error('The operation timed out');
        e.name = 'TimeoutError';
        throw e;
      }
      if (mode === 'missing_model') {
        return new Response(JSON.stringify({ error: "model 'missing:model' not found" }), { status: 404, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'http_500') {
        return new Response(JSON.stringify({ error: 'internal ollama error' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'sqli_multi') {
        return new Response(JSON.stringify({
          message: { content: JSON.stringify({ sql: 'SELECT i.name FROM items i LIMIT 5; DROP TABLE orders;', parameters: [] }) },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'write_insert') {
        return new Response(JSON.stringify({
          message: { content: JSON.stringify({ sql: "INSERT INTO categories(name) VALUES ('hack')", parameters: [] }) },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'write_update') {
        return new Response(JSON.stringify({
          message: { content: JSON.stringify({ sql: 'UPDATE items SET price = 1', parameters: [] }) },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'write_delete') {
        return new Response(JSON.stringify({
          message: { content: JSON.stringify({ sql: 'DELETE FROM orders', parameters: [] }) },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (mode === 'write_drop') {
        return new Response(JSON.stringify({
          message: { content: JSON.stringify({ sql: 'DROP TABLE items', parameters: [] }) },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return realFetch(url, opts);
  };

  try {
    process.env.TEXT_TO_SQL_PROVIDER = 'ollama';
    delete process.env.OPENAI_API_KEY;
    process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
    process.env.OLLAMA_MODEL = 'qwen2.5-coder:3b';

    const ask = (question = 'Quels articles sont disponibles ?') => request('/admin/ai/text-to-sql', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    // 1 & 2. Succès Ollama bout-en-bout + extraction SQL/paramètres sans clé OpenAI
    mode = 'ok';
    const okRes = await ask();
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.provider, 'ollama');
    assert.ok(Array.isArray(okBody.rows) && okBody.rows.length > 0);
    assert.equal(openAiCalled, false);

    // 5. Connexion Ollama indisponible -> 502 via la route
    mode = 'conn_refused';
    assert.equal((await ask()).status, 502);

    // Extraction directe via generateSql
    mode = 'ok';
    const direct = await generateSql('Liste des articles', { env: process.env });
    assert.equal(direct.provider, 'ollama');
    assert.deepEqual(direct.parameters, { avail: 1 });

    // 3, 4, 7, 8. JSON invalide, réponse vide, modèle absent, erreur HTTP -> rejet 502
    for (const errMode of ['invalid_json', 'empty', 'missing_model', 'http_500']) {
      mode = errMode;
      await assert.rejects(() => generateSql('Question test', { env: process.env }), (err) => {
        if (errMode === 'invalid_json') return /JSON invalide/i.test(err.message);
        return err.status === 502;
      });
    }

    // 6. Timeout -> statut 504
    mode = 'timeout';
    await assert.rejects(() => generateSql('Question test', { env: process.env }), (err) => err.status === 504);

    // 9 & 10. SQLi & INSERT/UPDATE/DELETE/DROP générés par le LLM -> rejetés 400 par policy.js
    for (const badMode of ['sqli_multi', 'write_insert', 'write_update', 'write_delete', 'write_drop']) {
      mode = badMode;
      const cand = await generateSql('Question test', { env: process.env });
      assert.throws(() => validateCandidate(cand), (err) => err.status === 400, `Mode ${badMode} devrait être rejeté avec 400`);
    }
  } finally {
    globalThis.fetch = realFetch;
    process.env.TEXT_TO_SQL_PROVIDER = priorProvider;
    if (priorKey == null) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = priorKey;
    if (priorOllamaUrl == null) delete process.env.OLLAMA_BASE_URL; else process.env.OLLAMA_BASE_URL = priorOllamaUrl;
    if (priorOllamaModel == null) delete process.env.OLLAMA_MODEL; else process.env.OLLAMA_MODEL = priorOllamaModel;
  }
});

test('paramètres nommés Ollama : filtres texte, dates, statut, rejets et question mensuelle', async () => {
  const realFetch = globalThis.fetch;
  let mockPayload = null;
  globalThis.fetch = async (url, opts) => {
    if (String(url).includes('/api/chat')) {
      return new Response(JSON.stringify({ message: { content: JSON.stringify(mockPayload) } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return realFetch(url, opts);
  };

  const env = { TEXT_TO_SQL_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://127.0.0.1:11434', OLLAMA_MODEL: 'qwen2.5-coder:3b' };
  try {
    // 1. Filtre texte avec paramètre nommé
    mockPayload = {
      sql: 'SELECT i.id, i.name, i.price FROM items i WHERE i.name = :name LIMIT 10',
      parameters: [{ name: 'name', value: 'Margherita' }],
    };
    const c1 = validateCandidate(await generateSql('Prix de Margherita ?', { env }));
    assert.deepEqual(c1.parameters, { name: 'Margherita' });

    // 2. Plusieurs filtres texte avec plusieurs paramètres nommés
    mockPayload = {
      sql: 'SELECT i.name, c.name AS category_name FROM items i JOIN categories c ON c.id = i.category_id WHERE c.name = :category AND i.name = :item LIMIT 10',
      parameters: [{ name: 'category', value: 'Pizzas' }, { name: 'item', value: 'Margherita' }],
    };
    const c2 = validateCandidate(await generateSql('Margherita dans Pizzas ?', { env }));
    assert.deepEqual(c2.parameters, { category: 'Pizzas', item: 'Margherita' });

    // 3 & 4 & 11. Question exacte "Quels sont les produits les plus vendus ce mois-ci ?" avec plage de dates + statuts nommés
    mockPayload = {
      sql: 'SELECT i.name, SUM(ol.qty) AS total_qty FROM order_lines ol JOIN orders o ON o.id = ol.order_id JOIN items i ON i.id = ol.item_id WHERE o.status = :status AND o.payment_status = :payment_status AND date(o.created_at) BETWEEN :from AND :to GROUP BY i.id, i.name ORDER BY total_qty DESC LIMIT 20',
      parameters: [
        { name: 'status', value: 'delivered' },
        { name: 'payment_status', value: 'paid' },
        { name: 'from', value: '2026-12-01' },
        { name: 'to', value: '2026-12-22' },
      ],
    };
    const cMonthly = validateCandidate(await generateSql('Quels sont les produits les plus vendus ce mois-ci ?', { env }));
    assert.deepEqual(cMonthly.parameters, { status: 'delivered', payment_status: 'paid', from: '2026-12-01', to: '2026-12-22' });

    // 5. Paramètre manquant -> rejet 400
    mockPayload = {
      sql: 'SELECT o.id FROM orders o WHERE o.status = :status LIMIT 10',
      parameters: [],
    };
    const cMissing = await generateSql('Commandes ?', { env });
    assert.throws(() => validateCandidate(cMissing), (err) => err.status === 400 && /correspondent pas|manquant/i.test(err.message));

    // 6. Paramètre inutilisé / incohérent -> rejet 400
    mockPayload = {
      sql: 'SELECT o.id FROM orders o WHERE o.status = :status LIMIT 10',
      parameters: [{ name: 'other', value: 'delivered' }],
    };
    const cMismatch = await generateSql('Commandes ?', { env });
    assert.throws(() => validateCandidate(cMismatch), (err) => err.status === 400);

    // 7. Littéral texte direct dans SQL -> rejet 400 ("Les valeurs texte doivent utiliser des paramètres nommés")
    mockPayload = {
      sql: "SELECT o.id FROM orders o WHERE o.status = 'delivered' LIMIT 10",
      parameters: [],
    };
    const cLiteral = await generateSql('Commandes livrées ?', { env });
    assert.throws(() => validateCandidate(cLiteral), (err) => err.status === 400 && /paramètres nommés/i.test(err.message));

    // 8. Tentative d'injection SQL via valeur de paramètre ou SQL brut -> bloquée
    mockPayload = {
      sql: 'SELECT i.name FROM items i WHERE i.name = :name LIMIT 10',
      parameters: [{ name: 'name', value: "'; DROP TABLE orders; --" }],
    };
    const cSqliParam = validateCandidate(await generateSql('Test sqli ?', { env }));
    assert.deepEqual(await queryReadOnly(cSqliParam, { dbFile: queryDbFile }), []);

    // 9. Question hors périmètre (ex: stock) -> refus propre 400 exposé sans requête approximative
    mockPayload = { unsupported: 'Les données de stock ne sont pas prises en charge dans Questions SQL.' };
    await assert.rejects(
      () => generateSql('Quel est le stock actuel par article ?', { env }),
      (err) => err.status === 400 && err.expose === true && /stock/i.test(err.message),
    );
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('résolution des alias et sécurité AST dans policy.js', () => {
  // Cas valides avec alias
  const ok1 = validateCandidate({ sql: 'SELECT o.status FROM orders o LIMIT 10', parameters: {} });
  assert.deepEqual(ok1.columns, ['status']);

  const ok2 = validateCandidate({ sql: 'SELECT o.payment_status FROM orders AS o LIMIT 10', parameters: {} });
  assert.deepEqual(ok2.columns, ['payment_status']);

  const ok3 = validateCandidate({
    sql: 'SELECT o.id, ol.qty FROM orders o JOIN order_lines ol ON ol.order_id = o.id WHERE o.status = :status LIMIT 10',
    parameters: { status: 'delivered' },
  });
  assert.deepEqual(ok3.columns, ['id', 'qty']);

  const ok4 = validateCandidate({
    sql: 'WITH paid_orders AS (SELECT o.id, o.total FROM orders o WHERE o.payment_status = :paid LIMIT 50) SELECT po.id, po.total FROM paid_orders po LIMIT 10',
    parameters: { paid: 'paid' },
  });
  assert.deepEqual(ok4.columns, ['id', 'total']);

  // Cas refusés
  assert.throws(() => validateCandidate({ sql: 'SELECT o.password FROM orders o LIMIT 10', parameters: {} }), (e) => e.status === 400);
  assert.throws(() => validateCandidate({ sql: 'SELECT u.email FROM users u LIMIT 10', parameters: {} }), (e) => e.status === 400);
  assert.throws(() => validateCandidate({ sql: 'SELECT o.status FROM order_lines ol LIMIT 10', parameters: {} }), (e) => e.status === 400 && /o\.status/.test(e.message));
  assert.throws(() => validateCandidate({ sql: 'SELECT id FROM orders o JOIN order_lines ol ON ol.order_id = o.id LIMIT 10', parameters: {} }), (e) => e.status === 400 && /ambiguë/i.test(e.message));
  assert.throws(() => validateCandidate({ sql: "SELECT o.status FROM orders o WHERE o.status = 'delivered' LIMIT 10", parameters: {} }), (e) => e.status === 400 && /paramètres nommés/i.test(e.message));
  assert.throws(() => validateCandidate({ sql: 'SELECT o.status FROM orders o', parameters: {} }), (e) => e.status === 400);
  assert.throws(() => validateCandidate({ sql: 'SELECT o.status FROM orders o LIMIT 101', parameters: {} }), (e) => e.status === 400);
  for (const stmt of [
    "INSERT INTO orders(status) VALUES ('x')",
    "UPDATE orders SET status = 'x'",
    'DELETE FROM orders',
    'DROP TABLE orders',
  ]) {
    assert.throws(() => validateCandidate({ sql: stmt, parameters: {} }), (e) => e.status === 400);
  }
});

test('correction automatique contrôlée (1 tentative max) pour Ollama', async () => {
  const { runTextToSqlPipeline } = require('../server/routes/textToSql');
  const ollamaEnv = { TEXT_TO_SQL_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://127.0.0.1:11434', OLLAMA_MODEL: 'qwen2.5-coder:3b' };

  // 1. Première requête valide : une seule génération
  let calls1 = 0;
  const r1 = await runTextToSqlPipeline('Articles ?', {
    env: ollamaEnv,
    generate: async () => {
      calls1++;
      return { sql: 'SELECT i.name FROM items i LIMIT 5', parameters: {}, provider: 'ollama' };
    },
    execute: (cand) => queryReadOnly(cand, { dbFile: queryDbFile }),
  });
  assert.equal(calls1, 1);
  assert.ok(r1.rows.length > 0);

  // 2. Première requête invalide (o.status sans JOIN orders o), deuxième valide -> succès
  let calls2 = 0;
  let capturedRepair = null;
  const r2 = await runTextToSqlPipeline('Quels sont les produits les plus vendus ce mois-ci ?', {
    env: ollamaEnv,
    generate: async (_q, opts = {}) => {
      calls2++;
      if (calls2 === 1) {
        return {
          sql: 'SELECT i.name, SUM(ol.qty) AS total_qty FROM order_lines ol JOIN items i ON i.id = ol.item_id WHERE o.status = :status LIMIT 20',
          parameters: { status: 'delivered' },
          provider: 'ollama',
        };
      }
      capturedRepair = opts.repairContext;
      return {
        sql: 'SELECT i.name, SUM(ol.qty) AS total_qty FROM order_lines ol JOIN orders o ON o.id = ol.order_id JOIN items i ON i.id = ol.item_id WHERE o.status = :status GROUP BY i.id, i.name LIMIT 20',
        parameters: { status: 'delivered' },
        provider: 'ollama',
      };
    },
    execute: (cand) => queryReadOnly(cand, { dbFile: queryDbFile }),
  });
  assert.equal(calls2, 2);
  assert.match(capturedRepair.validationError, /o\.status/);
  assert.ok(r2.rows.length > 0);

  // 3 & 5. Deux requêtes invalides (alias inexistant persistant) -> refus 400 sans exécution
  let calls3 = 0;
  let executed3 = false;
  await assert.rejects(
    () => runTextToSqlPipeline('Question ?', {
      env: ollamaEnv,
      generate: async () => {
        calls3++;
        return { sql: 'SELECT o.status FROM order_lines ol LIMIT 10', parameters: {}, provider: 'ollama' };
      },
      execute: () => { executed3 = true; return []; },
    }),
    (e) => e.status === 400 && /o\.status/.test(e.message),
  );
  assert.equal(calls3, 2);
  assert.equal(executed3, false);

  // 4. Tentative de correction contenant DROP -> refus 400 (et jamais de réparation sur DROP initial)
  let executed4 = false;
  await assert.rejects(
    () => runTextToSqlPipeline('Question ?', {
      env: ollamaEnv,
      generate: async (_q, opts = {}) => {
        if (!opts.repairContext) return { sql: 'SELECT o.status FROM order_lines ol LIMIT 10', parameters: {}, provider: 'ollama' };
        return { sql: 'DROP TABLE orders', parameters: {}, provider: 'ollama' };
      },
      execute: () => { executed4 = true; return []; },
    }),
    (e) => e.status === 400,
  );
  assert.equal(executed4, false);

  // 6. Paramètres nommés manquants -> refus 400 après échec de réparation
  await assert.rejects(
    () => runTextToSqlPipeline('Question ?', {
      env: ollamaEnv,
      generate: async () => ({ sql: 'SELECT o.id FROM orders o WHERE o.status = :status LIMIT 10', parameters: {}, provider: 'ollama' }),
      execute: () => [],
    }),
    (e) => e.status === 400,
  );

  // 7. Limite supérieure à 100 -> refus 400
  await assert.rejects(
    () => runTextToSqlPipeline('Question ?', {
      env: ollamaEnv,
      generate: async () => ({ sql: 'SELECT o.id FROM orders o LIMIT 150', parameters: {}, provider: 'ollama' }),
      execute: () => [],
    }),
    (e) => e.status === 400 && /LIMIT/i.test(e.message),
  );

  // 8. Erreur réseau Ollama -> statut 502 (pas de boucle de réparation)
  let calls8 = 0;
  await assert.rejects(
    () => runTextToSqlPipeline('Question ?', {
      env: ollamaEnv,
      generate: async () => {
        calls8++;
        const e = new Error('Service Ollama inaccessible.');
        e.status = 502;
        throw e;
      },
      execute: () => [],
    }),
    (e) => e.status === 502,
  );
  assert.equal(calls8, 1);
});

test('agrégations globales Text-to-SQL : COUNT(*), SUM(...), paramètres, LIMIT et sécurité', async () => {
  const { runTextToSqlPipeline } = require('../server/routes/textToSql');
  const ollamaEnv = { TEXT_TO_SQL_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://127.0.0.1:11434', OLLAMA_MODEL: 'qwen2.5-coder:3b' };

  // 1. COUNT(*) avec LIMIT 1
  const rCount = await runTextToSqlPipeline('Combien de commandes ?', {
    env: ollamaEnv,
    generate: async () => ({ sql: 'SELECT COUNT(*) AS order_count FROM orders o LIMIT 1', parameters: {}, provider: 'ollama' }),
    execute: (cand) => queryReadOnly(cand, { dbFile: queryDbFile }),
  });
  assert.equal(rCount.rows[0].order_count, 5);

  // 2 & 3. SUM(...) avec LIMIT 1 et paramètre nommé
  const rSum = await runTextToSqlPipeline('CA non annulé ?', {
    env: ollamaEnv,
    generate: async () => ({
      sql: 'SELECT COALESCE(SUM(o.total), 0) AS revenue FROM orders o WHERE o.status <> :cancelled LIMIT 1',
      parameters: { cancelled: 'cancelled' },
      provider: 'ollama',
    }),
    execute: (cand) => queryReadOnly(cand, { dbFile: queryDbFile }),
  });
  assert.equal(rSum.rows[0].revenue, 11500);

  // 4. Paramètre manquant -> 400
  assert.throws(
    () => validateCandidate({ sql: 'SELECT COALESCE(SUM(o.total), 0) AS revenue FROM orders o WHERE o.status <> :cancelled LIMIT 1', parameters: {} }),
    (e) => e.status === 400,
  );

  // 5. Paramètre supplémentaire inutilisé -> 400
  assert.throws(
    () => validateCandidate({ sql: 'SELECT COUNT(*) AS order_count FROM orders o LIMIT 1', parameters: { extra: 'x' } }),
    (e) => e.status === 400 && /correspondent pas/i.test(e.message),
  );

  // 6. Agrégation sans LIMIT -> rejetée par policy.js et réparable en 1 tentative max
  assert.throws(
    () => validateCandidate({ sql: 'SELECT COUNT(*) AS order_count FROM orders o', parameters: {} }),
    (e) => e.status === 400 && /LIMIT/i.test(e.message),
  );
  let repairCalls = 0;
  let capturedPrevParams = null;
  const rRepaired = await runTextToSqlPipeline('CA non annulé ?', {
    env: ollamaEnv,
    generate: async (_q, opts = {}) => {
      repairCalls++;
      if (!opts.repairContext) {
        return { sql: 'SELECT SUM(o.total) AS revenue FROM orders o WHERE o.status <> :cancelled', parameters: { cancelled: 'cancelled' }, provider: 'ollama' };
      }
      capturedPrevParams = opts.repairContext.previousParameters;
      return { sql: 'SELECT COALESCE(SUM(o.total), 0) AS revenue FROM orders o WHERE o.status <> :cancelled LIMIT 1', parameters: opts.repairContext.previousParameters, provider: 'ollama' };
    },
    execute: (cand) => queryReadOnly(cand, { dbFile: queryDbFile }),
  });
  assert.equal(repairCalls, 2);
  assert.deepEqual(capturedPrevParams, { cancelled: 'cancelled' });
  assert.equal(rRepaired.rows[0].revenue, 11500);

  // 7. Tentative d'injection SQL dans une agrégation -> rejetée 400
  assert.throws(
    () => validateCandidate({ sql: 'SELECT COUNT(*) AS order_count FROM orders o LIMIT 1; DROP TABLE orders;', parameters: {} }),
    (e) => e.status === 400,
  );

  // 8. Deux générations invalides consécutives -> arrêt strict après 1 seule tentative de réparation (2 appels max)
  let doubleFailCalls = 0;
  let doubleFailExecuted = false;
  await assert.rejects(
    () => runTextToSqlPipeline('CA ?', {
      env: ollamaEnv,
      generate: async () => {
        doubleFailCalls++;
        return { sql: 'SELECT SUM(o.total) AS revenue FROM orders o', parameters: {}, provider: 'ollama' };
      },
      execute: () => { doubleFailExecuted = true; return []; },
    }),
    (e) => e.status === 400 && /LIMIT/i.test(e.message),
  );
  assert.equal(doubleFailCalls, 2);
  assert.equal(doubleFailExecuted, false);
});

test('stock dans Text-to-SQL : consultation autorisée et contrôles de sécurité', async () => {
  const { runTextToSqlPipeline } = require('../server/routes/textToSql');
  const ollamaEnv = { TEXT_TO_SQL_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://127.0.0.1:11434', OLLAMA_MODEL: 'qwen2.5-coder:3b' };

  // Base témoin isolée avec table stock
  const stockDbFile = path.join(tempDir, 'stock-witness.sqlite');
  const sdb = new DatabaseSync(stockDbFile);
  sdb.exec(`CREATE TABLE categories(id INTEGER PRIMARY KEY, name TEXT);
    CREATE TABLE items(id INTEGER PRIMARY KEY, category_id INTEGER, name TEXT, price INTEGER, available INTEGER);
    CREATE TABLE stock(item_id INTEGER PRIMARY KEY, quantity INTEGER, reserved INTEGER, low_stock_threshold INTEGER, updated_at TEXT);`);
  sdb.prepare('INSERT INTO categories VALUES(?, ?)').run(1, 'Pizzas');
  sdb.prepare('INSERT INTO categories VALUES(?, ?)').run(2, 'Boissons');
  sdb.prepare('INSERT INTO items VALUES(?, ?, ?, ?, ?)').run(1, 1, 'Margherita', 1200, 1);
  sdb.prepare('INSERT INTO items VALUES(?, ?, ?, ?, ?)').run(2, 2, 'Limonade maison', 400, 1);
  sdb.prepare('INSERT INTO items VALUES(?, ?, ?, ?, ?)').run(3, 1, 'Classic', 1400, 1);
  sdb.prepare("INSERT INTO stock VALUES(?, ?, ?, ?, '2026-12-22')").run(1, 12, 2, 5);
  sdb.prepare("INSERT INTO stock VALUES(?, ?, ?, ?, '2026-12-22')").run(2, 3, 3, 5);
  sdb.prepare("INSERT INTO stock VALUES(?, ?, ?, ?, '2026-12-22')").run(3, 4, 1, 5);
  sdb.close();

  // 1. Stock actuel par article
  const r1 = await runTextToSqlPipeline('Quel est le stock actuel par article ?', {
    env: ollamaEnv,
    generate: async () => ({
      sql: 'SELECT i.name, s.quantity, s.reserved, (s.quantity - s.reserved) AS available_stock FROM stock s JOIN items i ON i.id = s.item_id ORDER BY available_stock ASC, i.name ASC LIMIT 50',
      parameters: {},
      provider: 'ollama',
    }),
    execute: (cand) => queryReadOnly(cand, { dbFile: stockDbFile }),
  });
  assert.equal(r1.rows.length, 3);
  assert.equal(r1.rows[0].name, 'Limonade maison');
  assert.equal(r1.rows[0].available_stock, 0);

  // 2. Articles en rupture de stock
  const r2 = await runTextToSqlPipeline('Quels articles sont en rupture de stock ?', {
    env: ollamaEnv,
    generate: async () => ({
      sql: 'SELECT i.name, s.quantity, s.reserved FROM stock s JOIN items i ON i.id = s.item_id WHERE (s.quantity - s.reserved) <= 0 ORDER BY i.name ASC LIMIT 50',
      parameters: {},
      provider: 'ollama',
    }),
    execute: (cand) => queryReadOnly(cand, { dbFile: stockDbFile }),
  });
  assert.deepEqual(r2.rows.map((r) => r.name), ['Limonade maison']);

  // 3. Articles sous un seuil (paramètre nommé)
  const r3 = await runTextToSqlPipeline('Quels articles ont un stock inférieur à 5 ?', {
    env: ollamaEnv,
    generate: async () => ({
      sql: 'SELECT i.name, (s.quantity - s.reserved) AS available_stock FROM stock s JOIN items i ON i.id = s.item_id WHERE (s.quantity - s.reserved) < :threshold ORDER BY available_stock ASC LIMIT 50',
      parameters: { threshold: 5 },
      provider: 'ollama',
    }),
    execute: (cand) => queryReadOnly(cand, { dbFile: stockDbFile }),
  });
  assert.deepEqual(r3.rows.map((r) => r.name), ['Limonade maison', 'Classic']);

  // 4. Accès non autorisé aux utilisateurs
  assert.throws(() => validateCandidate({ sql: 'SELECT u.email, u.password_hash FROM users u LIMIT 10', parameters: {} }), (e) => e.status === 400);

  // 5. Tentatives INSERT, UPDATE, DELETE, DROP sur stock
  for (const stmt of [
    'INSERT INTO stock(item_id, quantity) VALUES (99, 10)',
    'UPDATE stock SET quantity = 999',
    'DELETE FROM stock',
    'DROP TABLE stock',
  ]) {
    assert.throws(() => validateCandidate({ sql: stmt, parameters: {} }), (e) => e.status === 400);
  }

  // 6. SQL avec colonnes inexistantes sur stock
  assert.throws(() => validateCandidate({ sql: 'SELECT s.secret_cost FROM stock s LIMIT 10', parameters: {} }), (e) => e.status === 400);

  // 7. SQL sans LIMIT
  assert.throws(() => validateCandidate({ sql: 'SELECT i.name, s.quantity FROM stock s JOIN items i ON i.id = s.item_id', parameters: {} }), (e) => e.status === 400 && /LIMIT/i.test(e.message));

  // 8. Injection SQL
  assert.throws(() => validateCandidate({ sql: 'SELECT s.quantity FROM stock s LIMIT 10; DROP TABLE stock;', parameters: {} }), (e) => e.status === 400);

  // 9 & 10. Utilisateur non authentifié (401) et utilisateur client (403)
  const anon = await fetch(`${apiBase}/admin/ai/text-to-sql`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Quel est le stock actuel par article ?' }),
  });
  assert.equal(anon.status, 401);
  const custLogin = await fetch(`${apiBase}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'client@mon-resto.local', password: 'Client123!' }),
  });
  const custToken = (await custLogin.json()).token;
  const custRes = await fetch(`${apiBase}/admin/ai/text-to-sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${custToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ question: 'Quel est le stock actuel par article ?' }),
  });
  assert.equal(custRes.status, 403);
});
