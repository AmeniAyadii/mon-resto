process.env.DB_FILE = ':memory:';
const { test, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../server/index');
const { db, tx } = require('../server/lib/db');
const { assertTestDatabase } = require('../server/lib/simulationGuard');
const { buildPlan, validatePlan, runPlan, createCoherentBackup, TARGETS, SIMULATION_KEY } = require('../server/lib/simulationRunner');

before(() => createApp());

test('simulation guard accepts only the explicit test database path', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-guard-'));
  fs.mkdirSync(path.join(root, 'data'));
  fs.writeFileSync(path.join(root, 'data', 'mon-resto-test.db'), '');
  fs.writeFileSync(path.join(root, 'data', 'mon-resto.db'), '');
  assert.equal(assertTestDatabase({ DB_FILE: 'data/mon-resto-test.db' }, root), path.join(root, 'data', 'mon-resto-test.db'));
  for (const env of [{}, { DB_FILE: '' }, { DB_FILE: 'data/mon-resto.db' }, { DB_FILE: ':memory:' }, { DB_FILE: 'data/other.db' }]) {
    assert.throws(() => assertTestDatabase(env, root), /Simulation refusée/);
  }
  fs.rmSync(root, { recursive: true, force: true });
});

test('plan contient les objectifs, 16 dates sur 30 jours et 3 limonades par commande', () => {
  const now = new Date('2026-12-09T10:00:00.000Z');
  const plan = buildPlan(now);
  assert.equal(plan.length, 16);
  const totals = Object.fromEntries(Object.keys(TARGETS).map((name) => [name, 0]));
  for (const order of plan) {
    assert.equal(order.lines['Limonade maison'], 3);
    for (const [name, qty] of Object.entries(order.lines)) {
      assert.ok(qty >= 1 && qty <= 3);
      totals[name] += qty;
    }
  }
  assert.deepEqual(totals, TARGETS);
  assert.equal(Math.floor((Date.parse(plan[0].at) - Date.parse(plan[15].at)) / 86400000), 29);
});

test('prévalidation refuse un stock insuffisant sans créer de commande', () => {
  const plan = buildPlan();
  const target = db.prepare('SELECT id FROM items WHERE name=?').get('Limonade maison');
  db.prepare('UPDATE stock SET quantity=1,reserved=0 WHERE item_id=?').run(target.id);
  assert.throws(() => validatePlan(plan), /Stock insuffisant/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  db.prepare('UPDATE stock SET quantity=100,reserved=0 WHERE item_id=?').run(target.id);
});

test('simulation est atomique, suit le cycle métier et conserve l’isolation en mémoire', () => {
  const plan = buildPlan();
  const names = Object.keys(TARGETS);
  for (const name of names) {
    const id = db.prepare('SELECT id FROM items WHERE name=?').get(name).id;
    db.prepare('UPDATE stock SET quantity=100,reserved=0 WHERE item_id=?').run(id);
  }
  const settingsBefore = db.prepare(`SELECT i.name,ss.lead_time_days,ss.is_promotion FROM items i
    LEFT JOIN item_supply_settings ss ON ss.item_id=i.id WHERE i.name IN (?,?,?,?) ORDER BY i.name`).all(...names);
  const checked = validatePlan(plan);
  const stocksBefore = Object.fromEntries(names.map((name) => [name, db.prepare('SELECT quantity FROM stock WHERE item_id=?').get(checked.itemIds[name]).quantity]));
  const broken = plan.map((order, index) => index === 1 ? { ...order, at: 'invalid-date' } : order);
  assert.throws(() => tx(() => runPlan(broken, checked)), /Date invalide/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  for (const name of names) assert.equal(db.prepare('SELECT quantity FROM stock WHERE item_id=?').get(checked.itemIds[name]).quantity, stocksBefore[name]);

  db.exec(`CREATE TEMP TRIGGER abort_second_synthetic_order BEFORE INSERT ON orders
    WHEN NEW.note='${SIMULATION_KEY}-02' BEGIN SELECT RAISE(ABORT,'forced rollback fixture'); END`);
  assert.throws(() => tx(() => runPlan(plan, checked)), /forced rollback fixture/);
  db.exec('DROP TRIGGER abort_second_synthetic_order');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  for (const name of names) assert.equal(db.prepare('SELECT quantity FROM stock WHERE item_id=?').get(checked.itemIds[name]).quantity, stocksBefore[name]);

  const result = tx(() => runPlan(plan, validatePlan(plan)));
  assert.equal(result.count, 16);
  assert.deepEqual(result.quantities, TARGETS);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders WHERE note LIKE ?').get(`${SIMULATION_KEY}-%`).n, 16);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders WHERE note LIKE ? AND (status!='delivered' OR payment_status!='paid' OR order_type!='pickup' OR payment_method!='cash')").get(`${SIMULATION_KEY}-%`).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM order_lines ol JOIN orders o ON o.id=ol.order_id WHERE o.note LIKE ? AND (ol.qty<1 OR ol.qty>3)").get(`${SIMULATION_KEY}-%`).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM payments p JOIN orders o ON o.id=p.order_id WHERE o.note LIKE ? AND p.status!='paid'").get(`${SIMULATION_KEY}-%`).n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM stock_reservations sr JOIN orders o ON o.id=sr.order_id WHERE o.note LIKE ? AND sr.status!='consumed'").get(`${SIMULATION_KEY}-%`).n, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM stock_movements sm JOIN orders o ON o.id=sm.order_id
    WHERE o.note LIKE ? AND ((sm.type='reservation' AND sm.created_at!=o.created_at)
      OR (sm.type='consumption' AND sm.created_at!=(SELECT MAX(h.created_at) FROM order_status_history h WHERE h.order_id=o.id)))`).get(`${SIMULATION_KEY}-%`).n, 0);
  const historyCounts = db.prepare("SELECT COUNT(*) AS n FROM order_status_history h JOIN orders o ON o.id=h.order_id WHERE o.note LIKE ? GROUP BY h.order_id").all(`${SIMULATION_KEY}-%`);
  assert.ok(historyCounts.length === 16 && historyCounts.every((row) => row.n === 5));
  assert.deepEqual(db.prepare(`SELECT i.name,ss.lead_time_days,ss.is_promotion FROM items i
    LEFT JOIN item_supply_settings ss ON ss.item_id=i.id WHERE i.name IN (?,?,?,?) ORDER BY i.name`).all(...names), settingsBefore);
});

test('sauvegarde cohérente VACUUM INTO cible un fichier distinct', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-backup-'));
  fs.mkdirSync(path.join(root, 'data'));
  const source = path.join(root, 'data', 'mon-resto-test.db');
  fs.writeFileSync(source, 'placeholder');
  const backup = createCoherentBackup(db, source, new Date('2026-12-09T10:00:00.000Z'), root);
  assert.ok(backup.startsWith(path.join(root, 'data')));
  assert.notEqual(path.resolve(backup), path.resolve(source));
  const { DatabaseSync } = require('node:sqlite');
  const snapshot = new DatabaseSync(backup, { readOnly: true });
  assert.equal(snapshot.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  snapshot.close();
  fs.rmSync(root, { recursive: true, force: true });
});
