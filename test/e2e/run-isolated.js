'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');

const root = fs.realpathSync(path.resolve(__dirname, '..', '..'));
const mainDbPath = path.resolve(root, 'data', 'mon-resto.db');
const testDbPath = path.resolve(root, 'data', 'mon-resto-test.db');
const cliPath = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
const ownedEvidenceDirectories = new Map();
const EVIDENCE_SCENARIO_PATTERN = /^(?:TEST-(?:0[1-9]|1[0-6])|PHASE-2C)$/;
const bootScript = String.raw`
const fs = require('node:fs');
const path = require('node:path');
const root = fs.realpathSync(process.env.E2E_PROJECT_ROOT);
const dbFile = path.resolve(process.env.DB_FILE || '');
const expected = path.resolve(process.env.E2E_EXPECTED_DB_FILE || '');
const runDir = path.resolve(process.env.E2E_RUN_DIR || '');
const tempRoot = fs.realpathSync(require('node:os').tmpdir());
const normalized = (value) => process.platform === 'win32' ? value.toLowerCase() : value;
const bootOnly = process.env.E2E_BOOT_ONLY === '1';
const isInside = (parent, candidate) => {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
};
const protectedFiles = [path.join(root, 'data', 'mon-resto.db'), path.join(root, 'data', 'mon-resto-test.db')];
const realRunDir = fs.realpathSync(runDir);
const realDb = path.join(fs.realpathSync(path.dirname(dbFile)), path.basename(dbFile));
  if ((process.env.E2E_BOOT_ONLY !== undefined && !bootOnly)
  || (process.env.E2E_ALLOW_TEMP_MIGRATIONS !== undefined && process.env.E2E_ALLOW_TEMP_MIGRATIONS !== '1')
  || (process.env.E2E_ALLOW_TEMP_MIGRATIONS === '1' && !bootOnly)
  || (bootOnly && (process.env.E2E_ALLOW_TEMP_MIGRATIONS !== '1' || process.env.E2E_SEED_DISABLED !== '1'))) {
  process.stderr.write('E2E safety guard rejected the boot-only authorization flags.\n'); process.exit(70);
}
if (!path.isAbsolute(process.env.DB_FILE || '') || normalized(dbFile) !== normalized(expected)
  || normalized(realDb) !== normalized(dbFile) || !isInside(tempRoot, realRunDir)
  || normalized(path.dirname(realDb)) !== normalized(realRunDir)
  || protectedFiles.some((file) => normalized(realDb) === normalized(file))
  || isInside(fs.realpathSync(path.join(root, 'data')), realDb)) {
  process.stderr.write('E2E safety guard rejected the database path.\n'); process.exit(70);
}
if (bootOnly && (normalized(realRunDir) !== normalized(runDir)
  || normalized(path.dirname(realRunDir)) !== normalized(tempRoot)
  || !path.basename(realRunDir).startsWith('mon-resto-e2e-boot-')
  || fs.lstatSync(runDir).isSymbolicLink()
  || normalized(dbFile) !== normalized(path.join(realRunDir, 'mon-resto-e2e.sqlite')))) {
  process.stderr.write('E2E safety guard rejected the boot-only temporary directory.\n'); process.exit(70);
}
if (!fs.existsSync(path.dirname(dbFile)) || fs.existsSync(dbFile)) {
  process.stderr.write('E2E safety guard requires a new database in an existing temporary directory.\n'); process.exit(70);
}
const { db } = require('./server/lib/db');
let app;
if (bootOnly) {
  if (process.env.E2E_SEED_DISABLED !== '1') {
    process.stderr.write('E2E safety guard requires seed-disabled boot-only mode.\n'); process.exit(70);
  }
  app = require('./server/index').createApp({ seedDatabase: false });
} else {
  require('./test/e2e/fixtures/test-data').seedTestDatabase(db, { scenario: process.env.E2E_SEED_SCENARIO || process.env.E2E_SCENARIO });
  app = require('./server/index').createApp();
}
const server = app.listen(0, '127.0.0.1', () => {
  const address = server.address();
  if (!address || address.address !== '127.0.0.1' || !address.port || address.port === 3000) {
    process.stderr.write('E2E safety guard rejected the server binding.\n');
    return stop();
  }
  process.stdout.write('E2E_READY ' + address.port + '\n');
});
let stopping = false;
function stop() {
  if (stopping) return; stopping = true;
  server.close(() => { db.close(); process.stdout.write('E2E_STOPPED\n'); process.exit(0); });
  setTimeout(() => { try { db.close(); } catch {} process.exit(1); }, 5000).unref();
}
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { if (chunk.includes('E2E_STOP')) stop(); });
process.on('SIGTERM', stop); process.on('SIGINT', stop);
`;

function safeEnvironment(dbFile, runDir, canonicalMainDb) {
  const keep = ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'USERPROFILE', 'LOCALAPPDATA', 'ProgramFiles', 'ComSpec'];
  const env = {};
  for (const key of keep) if (process.env[key]) env[key] = process.env[key];
  // Do not inherit DB_FILE, NODE_OPTIONS, application secrets, or values from .env.
  env.NODE_ENV = 'test';
  env.DB_FILE = dbFile;
  env.E2E_EXPECTED_DB_FILE = dbFile;
  if (canonicalMainDb) env.E2E_MAIN_DB_CANONICAL = canonicalMainDb;
  env.E2E_PROJECT_ROOT = root;
  env.E2E_RUN_DIR = runDir;
  env.E2E_RUNNER_TOKEN = crypto.randomBytes(32).toString('hex');
  return env;
}

