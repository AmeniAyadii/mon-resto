const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { db, file } = require('./db');
const { HttpError } = require('./util');

// --- Secret de signature : variable d'env, sinon fichier persistant dans data/ ---
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (file === ':memory:') return crypto.randomBytes(32).toString('hex');
  const p = path.join(path.dirname(file), '.secret');
  if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8').trim();
  const s = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(p, s, { mode: 0o600 });
  return s;
}
const SECRET = loadSecret();
const TOKEN_TTL_S = 7 * 24 * 3600;

// --- Mots de passe (scrypt + sel) ---
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, 'hex');
  const b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// --- Jeton signé HMAC-SHA256 (format compact type JWT) ---
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function sign(payload) {
  const body = b64({ ...payload, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_S });
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verify(token) {
  const [body, sig] = String(token).split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const ok = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() / 1000 ? p : null;
  } catch { return null; }
}

// --- Middlewares ---
function requireAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  const payload = h.startsWith('Bearer ') ? verify(h.slice(7)) : null;
  if (!payload) return next(new HttpError(401, 'Connexion requise'));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!user) return next(new HttpError(401, 'Session invalide'));
  req.user = user;
  next();
}
function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') return next(new HttpError(403, 'Accès réservé à l\'administration'));
  next();
}
function requireCustomer(req, _res, next) {
  if (req.user?.role !== 'customer') return next(new HttpError(403, 'Accès réservé à l\'espace client'));
  next();
}

// --- Limitation simple des tentatives de connexion (en mémoire) ---
const attempts = new Map();
function checkLoginRate(key) {
  const now = Date.now();
  const list = (attempts.get(key) || []).filter((t) => now - t < 15 * 60_000);
  if (list.length >= 10) throw new HttpError(429, 'Trop de tentatives, réessayez dans quelques minutes');
  list.push(now);
  attempts.set(key, list);
}
function clearLoginRate(key) { attempts.delete(key); }

const tierOf = (pts) => (pts >= 500 ? 'Or' : pts >= 200 ? 'Argent' : 'Bronze');
function publicUser(u) {
  return {
    id: u.id, name: u.name, email: u.email, phone: u.phone, address: u.address,
    role: u.role, points: u.points, tier: tierOf(u.points), created_at: u.created_at,
  };
}

module.exports = {
  hashPassword, verifyPassword, sign, requireAuth, requireAdmin, requireCustomer,
  checkLoginRate, clearLoginRate, publicUser, tierOf,
};
