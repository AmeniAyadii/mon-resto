const path = require('node:path');
const { Worker } = require('node:worker_threads');

const DEFAULT_DB = path.resolve(__dirname, '..', '..', '..', 'data', 'mon-resto.db');
const MAX_TIME_MS = 2000;

function queryReadOnly(candidate, { dbFile = process.env.DB_FILE || DEFAULT_DB, timeoutMs = MAX_TIME_MS } = {}) {
  if (!dbFile || dbFile === ':memory:') return Promise.reject(new Error('Text-to-SQL nécessite un fichier SQLite accessible en lecture seule.'));
  return new Promise((resolve, reject) => {
    let settled = false;
    const worker = new Worker(path.join(__dirname, 'worker.js'), {
      workerData: { dbFile: path.resolve(dbFile), sql: candidate.sql, parameters: candidate.parameters },
    });
    const finish = (fn, value) => { if (settled) return; settled = true; clearTimeout(timer); fn(value); };
    const timer = setTimeout(() => {
      worker.terminate();
      const error = new Error('Délai maximal d’exécution SQL dépassé.'); error.status = 504;
      finish(reject, error);
    }, timeoutMs);
    worker.once('message', (message) => {
      if (message.error) return finish(reject, new Error(message.error));
      finish(resolve, message.rows);
    });
    worker.once('error', () => finish(reject, new Error('Worker SQLite indisponible.')));
    worker.once('exit', (code) => { if (code && !settled) finish(reject, new Error('Worker SQLite interrompu.')); });
  });
}

module.exports = { queryReadOnly, MAX_TIME_MS };