function lstatIfPresent(target) {
  try { return fs.lstatSync(target); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

function assertNoSymlinkComponents(target, allowedRoot) {
  const rootPath = path.resolve(allowedRoot);
  const targetPath = path.resolve(target);
  if (!isInside(rootPath, targetPath)) throw new Error(`Refusing path outside the authorized directory: ${targetPath}`);
  const rootStat = fs.lstatSync(rootPath);
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()
      || normalized(fs.realpathSync(rootPath)) !== normalized(rootPath)) {
    throw new Error(`Refusing a non-canonical or linked directory: ${rootPath}`);
  }
  let current = rootPath;
  const parts = path.relative(rootPath, targetPath).split(path.sep).filter(Boolean);
  for (let index = 0; index < parts.length; index += 1) {
    current = path.join(current, parts[index]);
    const stat = fs.lstatSync(current);
    if (stat.isSymbolicLink()) throw new Error(`Refusing a symbolic link in the path: ${current}`);
    if (index < parts.length - 1 && !stat.isDirectory()) {
      throw new Error(`Refusing a non-directory path component: ${current}`);
    }
    if (normalized(fs.realpathSync(current)) !== normalized(current)) {
      throw new Error(`Refusing a non-canonical path component: ${current}`);
    }
  }
  return targetPath;
}

function ensureDirectoryChain(base, components) {
  const basePath = path.resolve(base);
  assertNoSymlinkComponents(basePath, basePath);
  let current = basePath;
  for (const component of components) {
    if (!component || component === '.' || component === '..' || path.basename(component) !== component) {
      throw new Error(`Refusing an invalid directory component: ${component}`);
    }
    current = path.join(current, component);
    if (!lstatIfPresent(current)) {
      try { fs.mkdirSync(current); }
      catch (error) { if (error.code !== 'EEXIST') throw error; }
    }
    assertNoSymlinkComponents(current, basePath);
  }
  return current;
}

function mkdirExclusive(directory, authorizedRoot, description) {
  if (!isInside(authorizedRoot, directory) || normalized(path.resolve(directory)) === normalized(path.resolve(authorizedRoot))) {
    throw new Error(`Refusing ${description} outside its authorized parent.`);
  }
  try { fs.mkdirSync(directory); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Evidence collision: ${description} already exists.`);
    throw error;
  }
  assertNoSymlinkComponents(directory, authorizedRoot);
  return directory;
}

function writeExclusiveFile(target, content, authorizedRoot) {
  const filePath = path.resolve(target);
  if (!isInside(authorizedRoot, filePath) || normalized(filePath) === normalized(path.resolve(authorizedRoot))) {
    throw new Error(`Refusing evidence file outside its authorized directory: ${filePath}`);
  }
  const parent = path.dirname(filePath);
  assertNoSymlinkComponents(parent, authorizedRoot);
  if (lstatIfPresent(filePath)) throw new Error(`Evidence collision: refusing to replace ${filePath}.`);
  try { fs.writeFileSync(filePath, content, { flag: 'wx', encoding: 'utf8' }); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Evidence collision: refusing to replace ${filePath}.`);
    throw error;
  }
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()
      || normalized(fs.realpathSync(filePath)) !== normalized(filePath)) {
    throw new Error(`Evidence file failed canonical path validation: ${filePath}`);
  }
  return filePath;
}

