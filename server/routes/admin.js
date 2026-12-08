const router = require('express').Router();
const { db, tx } = require('../lib/db');
const { HttpError, bad, notFound, reqString, optString, reqInt, flag } = require('../lib/util');
const { requireAuth, requireAdmin, tierOf } = require('../lib/auth');
const cfg = require('../lib/config');
const { orderView } = require('./customer');
const { menusWithItems } = require('./public');

router.use(requireAuth, requireAdmin);

// ================= Catégories =================
function categoryBody(b) {
  return {
    name: reqString(b.name, 'Le nom', { max: 60 }),
    description: optString(b.description, 'La description', 200),
    emoji: optString(b.emoji, 'L\'emoji', 8),
    image: optString(b.image, 'L\'image', 500),
    position: b.position == null ? 0 : reqInt(b.position, 'La position', { max: 1000 }),
  };
}
const uniqueName = (e) => (/UNIQUE/.test(e.message) ? new HttpError(409, 'Ce nom existe déjà') : e);

router.post('/categories', (req, res) => {
  const c = categoryBody(req.body);
  try {
    const id = Number(db.prepare('INSERT INTO categories (name,description,emoji,image,position) VALUES (?,?,?,?,?)')
      .run(c.name, c.description, c.emoji, c.image, c.position).lastInsertRowid);
    res.status(201).json({ id, ...c });
  } catch (e) { throw uniqueName(e); }
});
router.put('/categories/:id', (req, res) => {
  const c = categoryBody(req.body);
  try {
    const r = db.prepare('UPDATE categories SET name=?, description=?, emoji=?, image=?, position=? WHERE id=?')
      .run(c.name, c.description, c.emoji, c.image, c.position, Number(req.params.id));
    if (!r.changes) throw notFound('Catégorie introuvable');
    res.json({ id: Number(req.params.id), ...c });
  } catch (e) { throw uniqueName(e); }
});
router.delete('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  if (db.prepare('SELECT 1 FROM items WHERE category_id = ?').get(id)) {
    throw new HttpError(409, 'Cette catégorie contient encore des articles. Déplacez-les ou supprimez-les d\'abord.');
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.status(204).end();
});

