const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('../public/js/admin-ai');

test('l’ouverture du dashboard IA déclenche une analyse et fusionne les appels simultanés', async () => {
  let calls = 0;
  let release;
  const loader = createLoader(async (method, path) => {
    calls++;
    assert.equal(method, 'GET');
    assert.equal(path, '/admin/ai/predictions');
    await new Promise((resolve) => { release = resolve; });
    return { analyzed_at: '2026-12-09T10:00:00.000Z' };
  });

  const firstOpen = loader.open();
  const secondOpen = loader.open();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 1);
  release();
  assert.deepEqual(await firstOpen, await secondOpen);

  const reopened = loader.open();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 2);
  release();
  await reopened;
});
