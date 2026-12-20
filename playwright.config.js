'use strict';

const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { defineConfig } = require('@playwright/test');

function normalized(value) {
  const resolved = path.resolve(value);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

function validateIsolatedRunnerEnvironment() {
  const required = ['E2E_BASE_URL', 'E2E_EXPECTED_BASE_URL', 'E2E_ARTIFACTS_DIR', 'E2E_RUN_DIR',
    'DB_FILE', 'E2E_EXPECTED_DB_FILE', 'E2E_SCENARIO', 'E2E_SEED_SCENARIO', 'E2E_RUNNER_TOKEN'];
  if (required.some((key) => !process.env[key])) {
    throw new Error('Lancez Playwright avec `npm run test:e2e` pour garantir l’isolation E2E.');
  }
  if (!/^[a-f0-9]{64}$/i.test(process.env.E2E_RUNNER_TOKEN)) {
    throw new Error('Playwright requires an isolated runner invocation.');
  }
  const runDir = fs.realpathSync(process.env.E2E_RUN_DIR);
  const tempRoot = fs.realpathSync(os.tmpdir());
  const dbFile = path.resolve(process.env.DB_FILE);
  const expectedDb = path.resolve(process.env.E2E_EXPECTED_DB_FILE);
  const realDb = fs.realpathSync(dbFile);
  const projectRoot = fs.realpathSync(__dirname);
  const dataDir = fs.realpathSync(path.resolve(projectRoot, 'data'));
  const outputDir = path.resolve(process.env.E2E_ARTIFACTS_DIR);
  const expectedOutputDir = path.join(runDir, 'playwright-results');
  const baseURL = new URL(process.env.E2E_BASE_URL);
  const expectedBaseURL = process.env.E2E_EXPECTED_BASE_URL;
  const port = Number(baseURL.port);
  const scenario = process.env.E2E_SCENARIO;
  const validScenario = /^(?:TEST-(?:0[1-9]|1[0-6])|PHASE-2C)$/.test(scenario);
  const seedScenario = scenario === 'PHASE-2C' || Number((scenario.match(/\d+$/) || ['0'])[0]) >= 11
    ? 'PHASE-2C' : scenario;
  if (!isInside(tempRoot, runDir) || normalized(path.dirname(runDir)) !== normalized(tempRoot)
      || !path.basename(runDir).startsWith('mon-resto-e2e-')
      || !path.isAbsolute(process.env.DB_FILE) || !path.isAbsolute(process.env.E2E_EXPECTED_DB_FILE)
      || normalized(dbFile) !== normalized(expectedDb) || normalized(realDb) !== normalized(dbFile)
      || normalized(fs.realpathSync(path.dirname(dbFile))) !== normalized(runDir)
      || isInside(dataDir, realDb) || !fs.existsSync(dbFile)
      || normalized(outputDir) !== normalized(expectedOutputDir)
      || (fs.existsSync(outputDir) && !isInside(runDir, fs.realpathSync(outputDir)))
      || !validScenario || process.env.E2E_SEED_SCENARIO !== seedScenario
      || baseURL.protocol !== 'http:' || baseURL.hostname !== '127.0.0.1' || !port || port === 3000
      || baseURL.pathname !== '/' || baseURL.search || baseURL.hash || baseURL.username || baseURL.password
      || expectedBaseURL !== `http://127.0.0.1:${port}` || baseURL.origin !== expectedBaseURL) {
    throw new Error('Playwright rejected a non-isolated E2E database or URL.');
  }
}

validateIsolatedRunnerEnvironment();

if (!process.env.E2E_BASE_URL || !process.env.E2E_ARTIFACTS_DIR) {
  throw new Error('Lancez Playwright avec `npm run test:e2e` pour garantir l’isolation E2E.');
}

module.exports = defineConfig({
  testDir: './test/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: 'list',
  outputDir: path.resolve(process.env.E2E_ARTIFACTS_DIR),
  use: {
    baseURL: process.env.E2E_BASE_URL,
    browserName: 'chromium',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