// ================= Articles =================
function itemBody(b) {
  const category_id = reqInt(b.category_id, 'La catégorie', { min: 1 });
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(category_id)) throw bad('Catégorie inconnue');
  return {
    category_id,
    name: reqString(b.name, 'Le nom', { max: 80 }),
    description: optString(b.description, 'La description', 300),
    price: reqInt(b.price, 'Le prix', { max: 10_000_000 }),
    emoji: optString(b.emoji, 'L\'emoji', 8),
    image: optString(b.image, 'L\'image', 500),
    available: flag(b.available ?? true),
    vegetarian: flag(b.vegetarian),
    spicy: flag(b.spicy),
  };
}
router.post('/items', (req, res) => {
  const i = itemBody(req.body);
  const id = Number(db.prepare('INSERT INTO items (category_id,name,description,price,emoji,image,available,vegetarian,spicy) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(i.category_id, i.name, i.description, i.price, i.emoji, i.image, i.available, i.vegetarian, i.spicy).lastInsertRowid);
  res.status(201).json({ id, ...i });
});
router.put('/items/:id', (req, res) => {
  const i = itemBody(req.body);
  const r = db.prepare('UPDATE items SET category_id=?, name=?, description=?, price=?, emoji=?, image=?, available=?, vegetarian=?, spicy=? WHERE id=?')
    .run(i.category_id, i.name, i.description, i.price, i.emoji, i.image, i.available, i.vegetarian, i.spicy, Number(req.params.id));
  if (!r.changes) throw notFound('Article introuvable');
  res.json({ id: Number(req.params.id), ...i });
});
router.patch('/items/:id/availability', (req, res) => {
  const r = db.prepare('UPDATE items SET available = ? WHERE id = ?').run(flag(req.body.available), Number(req.params.id));
  if (!r.changes) throw notFound('Article introuvable');
  res.status(204).end();
});
router.delete('/items/:id', (req, res) => {
  db.prepare('DELETE FROM items WHERE id = ?').run(Number(req.params.id));
  res.status(204).end();
});

// ================= Menus =================
function menuBody(b) {
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length) throw bad('Un menu doit contenir au moins un article');
  const list = items.map((x) => ({ item_id: reqInt(x.item_id, 'Article', { min: 1 }), qty: reqInt(x.qty ?? 1, 'Quantité', { min: 1, max: 10 }) }));
  for (const x of list) if (!db.prepare('SELECT 1 FROM items WHERE id = ?').get(x.item_id)) throw bad('Article inconnu dans le menu');
  return {
    name: reqString(b.name, 'Le nom', { max: 80 }),
    description: optString(b.description, 'La description', 300),
    price: reqInt(b.price, 'Le prix', { max: 10_000_000 }),
    emoji: optString(b.emoji, 'L\'emoji', 8),
    image: optString(b.image, 'L\'image', 500),
    active: flag(b.active ?? true),
    list,
  };
}
function saveMenuItems(id, list) {
  db.prepare('DELETE FROM menu_items WHERE menu_id = ?').run(id);
  const ins = db.prepare('INSERT OR REPLACE INTO menu_items (menu_id,item_id,qty) VALUES (?,?,?)');
  list.forEach((x) => ins.run(id, x.item_id, x.qty));
}
router.get('/menus', (_req, res) => res.json(menusWithItems(false)));
router.post('/menus', (req, res) => {
  const m = menuBody(req.body);
  const id = tx(() => {
    const newId = Number(db.prepare('INSERT INTO menus (name,description,price,emoji,image,active) VALUES (?,?,?,?,?,?)')
      .run(m.name, m.description, m.price, m.emoji, m.image, m.active).lastInsertRowid);
    saveMenuItems(newId, m.list);
    return newId;
  });
  res.status(201).json(menusWithItems(false).find((x) => x.id === id));
});
router.put('/menus/:id', (req, res) => {
  const id = Number(req.params.id);
  const m = menuBody(req.body);
  tx(() => {
    const r = db.prepare('UPDATE menus SET name=?, description=?, price=?, emoji=?, image=?, active=? WHERE id=?')
      .run(m.name, m.description, m.price, m.emoji, m.image, m.active, id);
    if (!r.changes) throw notFound('Menu introuvable');
    saveMenuItems(id, m.list);
  });
  res.json(menusWithItems(false).find((x) => x.id === id));
});
router.delete('/menus/:id', (req, res) => {
  db.prepare('DELETE FROM menus WHERE id = ?').run(Number(req.params.id));
  res.status(204).end();
});

// ================= Codes promo =================
function promoBody(b) {
  const type = b.type === 'fixed' ? 'fixed' : b.type === 'percent' ? 'percent' : null;
  if (!type) throw bad('Type de remise invalide');
  const value = reqInt(b.value, 'La valeur', { min: 1, max: type === 'percent' ? 100 : 10_000_000 });
  return {
    type, value,
    min_order: b.min_order == null ? 0 : reqInt(b.min_order, 'Le minimum de commande'),
    active: flag(b.active ?? true),
    expires_at: optString(b.expires_at, 'La date d\'expiration', 30),
  };
}
router.get('/promos', (_req, res) => res.json(db.prepare('SELECT * FROM promo_codes ORDER BY code').all().map((p) => ({ ...p, active: !!p.active }))));
router.post('/promos', (req, res) => {
  const code = reqString(req.body.code, 'Le code', { min: 3, max: 30 }).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(code)) throw bad('Le code ne peut contenir que des lettres, chiffres, - et _');
  const p = promoBody(req.body);
  if (db.prepare('SELECT 1 FROM promo_codes WHERE code = ?').get(code)) throw new HttpError(409, 'Ce code existe déjà');
  db.prepare('INSERT INTO promo_codes (code,type,value,min_order,active,expires_at) VALUES (?,?,?,?,?,?)')
    .run(code, p.type, p.value, p.min_order, p.active, p.expires_at);
  res.status(201).json({ code, ...p });
});
router.put('/promos/:code', (req, res) => {
  const p = promoBody(req.body);
  const r = db.prepare('UPDATE promo_codes SET type=?, value=?, min_order=?, active=?, expires_at=? WHERE code=?')
    .run(p.type, p.value, p.min_order, p.active, p.expires_at, req.params.code.toUpperCase());
  if (!r.changes) throw notFound('Code introuvable');
  res.json({ code: req.params.code.toUpperCase(), ...p });
});
router.delete('/promos/:code', (req, res) => {
  db.prepare('DELETE FROM promo_codes WHERE code = ?').run(req.params.code.toUpperCase());
  res.status(204).end();
});

