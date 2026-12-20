'use strict';

const { test: base, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

let activeEvidence = null;
const SENSITIVE_KEY = /(?:token|password|secret|reference|authorization|email|phone|card|address|user_id|actor_user_id|actor_name|customer|^name$|full.?name)/i;
const E2E_IMAGE_PLACEHOLDER = Buffer.from('R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=', 'base64');

function sanitizeEvidence(value, key = '') {
  if (SENSITIVE_KEY.test(key)) return undefined;
  if (Array.isArray(value)) return value.map((entry) => sanitizeEvidence(entry)).filter((entry) => entry !== undefined);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([childKey]) => !SENSITIVE_KEY.test(childKey))
      .map(([childKey, childValue]) => [childKey, sanitizeEvidence(childValue, childKey)])
      .filter(([, childValue]) => childValue !== undefined));
  }
  if (typeof value === 'string') return value
    .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [redacted]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email redacted]')
    .replace(/\+?216[\s().-]*\d(?:[\s().-]*\d){7,}/g, '[phone redacted]')
    .replace(/(?<![A-Z0-9])(?:\d[ -]?){13,19}(?![A-Z0-9])/g, '[card redacted]');
  return value;
}

async function recordHttpEvidence(label, response, requestMethod = null) {
  if (!activeEvidence) return;
  const request = typeof response.request === 'function' ? response.request() : null;
  const entry = {
    label, method: requestMethod || request?.method() || 'GET',
    path: new URL(response.url()).pathname, status: response.status(),
  };
  try {
    if ((response.headers()['content-type'] || '').includes('application/json')) {
      entry.body = sanitizeEvidence(await response.json());
    }
  } catch { /* response status remains useful if its body cannot be read */ }
  activeEvidence.http.push(sanitizeEvidence(entry));
}