function readEvidenceJson(filePath, authorizedRoot) {
  assertNoSymlinkComponents(filePath, authorizedRoot);
  const stat = fs.lstatSync(filePath);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error(`Refusing non-file evidence input: ${filePath}`);
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function assertOwnedEvidenceDirectory(destination, scenario) {
  if (!EVIDENCE_SCENARIO_PATTERN.test(scenario || '')) {
    throw new Error(`Evidence scenario is not authorized: ${scenario || '(empty)'}`);
  }
  const evidenceRoot = path.join(root, 'test-results', 'xray-evidence');
  const scenarioRoot = path.join(evidenceRoot, scenario);
  const destinationPath = path.resolve(destination);
  const owned = ownedEvidenceDirectories.get(normalized(destinationPath));
  if (!owned || owned.scenario !== scenario
      || normalized(path.dirname(destinationPath)) !== normalized(scenarioRoot)
      || !isInside(scenarioRoot, destinationPath) || normalized(destinationPath) === normalized(scenarioRoot)) {
    throw new Error('Evidence destination is not the exclusive directory created by this run.');
  }
  assertNoSymlinkComponents(scenarioRoot, root);
  const canonicalDestination = assertNoSymlinkComponents(destinationPath, scenarioRoot);
  if (normalized(canonicalDestination) !== normalized(owned.canonicalDestination)) {
    throw new Error('Evidence destination changed after it was created.');
  }
  return { evidenceRoot, scenarioRoot, destination: canonicalDestination };
}

function evidenceDirectory(candidate, scenario) {
  if (!candidate) return null;
  const evidenceRoot = path.resolve(root, 'test-results', 'xray-evidence');
  const requestedRoot = path.resolve(candidate);
  if (normalized(requestedRoot) !== normalized(evidenceRoot)) {
    throw new Error('Evidence output must stay inside test-results/xray-evidence.');
  }
  if (!EVIDENCE_SCENARIO_PATTERN.test(scenario || '')) {
    throw new Error(`Evidence scenario is not authorized: ${scenario || '(empty)'}`);
  }
  const realRoot = ensureDirectoryChain(root, ['test-results', 'xray-evidence']);
  if (normalized(realRoot) !== normalized(evidenceRoot)) {
    throw new Error('Evidence root resolved outside its authorized project path.');
  }
  const scenarioRoot = ensureDirectoryChain(realRoot, [scenario]);
  const runLabel = `ui-${new Date().toISOString().replace(/[-:.]/g, '')}-${process.pid}-${crypto.randomBytes(16).toString('hex')}`;
  const destination = path.join(scenarioRoot, runLabel);
  mkdirExclusive(destination, scenarioRoot, `run directory ${runLabel}`);
  mkdirExclusive(path.join(destination, 'screenshots'), destination, 'screenshots directory');
  const canonicalDestination = fs.realpathSync(destination);
  ownedEvidenceDirectories.set(normalized(destination), { scenario, canonicalDestination });
  return destination;
}

function copyEvidenceAttachments(tests, runDir, destination, scenarioResult) {
  if (!destination) return [];
  const { destination: safeDestination } = assertOwnedEvidenceDirectory(destination, scenarioResult.scenario);
  assertNoSymlinkComponents(path.join(safeDestination, 'screenshots'), safeDestination);
  const written = [];
  for (const test of tests) for (const attachment of test.attachments || []) {
    const source = attachment.path ? path.resolve(attachment.path) : null;
    let content = null;
    const canonicalRunDir = fs.realpathSync(runDir);
    if (source && isInside(canonicalRunDir, source) && lstatIfPresent(source)) {
      assertNoSymlinkComponents(source, canonicalRunDir);
      if (!fs.lstatSync(source).isFile()) throw new Error(`Evidence attachment is not a regular file: ${source}`);
      content = fs.readFileSync(source);
    }
    else if (attachment.body) content = Buffer.from(attachment.body, 'base64');
    if (!content) continue;
    const isScreenshot = /^xray-screenshot-[\w-]+\.png$/i.test(attachment.name || '');
    const jsonNames = {
      'e2e-http-responses.json': 'http-responses.json',
      'e2e-sqlite-checks.json': 'sqlite-checks.json',
      'e2e-browser-diagnostics.json': 'browser-diagnostics.json',
    };
    if (isScreenshot) {
      const target = path.join(safeDestination, 'screenshots', path.basename(attachment.name));
      writeExclusiveFile(target, content, safeDestination);
      written.push(path.relative(safeDestination, target).replace(/\\/g, '/'));
    } else if (jsonNames[attachment.name]) {
      const target = path.join(safeDestination, jsonNames[attachment.name]);
      writeExclusiveFile(target, content, safeDestination);
      written.push(path.basename(target));
    }
  }
  if (scenarioResult.deferSummary) return written;
  written.unshift(...(scenarioResult.artifacts || []));
  const runEvidence = {
    scenario: scenarioResult.scenario, status: scenarioResult.status,
    durationMs: scenarioResult.durationMs, tests: scenarioResult.tests,
    collectedAt: new Date().toISOString(), nodeVersion: process.version,
    playwrightVersion: require('@playwright/test/package.json').version,
    assertionsSummary: scenarioResult.assertionsSummary, artifacts: written,
    isolationVerified: scenarioResult.isolationVerified,
    serverGracefullyStopped: scenarioResult.serverGracefullyStopped,
    temporaryDirectoryRemoved: scenarioResult.temporaryDirectoryRemoved,
  };
  writeExclusiveFile(path.join(safeDestination, 'run.json'), `${JSON.stringify(runEvidence, null, 2)}\n`, safeDestination);
  written.push('run.json');
  const httpPath = path.join(safeDestination, 'http-responses.json');
  const sqlitePath = path.join(safeDestination, 'sqlite-checks.json');
  const http = written.includes('http-responses.json') ? readEvidenceJson(httpPath, safeDestination) : [];
  const sqlite = written.includes('sqlite-checks.json') ? readEvidenceJson(sqlitePath, safeDestination) : [];
  const scenarioNotes = {
    'TEST-01': 'Écart fixture/Xray : le cas SCRUM-25 nomme Pizza Margherita ; cette exécution déterministe utilise Pizza Soleil E2E.',
    'TEST-04': 'Le refus de POST /api/orders (HTTP 409) est archivé. Les snapshots avant/après montrent les comptes commandes/paiements et le stock quantity/reserved vérifiés.',
    'TEST-05': 'Le paiement accepté et la consommation du stock sont vérifiés. L’idempotence porte sur stock.consume ; le rejeu complet de l’API de paiement n’est pas testé.',
    'TEST-06': 'Le refus POST /api/orders (HTTP 402) et les snapshots d’absence de commande/paiement et de stock inchangé sont archivés.',
    'TEST-07': 'Les refus d’accès à la commande et à son historique par HTTP 404 sont archivés ; l’historique et les snapshots SQLite avant/après sont vérifiés.',
    'TEST-08': 'Parcours UI de réclamation sur commande livrée, confirmation de création, contrôle SQLite en lecture seule et refus visible du doublon.',
    'TEST-09': 'Accès profil anonyme redirigé, connexion successive de deux comptes synthétiques et vérification UI que chacun ne voit que son profil.',
    'TEST-10': 'Page Questions SQL, accès admin, validation HTML, réponse du fournisseur Mock, affichage SQL/ligne et base temporaire inchangée face à une saisie hostile.',
    'TEST-11': 'Refus atomique d’un panier multi-articles lorsque le stock d’un article est insuffisant.',
    'TEST-12': 'Paiement Cash choisi et persisté dans la commande.',
    'TEST-13': 'Livraison et adresse persistées, frais calculés et adresse obligatoire vérifiée.',
    'TEST-14': 'Pickup choisi, persisté et affiché au détail de la commande.',
    'TEST-15': 'Colonnes de stock administrateur et ajustement du stock vérifiés.',
    'TEST-16': 'Soumission checkout refusée lorsque le panier est devenu vide.',
  };
  const markdown = [
    `# ${scenarioResult.scenario} — preuves d’exécution`, '',
    `- Statut du run isolé : **${scenarioResult.status}**`,
    `- Durée : ${scenarioResult.durationMs} ms`,
    `- Collecte UTC : ${runEvidence.collectedAt}`,
    `- Assertions : ${scenarioResult.assertionsSummary}`,
    `- Isolation SQLite : ${scenarioResult.isolationVerified ? 'confirmée' : 'non confirmée'}`,
    `- Serveur arrêté : ${scenarioResult.serverGracefullyStopped ? 'oui' : 'non confirmé'}`,
    `- Répertoire temporaire supprimé : ${scenarioResult.temporaryDirectoryRemoved ? 'oui' : 'non confirmé'}`,
    '', '## Réponses HTTP API observées', '',
    ...(http.length ? http.map((entry) => `- ${entry.method} ${entry.path} — HTTP ${entry.status}${entry.label ? ` (${entry.label})` : ''}`) : ['Aucune réponse API archivée.']),
    '', 'Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.',
    '', '## Lectures SQLite en lecture seule', '',
    ...(sqlite.length ? sqlite.map((entry, index) => `- Inspection ${index + 1} : ${JSON.stringify(entry)} (copie structurée dans \`sqlite-checks.json\`).`) : ['Aucune inspection SQLite appelée par ce scénario.']),
    '', '## Captures', '',
    ...(written.filter((file) => file.startsWith('screenshots/')).map((file) => `- [${path.basename(file)}](${file})`)),
    ...(written.some((file) => file.startsWith('screenshots/')) ? [] : ['Aucune capture n’a été produite.']),
    '', '## Note de traçabilité', '', scenarioNotes[scenarioResult.scenario] || 'Voir les assertions du test et les réponses/snapshots structurés joints.',
    '', 'Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.', '',
  ].join('\n');
  writeExclusiveFile(path.join(safeDestination, 'evidence.md'), markdown, safeDestination);
  written.push('evidence.md');
  return written;
}

function requestedScenario(args) {
  const filters = [];
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--grep' || args[index] === '-g') {
      if (args[index + 1]) filters.push(args[++index]);
      else filters.push('');
    } else if (args[index].startsWith('--grep=')) filters.push(args[index].slice('--grep='.length));
  }
  if (filters.length > 1) throw new Error('Choisissez exactement un seul scénario Playwright par exécution isolée.');
  const grep = filters[0] || null;
  if (!grep) throw new Error('Choisissez un seul scénario avec --grep TEST-01…TEST-16 ou lancez npm run test:e2e:all.');
  if (/^TEST-(?:0[1-9]|1[0-6])$/.test(grep)) return grep;
  if (SCENARIO_FILTERS[grep]) return grep;
  const phase2cScenario = Object.entries(SCENARIO_FILTERS).find(([, title]) => title === grep);
  if (phase2cScenario) return phase2cScenario[0];
  if (['PHASE2C-AC-11.3', 'PHASE2C-AC-14.2', 'PHASE2C-AC-14.3', 'PHASE2C-AC-14.4', 'PHASE2C-AC-09.1-09.2', 'PHASE2C-AC-13.2'].includes(grep)) return 'PHASE-2C';
  throw new Error('This isolated runner permits only one supported TEST-01 through TEST-16 scenario.');
}

