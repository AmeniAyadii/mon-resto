// Internal-only synthetic sales fixture. Never expose this through an HTTP route.
const { assertTestDatabase } = require('../server/lib/simulationGuard');

async function main() {
  const databasePath = assertTestDatabase(); // guard must run before loading db/services
  const execute = process.argv.includes('--execute');
  process.env.DB_FILE = databasePath; // normalize before SQLite opens anything, regardless of caller cwd
  const { db, tx, file } = require('../server/lib/db');
  if (require('node:path').resolve(file) !== databasePath) throw new Error('Simulation refusée : le chemin ouvert par SQLite ne correspond pas au chemin autorisé.');
  const { buildPlan, validatePlan, runPlan, createCoherentBackup } = require('../server/lib/simulationRunner');
  const plan = buildPlan();
  const checked = validatePlan(plan);
  if (!execute) {
    console.log(JSON.stringify({ mode: 'dry-run', orders: plan.length, totals: checked.totals, dates: plan.map((order) => order.at) }, null, 2));
    return;
  }
  const backup = createCoherentBackup(db, databasePath);
  const result = tx(() => runPlan(plan, validatePlan(plan)));
  console.log(JSON.stringify({ mode: 'executed', backup, ...result }, null, 2));
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