async function captureEvidenceScreenshot(page, label) {
  if (!activeEvidence) return;
  const safeLabel = String(label).replace(/[^a-z0-9-]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'checkpoint';
  const sensitiveInputs = page.locator('input[type="password"], input[type="email"], input[type="tel"], input[name="phone"], #cnum, #cexp, #ccvv');
  const inputValues = await sensitiveInputs.evaluateAll((inputs) => inputs.map((input) => input.value));
  const paymentHint = page.locator('p').filter({ hasText: 'Paiement simulé' }).first();
  const hintCount = await paymentHint.count();
  const hintText = hintCount ? await paymentHint.textContent() : null;
  const footer = page.locator('footer');
  const footerVisibility = await footer.evaluateAll((nodes) => nodes.map((node) => node.style.visibility));
  await sensitiveInputs.evaluateAll((inputs) => inputs.forEach((input) => { input.value = '••••••'; }));
  if (hintCount) await paymentHint.evaluate((node) => { node.style.visibility = 'hidden'; });
  await footer.evaluateAll((nodes) => nodes.forEach((node) => { node.style.visibility = 'hidden'; }));
  await page.evaluate(() => {
    for (const node of document.querySelectorAll('body *')) {
      if (node.children.length) continue;
      const original = node.textContent;
      const masked = original
        .replace(/(?:\d[ -]?){13,19}/g, '[card redacted]')
        .replace(/\+?216[\s().-]*\d(?:[\s().-]*\d){7,}/g, '[phone redacted]')
        .replace(/(?:Carte|Card)\s+[^\n]*?\b\d{4}\b/gi, '[payment card redacted]')
        .replace(/PAY-[A-Z0-9-]+/gi, '[payment reference redacted]');
      if (masked !== original) {
        node.dataset.xrayEvidenceMasked = '1';
        node.__xrayEvidenceOriginalText = original;
        node.textContent = masked;
      }
    }
  });
  try {
    const body = await page.screenshot({ fullPage: true, animations: 'disabled' });
    await activeEvidence.testInfo.attach(`xray-screenshot-${safeLabel}.png`, { body, contentType: 'image/png' });
    activeEvidence.screenshotCount += 1;
  } finally {
    await sensitiveInputs.evaluateAll((inputs, values) => inputs.forEach((input, index) => { input.value = values[index] ?? ''; }), inputValues);
    if (hintCount) await paymentHint.evaluate((node, text) => { node.textContent = text; node.style.visibility = ''; }, hintText);
    await footer.evaluateAll((nodes, visibility) => nodes.forEach((node, index) => { node.style.visibility = visibility[index] ?? ''; }), footerVisibility);
    await page.evaluate(() => {
      document.querySelectorAll('[data-xray-evidence-masked="1"]').forEach((node) => {
        node.textContent = node.__xrayEvidenceOriginalText;
        delete node.__xrayEvidenceOriginalText;
        delete node.dataset.xrayEvidenceMasked;
      });
    });
  }
}

function normalized(value) {
  const resolved = path.resolve(value);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

function verifiedTestDatabasePath() {
  const rawFile = process.env.DB_FILE || '';
  const rawExpected = process.env.E2E_EXPECTED_DB_FILE || '';
  const file = path.resolve(rawFile);
  const expected = path.resolve(rawExpected);
  const runDir = fs.realpathSync(process.env.E2E_RUN_DIR || '');
  const tempRoot = fs.realpathSync(require('node:os').tmpdir());
  const projectRoot = fs.realpathSync(path.resolve(__dirname, '..', '..', '..'));
  const dataDirectory = fs.realpathSync(path.resolve(projectRoot, 'data'));
  const realFile = fs.realpathSync(file);
  const baseURL = new URL(process.env.E2E_BASE_URL || '');
  const expectedBaseURL = process.env.E2E_EXPECTED_BASE_URL || '';
  const port = Number(baseURL.port);
  if (!path.isAbsolute(rawFile) || !path.isAbsolute(rawExpected)
      || normalized(file) !== normalized(expected) || normalized(realFile) !== normalized(file)
      || normalized(fs.realpathSync(path.dirname(file))) !== normalized(runDir)
      || !isInside(tempRoot, runDir) || normalized(path.dirname(runDir)) !== normalized(tempRoot)
      || isInside(dataDirectory, realFile) || !fs.existsSync(file)
      || !/^[a-f0-9]{64}$/i.test(process.env.E2E_RUNNER_TOKEN || '')
      || !/^(?:TEST-(?:0[1-9]|1[0-6])|PHASE-2C)$/.test(process.env.E2E_SCENARIO || '')
      || process.env.E2E_SEED_SCENARIO !== (process.env.E2E_SCENARIO === 'PHASE-2C'
        || Number((process.env.E2E_SCENARIO.match(/\d+$/) || ['0'])[0]) >= 11 ? 'PHASE-2C' : process.env.E2E_SCENARIO)
      || baseURL.protocol !== 'http:' || baseURL.hostname !== '127.0.0.1'
      || !port || port === 3000 || baseURL.pathname !== '/' || baseURL.search || baseURL.hash
      || baseURL.username || baseURL.password || baseURL.origin !== expectedBaseURL
      || expectedBaseURL !== `http://127.0.0.1:${port}`) {
    throw new Error('Refusing to inspect a database outside this isolated E2E run.');
  }
  return file;
}

function assertSafeIsolation() {
  verifiedTestDatabasePath();
}

function inspectTestDatabase(read) {
  const file = verifiedTestDatabasePath();
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const result = read(db);
    if (activeEvidence) activeEvidence.sqlite.push(sanitizeEvidence(result));
    return result;
  }
  finally { db.close(); }
}

function replayStockConsumption(orderId, paymentId) {
  verifiedTestDatabasePath();
  const projectRoot = fs.realpathSync(path.resolve(__dirname, '..', '..', '..'));
  const { db, tx } = require(path.join(projectRoot, 'server', 'lib', 'db'));
  const stock = require(path.join(projectRoot, 'server', 'lib', 'stock'));
  return tx(() => stock.consume(orderId, paymentId));
}

const test = base.extend({
  appPage: async ({ page }, use, testInfo) => {
    assertSafeIsolation();
    await page.route('https://images.unsplash.com/**', (route) => route.fulfill({
      status: 200,
      contentType: 'image/gif',
      body: E2E_IMAGE_PLACEHOLDER,
    }));
    activeEvidence = { testInfo, http: [], sqlite: [], pending: [], screenshotCount: 0 };
    const requestContext = page.request;
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const original = requestContext[method].bind(requestContext);
      requestContext[method] = async (...args) => {
        const response = await original(...args);
        await recordHttpEvidence('page.request', response, method.toUpperCase());
        return response;
      };
    }
    const diagnostics = { pageErrors: [], consoleErrors: [], failedRequests: [], serverResponses: [] };
    const requestPath = (request) => {
      try { return new URL(request.url()).pathname; } catch { return '[invalid URL]'; }
    };
    page.on('pageerror', (error) => diagnostics.pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') diagnostics.consoleErrors.push(message.text());
    });
    page.on('requestfailed', (request) => diagnostics.failedRequests.push({
      method: request.method(), path: requestPath(request), error: request.failure()?.errorText || 'request failed',
    }));
    page.on('response', (response) => {
      if (new URL(response.url()).origin === new URL(process.env.E2E_BASE_URL).origin
          && new URL(response.url()).pathname.startsWith('/api/')) {
        const pending = recordHttpEvidence('browser', response);
        activeEvidence.pending.push(pending);
      }
      if (response.status() >= 500) diagnostics.serverResponses.push({
        method: response.request().method(), path: requestPath(response.request()), status: response.status(),
      });
    });
    await page.goto('/');
    await page.locator('#view').waitFor();
    await use(page);
    await Promise.allSettled(activeEvidence.pending);
    if (activeEvidence.screenshotCount === 0) await captureEvidenceScreenshot(page, 'final-state');
    await testInfo.attach('e2e-http-responses.json', {
      body: Buffer.from(JSON.stringify(activeEvidence.http, null, 2)), contentType: 'application/json',
    });
    await testInfo.attach('e2e-sqlite-checks.json', {
      body: Buffer.from(JSON.stringify(activeEvidence.sqlite, null, 2)), contentType: 'application/json',
    });
    await testInfo.attach('e2e-browser-diagnostics.json', {
      body: Buffer.from(JSON.stringify(diagnostics, null, 2)),
      contentType: 'application/json',
    });
    expect(diagnostics.pageErrors, 'La page ne doit pas produire d’erreur JavaScript').toEqual([]);
    expect(diagnostics.serverResponses, 'Aucune route ne doit répondre en erreur serveur').toEqual([]);
    expect(diagnostics.failedRequests.filter((request) => request.path.startsWith('/api/')),
      'Les requêtes API ne doivent pas échouer au niveau réseau').toEqual([]);
  },
});

module.exports = {
  test, expect, inspectTestDatabase, replayStockConsumption, recordHttpEvidence, captureEvidenceScreenshot,
};
