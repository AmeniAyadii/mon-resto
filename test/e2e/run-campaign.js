'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = fs.realpathSync(path.resolve(__dirname, '..', '..'));
const scenarios = Array.from({ length: 16 }, (_, index) => `TEST-${String(index + 1).padStart(2, '0')}`);

function redact(value) {
  return String(value)
    .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [redacted]')
    .replace(/(["']?(?:access[_-]?token|refresh[_-]?token|token|password|secret|api[_-]?key|authorization)["']?\s*[:=]\s*["']?)[^,"'\s}]+/gi, '$1[redacted]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email redacted]')
    .replace(/\+?216[\s().-]*\d(?:[\s().-]*\d){7,}/g, '[phone redacted]')
    .replace(/(?<![A-Z0-9])(?:\d[ -]?){13,19}(?![A-Z0-9])/g, (candidate) => {
      const digits = candidate.replace(/\D/g, '');
      let sum = 0;
      [...digits].reverse().forEach((character, index) => {
        let digit = Number(character);
        if (index % 2) { digit *= 2; if (digit > 9) digit -= 9; }
        sum += digit;
      });
      return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0 ? '[card redacted]' : candidate;
    });
}

function campaignEnvironment(campaignDir) {
  const env = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'USERPROFILE', 'LOCALAPPDATA', 'ProgramFiles', 'ComSpec']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  env.NODE_ENV = 'test';
  env.E2E_CAMPAIGN_DIR = campaignDir;
  return env;
}

function runScenario(scenario, campaignDir) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(__dirname, 'run-isolated.js'), '--grep', scenario], {
      cwd: root, env: campaignEnvironment(campaignDir), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout = (stdout + chunk.toString()).slice(-100_000); });
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-30_000); });
    child.once('error', (error) => resolve({ result: null, exitCode: 1, error: redact(error.message) }));
    child.once('exit', (code, signal) => {
      const matches = [...stdout.matchAll(/^E2E_SCENARIO_RESULT (\{.*\})$/gm)];
      let result = null;
      if (matches.length) {
        try { result = JSON.parse(matches.at(-1)[1]); } catch { /* a malformed runner result fails closed */ }
      }
      resolve({ result, exitCode: code ?? (signal ? 1 : 0), error: result ? null : redact(stderr || stdout || 'Runner produced no structured scenario result.') });
    });
  });
}