function assertSafePlaywrightArgs(args, scenario) {
  let filter;
  if (args.length === 2 && (args[0] === '--grep' || args[0] === '-g')) filter = args[1];
  else if (args.length === 1 && args[0].startsWith('--grep=')) filter = args[0].slice('--grep='.length);
  else throw new Error('The isolated runner accepts only one --grep scenario selector.');
  const allowed = [scenario, SCENARIO_FILTERS[scenario]].filter(Boolean);
  if (scenario === 'PHASE-2C') allowed.push(...Object.values(SCENARIO_FILTERS));
  if (!allowed.includes(filter)) throw new Error('Playwright arguments do not match the selected isolated scenario.');
}

const SCENARIO_FILTERS = {
  'TEST-11': 'PHASE2C-AC-11.3',
  'TEST-12': 'PHASE2C-AC-14.2',
  'TEST-13': 'PHASE2C-AC-14.3',
  'TEST-14': 'PHASE2C-AC-14.4',
  'TEST-15': 'PHASE2C-AC-09.1-09.2',
  'TEST-16': 'PHASE2C-AC-13.2',
};

function playwrightArgs(args, scenario) {
  const mapped = args.slice();
  const titleFilter = SCENARIO_FILTERS[scenario]
    ? SCENARIO_FILTERS[scenario].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : null;
  for (let index = 0; index < mapped.length; index += 1) {
    if (mapped[index] === '--grep' || mapped[index] === '-g') mapped[index + 1] = titleFilter || mapped[index + 1];
    else if (mapped[index].startsWith('--grep=')) mapped[index] = `--grep=${titleFilter || mapped[index].slice('--grep='.length)}`;
  }
  return mapped;
}

function normalized(value) {
  const resolved = path.resolve(value);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function resolveThroughExistingParent(target) {
  let ancestor = path.dirname(target);
  const suffix = [path.basename(target)];
  while (!fs.existsSync(ancestor)) {
    const next = path.dirname(ancestor);
    if (next === ancestor) throw new Error('Could not resolve the main database parent path.');
    suffix.unshift(path.basename(ancestor));
    ancestor = next;
  }
  return path.resolve(fs.realpathSync(ancestor), ...suffix);
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative));
}

function assertNewTemporaryDb(dbFile, runDir) {
  if (!path.isAbsolute(dbFile) || normalized(dbFile) === normalized(mainDbPath)) {
    throw new Error('E2E safety guard rejected the database path.');
  }
  const realRunDir = fs.realpathSync(runDir);
  const realDb = path.join(fs.realpathSync(path.dirname(dbFile)), path.basename(dbFile));
  const realTempRoot = fs.realpathSync(os.tmpdir());
  const dataDirectory = path.dirname(resolveThroughExistingParent(path.join(root, 'data', 'placeholder')));
  const protectedFiles = [mainDbPath, testDbPath].map(resolveThroughExistingParent);
  if (!isInside(realTempRoot, realRunDir) || isInside(dataDirectory, realDb)
    || protectedFiles.some((file) => normalized(file) === normalized(realDb))) {
    throw new Error('E2E safety guard requires an OS temporary path outside the project data directory.');
  }
  if (!isInside(realRunDir, realDb) || fs.existsSync(dbFile)) {
    throw new Error('E2E database must be a new file inside its dedicated temporary directory.');
  }
  return resolveThroughExistingParent(mainDbPath);
}

