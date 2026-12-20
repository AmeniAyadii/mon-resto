const router = require('express').Router();
const { db } = require('../lib/db');
const cfg = require('../lib/config');
const { HttpError, bad, notFound, reqString } = require('../lib/util');
const stock = require('../lib/stock');
const {
  hashPassword, verifyPassword, sign, checkLoginRate, clearLoginRate, publicUser, requireAuth,
} = require('../lib/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

router.get('/config', (_req, res) => {
  res.json({
    currency: cfg.CURRENCY, tax_rate: cfg.TAX_RATE, delivery_fee: cfg.DELIVERY_FEE,
    free_delivery_from: cfg.FREE_DELIVERY_FROM,
  });
});

// ---------- Authentification ----------
router.post('/auth/register', (req, res) => {
  const name = reqString(req.body.name, 'Le nom', { min: 2, max: 80 });
  const email = reqString(req.body.email, 'L\'email', { max: 120 }).toLowerCase();
  const password = req.body.password;
  if (!EMAIL_RE.test(email)) throw bad('Adresse email invalide');
  if (typeof password !== 'string' || password.length < 8 || password.length > 100) {
    throw bad('Le mot de passe doit contenir au moins 8 caractères');
  }
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'Un compte existe déjà avec cet email');
  const id = Number(db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)')
    .run(name, email, hashPassword(password)).lastInsertRowid);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  res.status(201).json({ token: sign({ sub: id }), user: publicUser(user) });
});

router.post('/auth/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const key = `${req.ip}|${email}`;
  checkLoginRate(key);
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) throw new HttpError(401, 'Email ou mot de passe incorrect');
  clearLoginRate(key);
  res.json({ token: sign({ sub: user.id }), user: publicUser(user) });
});

// Session identity is shared by both spaces; customer data remains role-guarded.
router.get('/auth/session', requireAuth, (req, res) => res.json(publicUser(req.user)));

// ---------- Catalogue ----------
router.get('/categories', (_req, res) => {
  res.json(db.prepare(`
    SELECT c.*, (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id) AS item_count
    FROM categories c ORDER BY c.position, c.name`).all());
});

router.get('/items', (req, res) => {
  const where = [];
  const params = [];
  if (req.query.category) { where.push('i.category_id = ?'); params.push(Number(req.query.category)); }
  if (req.query.q) {
    where.push('(i.name LIKE ? OR i.description LIKE ?)');
    const like = `%${String(req.query.q).slice(0, 60)}%`;
    params.push(like, like);
  }
  if (req.query.vegetarian === '1') where.push('i.vegetarian = 1');
  const rows = db.prepare(`
    SELECT i.*, c.name AS category_name, s.quantity AS stock_quantity, s.reserved AS stock_reserved,
           s.quantity-s.reserved AS stock_available, s.low_stock_threshold
    FROM items i JOIN categories c ON c.id = i.category_id LEFT JOIN stock s ON s.item_id=i.id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY c.position, i.id`).all(...params);
  res.json(rows.map((r) => {
    const status = stock.itemStatus(r.id);
    return { ...r, manually_available: !!r.available, available: status?.available_for_sale || false,
      stock_status: status?.stock_status || 'out', vegetarian: !!r.vegetarian, spicy: !!r.spicy };
  }));
});

router.get('/items/:id', (req, res) => {
  const r = db.prepare('SELECT i.*, c.name AS category_name, s.quantity AS stock_quantity, s.reserved AS stock_reserved, s.quantity-s.reserved AS stock_available, s.low_stock_threshold FROM items i JOIN categories c ON c.id = i.category_id LEFT JOIN stock s ON s.item_id=i.id WHERE i.id = ?')
    .get(Number(req.params.id));
  if (!r) throw notFound('Article introuvable');
  const status = stock.itemStatus(r.id);
  res.json({ ...r, manually_available: !!r.available, available: status?.available_for_sale || false,
    stock_status: status?.stock_status || 'out', vegetarian: !!r.vegetarian, spicy: !!r.spicy });
});

function menusWithItems(onlyActive) {
  const menus = db.prepare(`SELECT * FROM menus ${onlyActive ? 'WHERE active = 1' : ''} ORDER BY id`).all();
  const rows = db.prepare(`
    SELECT mi.menu_id, mi.qty, i.id AS item_id, i.name, i.emoji
    FROM menu_items mi JOIN items i ON i.id = mi.item_id ORDER BY i.id`).all();
  return menus.map((m) => {
    const status = stock.menuStatus(m.id);
    return { ...m, active: !!m.active, available: status?.available_for_sale || false,
      stock_status: status?.stock_status || 'out', stock_shortages: status?.stock_shortages || [],
      items: rows.filter((r) => r.menu_id === m.id).map(({ item_id, name, emoji, qty }) => ({ item_id, name, emoji, qty })) };
  });
}
router.get('/menus', (_req, res) => res.json(menusWithItems(true)));

router.get('/reviews/summary', (_req, res) => {
  const s = db.prepare('SELECT COUNT(*) AS count, ROUND(AVG(rating), 1) AS average FROM reviews').get();
  const latest = db.prepare(`
    SELECT r.rating, r.comment, r.created_at, substr(u.name, 1, instr(u.name || ' ', ' ') - 1) AS name FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.comment IS NOT NULL ORDER BY r.created_at DESC LIMIT 3`).all();
  res.json({ count: s.count, average: s.average, latest });
});

module.exports = { router, menusWithItems };