// ================= Commandes =================
const NEXT = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready'],
  ready: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
};

router.get('/orders', (req, res) => {
  const status = req.query.status;
  const rows = status
    ? db.prepare('SELECT id FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC LIMIT 200').all(String(status))
    : db.prepare('SELECT id FROM orders ORDER BY created_at DESC, id DESC LIMIT 200').all();
  res.json(rows.map((r) => orderView(r.id)));
});

router.patch('/orders/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const o = orderView(id);
  if (!o) throw notFound('Commande introuvable');
  const to = String(req.body.status || '');
  if (!(NEXT[o.status] || []).includes(to)) throw new HttpError(409, `Transition impossible : ${o.status} → ${to}`);
  if (to === 'out_for_delivery' && o.order_type !== 'delivery') throw new HttpError(409, 'Cette commande est à emporter');

  tx(() => {
    let payment_status = o.payment_status;
    let points = 0;
    if (to === 'delivered') {
      payment_status = 'paid'; // espèces encaissées à la remise
      points = Math.floor(o.total / 100) * cfg.POINTS_PER_UNIT;
      db.prepare('UPDATE users SET points = points + ? WHERE id = ?').run(points, o.user_id);
    }
    if (to === 'cancelled') payment_status = o.payment_status === 'paid' ? 'refunded' : 'cancelled';
    db.prepare("UPDATE orders SET status=?, payment_status=?, points_earned=?, updated_at=datetime('now') WHERE id=?")
      .run(to, payment_status, points, id);
    db.prepare('UPDATE payments SET status = ? WHERE order_id = ?').run(payment_status, id);
  });
  res.json(orderView(id));
});

// ================= Statistiques =================
router.get('/stats', (_req, res) => {
  const valid = "status != 'cancelled'";
  const totals = db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue FROM orders WHERE ${valid}`).get();
  const today = db.prepare(`SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue FROM orders WHERE ${valid} AND date(created_at) = date('now')`).get();
  const byStatus = db.prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').all();
  const topItems = db.prepare(`
    SELECT ol.label, ol.emoji, SUM(ol.qty) AS qty, SUM(ol.line_total) AS revenue
    FROM order_lines ol JOIN orders o ON o.id = ol.order_id WHERE o.${valid}
    GROUP BY ol.label, ol.emoji ORDER BY qty DESC LIMIT 5`).all();
  const last7 = db.prepare(`
    SELECT date(created_at) AS day, COUNT(*) AS orders, SUM(total) AS revenue FROM orders
    WHERE ${valid} AND date(created_at) >= date('now','-6 days') GROUP BY day ORDER BY day`).all();
  const customers = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'").get().n;
  const rating = db.prepare('SELECT COUNT(*) AS count, ROUND(AVG(rating),1) AS average FROM reviews').get();
  res.json({
    orders: totals.orders, revenue: totals.revenue,
    average_basket: totals.orders ? Math.round(totals.revenue / totals.orders) : 0,
    today, by_status: byStatus, top_items: topItems, last7, customers, rating,
  });
});

router.get('/users', (_req, res) => {
  const rows = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.points, u.created_at,
           (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS orders
    FROM users u WHERE u.role = 'customer' ORDER BY u.created_at DESC LIMIT 200`).all();
  res.json(rows.map((u) => ({ ...u, tier: tierOf(u.points) })));
});

module.exports = { router };