function assertNewBootOnlyDb(dbFile, runDir, expectedCanonicalRunDir) {
  const canonicalTemp = fs.realpathSync(os.tmpdir());
  const canonicalRun = fs.realpathSync(runDir);
  const dataDirectory = path.dirname(resolveThroughExistingParent(path.join(root, 'data', 'placeholder')));
  const canonicalDb = path.join(fs.realpathSync(path.dirname(dbFile)), path.basename(dbFile));
  const protectedFiles = [mainDbPath, testDbPath].map(resolveThroughExistingParent);
  if (fs.lstatSync(runDir).isSymbolicLink()
      || normalized(canonicalRun) !== normalized(expectedCanonicalRunDir)
      || normalized(path.resolve(runDir)) !== normalized(canonicalRun)
      || normalized(path.dirname(canonicalRun)) !== normalized(canonicalTemp)
      || !path.basename(canonicalRun).startsWith('mon-resto-e2e-boot-')
      || normalized(path.resolve(dbFile)) !== normalized(path.join(canonicalRun, 'mon-resto-e2e.sqlite'))
      || normalized(canonicalDb) !== normalized(path.resolve(dbFile))
      || normalized(fs.realpathSync(path.dirname(dbFile))) !== normalized(canonicalRun)
      || isInside(dataDirectory, canonicalDb)
      || protectedFiles.some((file) => normalized(file) === normalized(canonicalDb))
      || fs.existsSync(dbFile)) {
    throw new Error('Boot-only safety guard requires a new canonical DB in its own temporary directory.');
  }
}

function removeOwnedRunDirectory(runDir, expectedCanonicalRunDir) {
  const canonicalTemp = fs.realpathSync(os.tmpdir());
  const canonicalRun = fs.realpathSync(runDir);
  if (!isInside(canonicalTemp, canonicalRun) || normalized(path.dirname(canonicalRun)) !== normalized(canonicalTemp)
    || !path.basename(canonicalRun).startsWith('mon-resto-e2e-')
    || normalized(canonicalRun) !== normalized(expectedCanonicalRunDir)
    || fs.lstatSync(runDir).isSymbolicLink()) {
    throw new Error('Refusing cleanup: temporary run directory failed canonical ownership checks.');
  }
  fs.rmSync(canonicalRun, { recursive: true, force: false });
  if (fs.existsSync(canonicalRun)) throw new Error('E2E temporary directory cleanup failed.');
}

function redact(text) {
  return String(text)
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

const ASSERTION_SUMMARIES = {
  'TEST-01': 'Catalogue, catégories, images/fallback, recherche, filtres et composition des menus.',
  'TEST-02': 'Produit épuisé visible, ajout désactivé, refus API et panier inchangé.',
  'TEST-03': 'Ajout, quantités, sous-total, frais, total et suppression du panier.',
  'TEST-04': 'Stock dépassé refusé, aucune commande/paiement, stock et panier cohérents.',
  'TEST-05': 'Paiement accepté, commande, paiement, réservation, consommation stock et rejeu idempotent.',
  'TEST-06': 'Carte refusée, message de reprise, panier conservé et absence de consommation.',
  'TEST-07': 'Historique client, statuts/acteurs/horodatages, état vide et isolation inter-clients.',
  'TEST-08': 'Formulaire de réclamation en UI, création confirmée et doublon refusé, avec vérification SQLite filtrée.',
  'TEST-09': 'Redirection d’un utilisateur anonyme et isolation visuelle des profils de deux clients synthétiques.',
  'TEST-10': 'Interface admin Text-to-SQL en mode Mock, contrainte de saisie, affichage de résultat/SQL et absence de modification SQLite.',
  'TEST-11': 'Refus atomique d’une commande multi-articles lorsque le stock d’un article est insuffisant.',
  'TEST-12': 'Paiement Cash choisi et persisté dans la commande.',
  'TEST-13': 'Livraison et adresse persistées, frais calculés et adresse obligatoire vérifiée.',
  'TEST-14': 'Pickup choisi, persisté et affiché au détail de la commande.',
  'TEST-15': 'Colonnes de stock administrateur et ajustement du stock vérifiés.',
  'TEST-16': 'Soumission checkout refusée lorsque le panier est devenu vide.',
};

function campaignDirectory(candidate) {
  if (!candidate) return null;
  const tempRoot = fs.realpathSync(os.tmpdir());
  const candidatePath = path.resolve(candidate);
  const relative = path.relative(tempRoot, candidatePath);
  const campaignRootName = relative.split(path.sep)[0];
  if (!isInside(tempRoot, candidatePath) || !campaignRootName.startsWith('mon-resto-e2e-campaign-')) {
    throw new Error('E2E campaign report path must be inside its unique temporary campaign directory.');
  }
  return assertNoSymlinkComponents(candidatePath, tempRoot);
}

function collectPlaywrightTests(report) {
  const found = [];
  function visit(suite) {
    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        const result = test.results?.at(-1) || {};
        found.push({
          name: spec.title || test.title || 'Unnamed Playwright test',
          status: result.status === 'passed' ? 'PASS' : 'FAIL',
          durationMs: Number(result.duration) || 0,
          errors: (result.errors || (result.error ? [result.error] : []))
            .map((error) => redact(error.message || error.value || 'Test failed')).filter(Boolean),
          attachments: result.attachments || [],
        });
      }
    }
    for (const child of suite.suites || []) visit(child);
  }
  for (const suite of report.suites || []) visit(suite);
  return found;
}

