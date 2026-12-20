const { parentPort, workerData } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');

let db;
try {
  db = new DatabaseSync(workerData.dbFile, { readOnly: true });
  db.exec('PRAGMA query_only = ON');
  const statement = db.prepare(workerData.sql);
  const rows = statement.all(workerData.parameters);
  parentPort.postMessage({ rows: rows.map((row) => Object.fromEntries(Object.entries(row))) });
} catch (error) {
  parentPort.postMessage({ error: 'La requête SQLite a échoué.' });
} finally {
  try { db?.close(); } catch { /* fermeture au mieux */ }
}