function md(value) { return String(value ?? '').replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>'); }

function writeReports(reportDir, report) {
  const jsonPath = path.join(reportDir, 'campaign.json');
  const markdownPath = path.join(reportDir, 'campaign.md');
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  const rows = report.scenarios.map((scenario) =>
    `| ${scenario.scenario} | ${scenario.status} | ${scenario.durationMs} ms | ${md(scenario.error || scenario.tests.map((test) => test.name).join(', '))} |`);
  const markdown = [
    '# Campagne Playwright Mon-Resto', '',
    `- Résultat global : **${report.status}**`,
    `- Début : ${report.startedAt}`,
    `- Fin : ${report.finishedAt}`,
    `- Node.js : ${report.nodeVersion}`,
    `- Playwright : ${report.playwrightVersion}`,
    '', '| Scénario | Résultat | Durée | Test / erreur |', '|---|---:|---:|---|', ...rows,
    '', '## Assertions couvertes', '',
    ...report.scenarios.map((scenario) => `- **${scenario.scenario}** — ${md(scenario.assertionsSummary || 'Aucun résumé disponible.')}`),
    '', '## Diagnostics', '',
    ...report.scenarios.flatMap((scenario) => {
      const entries = [];
      for (const test of scenario.tests) for (const error of test.errors || []) entries.push(`- ${scenario.scenario} — échec : ${md(error)}`);
      for (const error of scenario.serverErrors || []) entries.push(`- ${scenario.scenario} — serveur : ${md(error)}`);
      for (const diagnostic of scenario.browserDiagnostics || []) {
        for (const error of diagnostic.pageErrors || []) entries.push(`- ${scenario.scenario} — JavaScript : ${md(error)}`);
        for (const error of diagnostic.consoleErrors || []) entries.push(`- ${scenario.scenario} — console : ${md(error)}`);
        for (const request of diagnostic.failedRequests || []) entries.push(`- ${scenario.scenario} — réseau : ${md(`${request.method} ${request.path} (${request.error})`)}`);
        for (const response of diagnostic.serverResponses || []) entries.push(`- ${scenario.scenario} — HTTP ${response.status} : ${md(`${response.method} ${response.path}`)}`);
      }
      return entries;
    }),
    '', 'Les bases temporaires ne sont pas conservées. Les traces et captures sont conservées uniquement pour les scénarios en échec.', '',
  ].join('\n');
  fs.writeFileSync(markdownPath, markdown, { encoding: 'utf8', flag: 'wx' });
  return { jsonPath, markdownPath };
}

async function main() {
  if (process.argv.length > 2) throw new Error('Le runner de campagne n’accepte aucun filtre : il exécute toujours TEST-01 à TEST-16.');
  const started = new Date();
  const campaignId = `campaign-${started.toISOString().replace(/[-:.]/g, '')}-${process.pid}`;
  const campaignRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-e2e-campaign-'));
  const campaignDir = path.join(campaignRoot, campaignId);
  fs.mkdirSync(campaignDir, { recursive: false });
  const results = [];
  let isolationLost = false;

  for (const scenario of scenarios) {
    if (isolationLost) {
      results.push({
        scenario, status: 'SKIPPED', durationMs: 0, tests: [], assertionsSummary: null,
        browserDiagnostics: [], serverErrors: [], error: 'Scenario non lancé : nettoyage et isolation du scénario précédent non confirmés.',
        isolationVerified: false, serverStopped: false, temporaryDirectoryRemoved: false, retainedArtifacts: [],
      });
      continue;
    }
    process.stdout.write(`Campagne : lancement isolé de ${scenario}…\n`);
    const startedScenario = Date.now();
    const execution = await runScenario(scenario, campaignDir);
    const scenarioResult = execution.result;
    const safeResult = scenarioResult ? {
      ...scenarioResult,
      tests: (scenarioResult.tests || []).map((test) => ({ ...test, errors: (test.errors || []).map(redact) })),
      browserDiagnostics: JSON.parse(redact(JSON.stringify(scenarioResult.browserDiagnostics || []))),
      serverErrors: (scenarioResult.serverErrors || []).map(redact),
      error: scenarioResult.error ? redact(scenarioResult.error) : execution.error,
    } : null;
    const status = execution.exitCode === 0 && safeResult?.status === 'PASS' ? 'PASS' : 'FAIL';
    const entry = safeResult ? {
      ...safeResult, status,
      durationMs: Number(safeResult.durationMs) || Date.now() - startedScenario,
      assertionsSummary: safeResult.assertionsSummary || null,
    } : {
      scenario, status, durationMs: Date.now() - startedScenario, tests: [], assertionsSummary: null,
      browserDiagnostics: [], serverErrors: [], error: execution.error || `Runner terminé avec le code ${execution.exitCode}.`,
      isolationVerified: false, serverStopped: false, temporaryDirectoryRemoved: false, retainedArtifacts: [],
    };
    results.push(entry);
    process.stdout.write(`${scenario} : ${status} (${entry.durationMs} ms)\n`);
    if (status === 'FAIL' && (!entry.isolationVerified || !entry.serverStopped || !entry.temporaryDirectoryRemoved)) isolationLost = true;
  }

  const report = {
    campaignId, status: results.length === scenarios.length && results.every((result) => result.status === 'PASS') ? 'PASS' : 'FAIL',
    startedAt: started.toISOString(), finishedAt: new Date().toISOString(),
    nodeVersion: process.version, playwrightVersion: require('@playwright/test/package.json').version,
    scenarios: results,
  };
  const files = writeReports(campaignDir, report);
  process.stdout.write(`Résultat global : ${report.status}\nRapport JSON : ${files.jsonPath}\nRapport Markdown : ${files.markdownPath}\n`);
  return report.status === 'PASS' ? 0 : 1;
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`${redact(error.stack || error.message || String(error))}\n`);
  process.exitCode = 1;
});