function readBrowserDiagnostics(tests, runDir) {
  const output = [];
  for (const test of tests) for (const attachment of test.attachments || []) {
    if (attachment.name !== 'e2e-browser-diagnostics.json') continue;
    try {
      if (attachment.path) {
        const file = path.resolve(attachment.path);
        if (isInside(runDir, file) && fs.existsSync(file)) output.push(JSON.parse(fs.readFileSync(file, 'utf8')));
      } else if (attachment.body) {
        output.push(JSON.parse(Buffer.from(attachment.body, 'base64').toString('utf8')));
      }
    } catch { /* malformed diagnostic attachment is omitted */ }
  }
  return output.map((entry) => JSON.parse(redact(JSON.stringify(entry))));
}

function relevantServerErrors(stderr) {
  return redact(stderr).split(/\r?\n/)
    .filter((line) => /\b(error|exception|failed|EADDR|SQLITE_CONSTRAINT|SQLITE_ERROR)\b/i.test(line)
      && !/ExperimentalWarning/i.test(line))
    .slice(0, 30);
}

function copyFailedArtifacts(runDir, scenario, targetDir) {
  if (!targetDir) return [];
  if (!EVIDENCE_SCENARIO_PATTERN.test(scenario || '')) throw new Error(`Campaign scenario is not authorized: ${scenario}`);
  const tempRoot = fs.realpathSync(os.tmpdir());
  assertNoSymlinkComponents(targetDir, tempRoot);
  const canonicalRunDir = fs.realpathSync(runDir);
  assertNoSymlinkComponents(canonicalRunDir, fs.realpathSync(os.tmpdir()));
  const outputDir = path.join(canonicalRunDir, 'playwright-results');
  if (!lstatIfPresent(outputDir)) return [];
  assertNoSymlinkComponents(outputDir, canonicalRunDir);
  const scenarioRoot = ensureDirectoryChain(targetDir, [scenario]);
  const artifactsRoot = ensureDirectoryChain(scenarioRoot, ['artifacts']);
  const runLabel = path.basename(canonicalRunDir);
  if (!/^mon-resto-e2e-[\w-]+$/i.test(runLabel)) throw new Error('Campaign copy rejected an unowned E2E run directory.');
  const destination = path.join(artifactsRoot, runLabel);
  mkdirExclusive(destination, artifactsRoot, `campaign artifact directory ${runLabel}`);
  const copied = [];
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const source = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        assertNoSymlinkComponents(source, outputDir);
        walk(source);
      }
      else if (/\.(?:zip|png)$/i.test(entry.name)) {
        assertNoSymlinkComponents(source, outputDir);
        if (!fs.lstatSync(source).isFile()) throw new Error(`Campaign artifact is not a regular file: ${source}`);
        const name = `${copied.length + 1}-${path.basename(entry.name)}`;
        const target = path.join(destination, name);
        writeExclusiveFile(target, fs.readFileSync(source), destination);
        copied.push(path.join(scenario, 'artifacts', runLabel, name).replace(/\\/g, '/'));
      }
    }
  };
  walk(outputDir);
  return copied;
}

function startServer(env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['-e', bootScript], { cwd: root, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let stdout = ''; let stderr = ''; let ready = false;
    const timer = setTimeout(() => {
      if (!ready) stopServer(child).then(() => reject(new Error('Timed out while starting the isolated E2E server.')));
    }, 20_000);
    child.stdout.on('data', (chunk) => {
      stdout = (stdout + chunk.toString()).slice(-8000);
      const match = stdout.match(/E2E_READY (\d+)/);
      if (match && !ready) {
        ready = true; clearTimeout(timer);
        resolve({ child, baseURL: `http://127.0.0.1:${match[1]}`, diagnostics: () => stderr, stoppedCleanly: () => stdout.includes('E2E_STOPPED') });
      }
    });
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-8000); });
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
    child.once('exit', (code) => {
      if (!ready) { clearTimeout(timer); reject(new Error(`Isolated E2E server exited before ready (code ${code}). ${redact(stderr)}`)); }
    });
  });
}

function stopServer(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => { child.kill(); }, 5000);
    child.once('exit', () => { clearTimeout(timer); resolve(); });
    if (child.stdin && !child.stdin.destroyed) child.stdin.write('E2E_STOP\n');
    else child.kill('SIGTERM');
  });
}

function launchBootOnlyServer(env) {
  const child = spawn(process.execPath, ['-e', bootScript], {
    cwd: root, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
  });
  let stdout = '';
  let stderr = '';
  let settled = false;
  let readyResolve;
  let readyReject;
  const ready = new Promise((resolve, reject) => {
    readyResolve = resolve;
    readyReject = reject;
  });
  const settle = (error, port) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    if (error) readyReject(error);
    else readyResolve(port);
  };
  const timer = setTimeout(() => settle(new Error('Timed out waiting for E2E_READY.')), 20_000);
  child.stdout.on('data', (chunk) => {
    stdout = (stdout + chunk.toString()).slice(-8000);
    const match = stdout.match(/E2E_READY (\d+)/);
    if (match) settle(null, Number(match[1]));
  });
  child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString()).slice(-8000); });
  child.once('error', (error) => settle(error));
  child.once('exit', (code, signal) => {
    if (!settled) settle(new Error(`Isolated boot-only server exited before READY (code ${code}, signal ${signal || 'none'}). ${redact(stderr)}`));
  });
  return {
    child,
    ready,
    diagnostics: () => redact(stderr),
    stoppedCleanly: () => /(?:^|\r?\n)E2E_STOPPED(?:\r?\n|$)/.test(stdout),
  };
}

function waitForChildExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    let finished = false;
    const finish = (exited) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      child.removeListener('exit', onExit);
      resolve(exited);
    };
    const onExit = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    child.once('exit', onExit);
  });
}

async function stopBootOnlyServer(serverProcess) {
  const child = serverProcess.child;
  if (child.exitCode === null && child.signalCode === null) {
    try {
      if (child.stdin && !child.stdin.destroyed) child.stdin.write('E2E_STOP\n');
      else child.kill();
    } catch { child.kill(); }
  }
  let exited = await waitForChildExit(child, 5_000);
  if (!exited) {
    child.kill();
    exited = await waitForChildExit(child, 5_000);
  }
  return {
    exited,
    stoppedMessage: serverProcess.stoppedCleanly(),
    exitCode: child.exitCode,
    signalCode: child.signalCode,
  };
}

