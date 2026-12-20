const path = require('path');
if (require.main === module && typeof process.loadEnvFile === 'function') {
  try { process.loadEnvFile(path.join(__dirname, '..', '.env')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
const express = require('express');
const { HttpError } = require('./lib/util');
const { seed } = require('./lib/seed');
const cfg = require('./lib/config');

function createApp({ seedDatabase = true } = {}) {
  if (seedDatabase === false) {
    if (process.env.E2E_BOOT_ONLY !== '1' || process.env.E2E_ALLOW_TEMP_MIGRATIONS !== '1'
        || process.env.E2E_SEED_DISABLED !== '1') {
      throw new Error('Skipping the application seed is only allowed in guarded E2E boot-only mode.');
    }
  } else {
    seed();
  }
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:",
    });
    next();
  });

  app.use('/api', require('./routes/public').router);
  app.use('/api', require('./routes/customer').router);
  app.use('/api/admin', require('./routes/admin').router);
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Route inconnue')));

  app.use(express.static(path.join(__dirname, '..', 'public')));
  // Application monopage : toute autre URL renvoie index.html
  app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

  // Gestion centralisée des erreurs
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Requête trop volumineuse' });
    console.error(err);
    res.status(500).json({ error: 'Erreur interne du serveur' });
  });
  return app;
}

if (require.main === module) {
  createApp().listen(cfg.PORT, () => console.log(`mon-resto prêt sur http://localhost:${cfg.PORT}`));
}
module.exports = { createApp };
