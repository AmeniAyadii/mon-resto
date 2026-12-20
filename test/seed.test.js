const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function runSeed(file) {
  const script = `
    const { db } = require('./server/lib/db');
    const { seed } = require('./server/lib/seed');
    seed();
    const count = db.prepare('SELECT COUNT(*) AS n FROM items').get().n;
    const joined = db.prepare('SELECT COUNT(*) AS n FROM items i JOIN stock s ON s.item_id=i.id').get().n;
    const initialNonzero = db.prepare('SELECT COUNT(*) AS n FROM stock WHERE quantity<>0 OR reserved<>0').get().n;
    const preservedId = db.prepare("SELECT id FROM items WHERE name='Margherita'").get().id;
    const missingId = db.prepare("SELECT id FROM items WHERE name='Salade méchouia'").get().id;
    db.prepare('UPDATE stock SET quantity=37,reserved=4,low_stock_threshold=6 WHERE item_id=?').run(preservedId);
    db.prepare('DELETE FROM stock WHERE item_id=?').run(missingId);
    seed();
    seed();
    const preserved = db.prepare('SELECT quantity,reserved,low_stock_threshold FROM stock WHERE item_id=?').get(preservedId);
    const repaired = db.prepare('SELECT quantity,reserved,low_stock_threshold FROM stock WHERE item_id=?').get(missingId);
    const finalJoined = db.prepare('SELECT COUNT(*) AS n FROM items i JOIN stock s ON s.item_id=i.id').get().n;
    console.log(JSON.stringify({count,joined,initialNonzero,preserved,repaired,finalJoined}));
    db.close();
  `;
  const result = spawnSync(process.execPath, ['-e', script], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, DB_FILE: file }, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout.trim().split(/\r?\n/).at(-1));
}

test('seed initialise les stocks manquants sans altérer les stocks existants', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-seed-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const result = runSeed(path.join(dir, 'seed.db'));

  assert.equal(result.count, 22);
  assert.equal(result.joined, result.count);
  assert.equal(result.initialNonzero, 0);
  assert.deepEqual({ ...result.preserved }, { quantity: 37, reserved: 4, low_stock_threshold: 6 });
  assert.deepEqual({ ...result.repaired }, { quantity: 0, reserved: 0, low_stock_threshold: 10 });
  assert.equal(result.finalJoined, result.count);
});