async function runBootOnly(args) {
  const allowed = args.length === 2 && args.includes('--boot-only') && args.includes('--allow-temp-migrations');
  if (!allowed || new Set(args).size !== 2) {
    throw new Error('Boot-only requires exactly --boot-only and --allow-temp-migrations; no scenario arguments are accepted.');
  }

  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-e2e-boot-'));
  const canonicalRunDir = fs.realpathSync(runDir);
  const dbFile = path.join(runDir, 'mon-resto-e2e.sqlite');
  let childProcess = null;
  let ready = false;
  let readyPort = null;
  let stoppedMessage = false;
  let exitCode = null;
  let processExitConfirmed = false;
  let cleanupConfirmed = false;
  let error = null;
  let stopResult = null;

  try {
    assertNewBootOnlyDb(dbFile, runDir, canonicalRunDir);
    const env = safeEnvironment(dbFile, runDir, null);
    env.E2E_BOOT_ONLY = '1';
    env.E2E_ALLOW_TEMP_MIGRATIONS = '1';
    env.E2E_SEED_DISABLED = '1';
    childProcess = launchBootOnlyServer(env);
    readyPort = await childProcess.ready;
    if (!Number.isInteger(readyPort) || readyPort < 1 || readyPort > 65535 || readyPort === 3000) {
      throw new Error('Boot-only server reported an invalid or prohibited port.');
    }
    ready = true;
    process.stdout.write(`E2E_READY http://127.0.0.1:${readyPort}\n`);
  } catch (caught) {
    error = redact(caught.stack || caught.message || String(caught));
  } finally {
    if (childProcess) {
      stopResult = await stopBootOnlyServer(childProcess);
      stoppedMessage = stopResult.stoppedMessage;
      processExitConfirmed = stopResult.exited;
      exitCode = stopResult.exitCode;
      if (!processExitConfirmed) error = [error, 'Child process exit was not confirmed; temporary directory retained.'].filter(Boolean).join('\n');
      else if (!stoppedMessage || exitCode !== 0) error = [error, 'Graceful shutdown was not confirmed by E2E_STOPPED and exit code 0.'].filter(Boolean).join('\n');
    } else {
      processExitConfirmed = true;
    }

    if (processExitConfirmed) {
      try {
        removeOwnedRunDirectory(runDir, canonicalRunDir);
        cleanupConfirmed = true;
      } catch (cleanupError) {
        error = [error, redact(cleanupError.message)].filter(Boolean).join('\n');
      }
    }
  }

  const passed = ready && stoppedMessage && exitCode === 0 && processExitConfirmed && cleanupConfirmed && !error;
  const result = {
    status: passed ? 'BOOT_ONLY_READY_AND_STOPPED' : 'BOOT_ONLY_FAILED',
    ready, port: readyPort, stoppedMessage, exitCode, processExitConfirmed,
    cleanupConfirmed, temporaryDirectory: cleanupConfirmed ? 'removed' : runDir,
    error,
  };
  process.stdout.write(`E2E_BOOT_ONLY_RESULT ${JSON.stringify(result)}\n`);
  return passed ? 0 : 1;
}

function runPlaywright(env, args) {
  return new Promise((resolve, reject) => {
    const specByScenario = {
      'PHASE-2C': 'test/e2e/phase-2c.spec.js',
      'TEST-07': 'test/e2e/orders.spec.js',
      'TEST-08': 'test/e2e/complaints.spec.js',
      'TEST-09': 'test/e2e/profile-security.spec.js',
      'TEST-10': 'test/e2e/text-to-sql.spec.js',
      'TEST-11': 'test/e2e/phase-2c.spec.js',
      'TEST-12': 'test/e2e/phase-2c.spec.js',
      'TEST-13': 'test/e2e/phase-2c.spec.js',
      'TEST-14': 'test/e2e/phase-2c.spec.js',
      'TEST-15': 'test/e2e/phase-2c.spec.js',
      'TEST-16': 'test/e2e/phase-2c.spec.js',
    };
    const spec = specByScenario[env.E2E_SCENARIO] || 'test/e2e/catalog-cart.spec.js';
    const child = spawn(process.execPath, [cliPath, 'test', '--config=playwright.config.js', spec, ...playwrightArgs(args, env.E2E_SCENARIO), '--reporter=json'], {
      cwd: root, env, stdio: ['inherit', 'pipe', 'pipe'], windowsHide: true,
    });
    child.stdout.on('data', (chunk) => process.stdout.write(redact(chunk.toString())));
    child.stderr.on('data', (chunk) => process.stderr.write(redact(chunk.toString())));
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });
}

