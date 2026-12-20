const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const TEST_DB = path.resolve(ROOT, 'data', 'mon-resto-test.db');

function assertTestDatabase(env = process.env, root = ROOT) {
  if (typeof env.DB_FILE !== 'string' || !env.DB_FILE.trim()) {
    throw new Error('Simulation refusée : DB_FILE doit désigner explicitement data/mon-resto-test.db.');
  }
  const expected = path.resolve(root, 'data', 'mon-resto-test.db');
  const requested = path.resolve(root, env.DB_FILE);
  if (requested.toLowerCase() !== expected.toLowerCase()) {
    throw new Error(`Simulation refusée : DB_FILE doit être exactement ${expected}.`);
  }
  if (!fs.existsSync(requested) || !fs.statSync(requested).isFile()) {
    throw new Error(`Simulation refusée : la base de test n'existe pas : ${requested}.`);
  }
  if (fs.lstatSync(requested).isSymbolicLink() || fs.lstatSync(path.dirname(requested)).isSymbolicLink()) {
    throw new Error('Simulation refusée : le fichier ou le dossier de base ne peut pas être un lien symbolique.');
  }
  if (fs.realpathSync(requested).toLowerCase() !== fs.realpathSync(expected).toLowerCase()) {
    throw new Error('Simulation refusée : le fichier cible est un lien ou une cible différente de la base de test.');
  }
  const primary = path.resolve(root, 'data', 'mon-resto.db');
  if (fs.existsSync(primary) && fs.realpathSync(requested).toLowerCase() === fs.realpathSync(primary).toLowerCase()) {
    throw new Error('Simulation refusée : la cible correspond à la base principale.');
  }
  return requested;
}

module.exports = { ROOT, TEST_DB, assertTestDatabase };