async function runFunctional(args) {
  const scenario = requestedScenario(args);
  assertSafePlaywrightArgs(args, scenario);
  if (args.some((arg) => arg === '--reporter' || arg.startsWith('--reporter='))) {
    throw new Error('The isolated runner controls Playwright reporting; do not override --reporter.');
  }
  const campaignDir = campaignDirectory(process.env.E2E_CAMPAIGN_DIR);
  const evidenceRoot = process.env.E2E_COLLECT_XRAY_EVIDENCE === '1'
    ? path.join(root, 'test-results', 'xray-evidence') : null;
  const evidenceDir = evidenceRoot ? evidenceDirectory(evidenceRoot, scenario) : null;
  const runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mon-resto-e2e-'));
  const canonicalRunDir = fs.realpathSync(runDir);
  const dbFile = path.join(runDir, 'mon-resto-e2e.sqlite');
  let server;
  let exitCode = 1;
  let setupError = null;
  let playwrightTests = [];
  let browserDiagnostics = [];
  let serverErrors = [];
  let retainedArtifacts = [];
  let evidenceArtifacts = [];
  let isolationVerified = false;
  let serverStopped = false;
  let temporaryDirectoryRemoved = false;
  const started = Date.now();
  try {
    if (!fs.existsSync(cliPath)) throw new Error('Playwright is not installed. Install dependencies with `npm install` before running E2E tests.');
    const canonicalMainDb = assertNewTemporaryDb(dbFile, runDir);
    isolationVerified = true;
    const env = safeEnvironment(dbFile, runDir, canonicalMainDb);
    env.E2E_SCENARIO = scenario;
    env.E2E_SEED_SCENARIO = SCENARIO_FILTERS[scenario] ? 'PHASE-2C' : scenario;
    if (scenario === 'TEST-10') env.TEXT_TO_SQL_PROVIDER = 'mock';
    if (campaignDir) env.E2E_CAMPAIGN_DIR = campaignDir;
    if (evidenceRoot) env.E2E_EVIDENCE_DIR = evidenceRoot;
    env.PLAYWRIGHT_JSON_OUTPUT_NAME = path.join(runDir, 'playwright-report.json');
    server = await startServer(env);
    env.E2E_BASE_URL = server.baseURL;
    env.E2E_EXPECTED_BASE_URL = server.baseURL;
    env.E2E_ARTIFACTS_DIR = path.join(runDir, 'playwright-results');
    process.stdout.write('E2E server ready on a free loopback port; database is a new temporary SQLite file.\n');
    exitCode = await runPlaywright(env, args);
    if (fs.existsSync(env.PLAYWRIGHT_JSON_OUTPUT_NAME)) {
      const report = JSON.parse(fs.readFileSync(env.PLAYWRIGHT_JSON_OUTPUT_NAME, 'utf8'));
      playwrightTests = collectPlaywrightTests(report);
      browserDiagnostics = readBrowserDiagnostics(playwrightTests, runDir);
    }
  } catch (error) {
    setupError = redact(error.stack || error.message || String(error));
  } finally {
    await stopServer(server?.child);
    serverStopped = !server || server.child.exitCode !== null || server.child.signalCode !== null;
    if (server?.diagnostics) serverErrors = relevantServerErrors(server.diagnostics());
    const passed = exitCode === 0 && !setupError && serverErrors.length === 0
      && playwrightTests.length > 0 && playwrightTests.every((test) => test.status === 'PASS');
    if (!passed) {
      try { retainedArtifacts = copyFailedArtifacts(runDir, scenario, campaignDir); }
      catch (artifactError) {
        setupError = [setupError, `Campaign artifact collection failed: ${redact(artifactError.message)}`].filter(Boolean).join('\n');
      }
    }
    try {
      if (evidenceDir) evidenceArtifacts = copyEvidenceAttachments(playwrightTests, runDir, evidenceDir, {
        scenario, status: passed ? 'PASS' : 'FAIL', durationMs: Date.now() - started,
        tests: playwrightTests.map(({ name, status, durationMs, errors }) => ({ name, status, durationMs, errors })),
        assertionsSummary: ASSERTION_SUMMARIES[scenario], isolationVerified, serverGracefullyStopped: !server || !!server.stoppedCleanly?.(),
        temporaryDirectoryRemoved: false, deferSummary: true,
      });
    } catch (evidenceError) {
      setupError = [setupError, `Evidence collection failed: ${redact(evidenceError.message)}`].filter(Boolean).join('\n');
    }
    try {
      removeOwnedRunDirectory(runDir, canonicalRunDir);
      temporaryDirectoryRemoved = true;
      process.stdout.write('E2E server stopped; owned temporary directory removal verified.\n');
    } catch (cleanupError) {
      setupError = [setupError, redact(cleanupError.message)].filter(Boolean).join('\n');
    }
  }
  let passed = exitCode === 0 && !setupError && serverErrors.length === 0
    && playwrightTests.length > 0 && playwrightTests.every((test) => test.status === 'PASS');
  if (evidenceDir) {
    try {
      const summaryArtifacts = copyEvidenceAttachments([], runDir, evidenceDir, {
        scenario, status: passed && temporaryDirectoryRemoved ? 'PASS' : 'FAIL', durationMs: Date.now() - started,
        tests: playwrightTests.map(({ name, status, durationMs, errors }) => ({ name, status, durationMs, errors })),
        assertionsSummary: ASSERTION_SUMMARIES[scenario], isolationVerified,
        serverGracefullyStopped: !server || !!server.stoppedCleanly?.(), temporaryDirectoryRemoved,
        artifacts: evidenceArtifacts,
      });
      evidenceArtifacts = summaryArtifacts;
    } catch (evidenceError) {
      setupError = [setupError, `Evidence summary creation failed: ${redact(evidenceError.message)}`].filter(Boolean).join('\n');
      passed = false;
    }
  }
  passed = passed && !setupError;
  const result = {
    scenario, status: passed ? 'PASS' : 'FAIL', durationMs: Date.now() - started,
    tests: playwrightTests.map(({ name, status, durationMs, errors }) => ({ name, status, durationMs, errors })),
    assertionsSummary: ASSERTION_SUMMARIES[scenario], browserDiagnostics, serverErrors,
    error: setupError, retainedArtifacts, isolationVerified, serverStopped,
    serverGracefullyStopped: !server || !!server.stoppedCleanly?.(), temporaryDirectoryRemoved,
    evidenceArtifacts,
  };
  process.stdout.write(`E2E_SCENARIO_RESULT ${JSON.stringify(result)}\n`);
  return passed ? 0 : (exitCode || 1);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--boot-only') || args.includes('--allow-temp-migrations')) return runBootOnly(args);
  return runFunctional(args);
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  process.stderr.write(`${redact(error.stack || error.message)}\n`);
  process.exitCode = 1;
});
