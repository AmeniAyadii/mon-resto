const router = require('express').Router();
const { db, tx } = require('../lib/db');
const cfg = require('../lib/config');
const { HttpError, bad, notFound, reqString, optString, reqInt } = require('../lib/util');
const { requireAuth, requireCustomer, hashPassword, verifyPassword, publicUser } = require('../lib/auth');
const { checkPromo, cartView, cartLines, computeTotals } = require('../lib/cart');
const stock = require('../lib/stock');
const orderHistory = require('../lib/orderHistory');
const orderService = require('../lib/orderService');

router.use(['/me', '/favorites', '/cart', '/orders'], requireAuth, requireCustomer);

// ================= Profil =================
router.get('/me', (req, res) => res.json(publicUser(req.user)));

router.put('/me', (req, res) => {
  const name = reqString(req.body.name, 'Le nom', { min: 2, max: 80 });
  const phone = optString(req.body.phone, 'Le téléphone', 30);
  const address = optString(req.body.address, 'L\'adresse', 200);
  db.prepare('UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?').run(name, phone, address, req.user.id);
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
});

router.put('/me/password', (req, res) => {
  const { current, next } = req.body;
  if (!verifyPassword(String(current || ''), req.user.password_hash)) throw new HttpError(400, 'Mot de passe actuel incorrect');
  if (typeof next !== 'string' || next.length < 8 || next.length > 100) throw bad('Le nouveau mot de passe doit contenir au moins 8 caractères');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), req.user.id);
  res.status(204).end();
});

// ================= Favoris =================
router.get('/favorites', (req, res) => {
  res.json(db.prepare(`
    SELECT i.*, c.name AS category_name FROM favorites f
    JOIN items i ON i.id = f.item_id JOIN categories c ON c.id = i.category_id
    WHERE f.user_id = ? ORDER BY i.name`).all(req.user.id)
    .map((r) => ({ ...r, available: !!r.available, vegetarian: !!r.vegetarian, spicy: !!r.spicy })));
});
router.put('/favorites/:itemId', (req, res) => {
  const id = Number(req.params.itemId);
  if (!db.prepare('SELECT 1 FROM items WHERE id = ?').get(id)) throw notFound('Article introuvable');
  db.prepare('INSERT OR IGNORE INTO favorites (user_id,item_id) VALUES (?,?)').run(req.user.id, id);
  res.status(204).end();
});
router.delete('/favorites/:itemId', (req, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND item_id = ?').run(req.user.id, Number(req.params.itemId));
  res.status(204).end();
});

// ================= Panier =================
const orderTypeOf = (v) => (v === 'delivery' ? 'delivery' : 'pickup');

router.get('/cart', (req, res) => res.json(cartView(req.user.id, orderTypeOf(req.query.type))));

router.post('/cart/lines', (req, res) => {
  const body = req.body || {};
  const qty = body.qty == null ? 1 : reqInt(body.qty, 'Quantité', { min: 1, max: 50 });
  const { item_id, menu_id } = body;
  if ((item_id == null) === (menu_id == null)) throw bad('Indiquez un article ou un menu');
  const isItem = item_id != null;
  const targetId = reqInt(isItem ? item_id : menu_id, isItem ? 'Article' : 'Menu', { min: 1 });
  const target = isItem
    ? db.prepare('SELECT id, available AS ok FROM items WHERE id = ?').get(targetId)
    : db.prepare('SELECT id, active AS ok FROM menus WHERE id = ?').get(targetId);
  if (!target) throw notFound(isItem ? 'Article introuvable' : 'Menu introuvable');
  if (!target.ok) throw new HttpError(409, 'Cet élément n\'est plus disponible');

  tx(() => {
    const existing = isItem
      ? db.prepare('SELECT id, qty FROM cart_lines WHERE user_id = ? AND item_id = ?').get(req.user.id, target.id)
      : db.prepare('SELECT id, qty FROM cart_lines WHERE user_id = ? AND menu_id = ?').get(req.user.id, target.id);
    if (existing) db.prepare('UPDATE cart_lines SET qty = ? WHERE id = ?').run(Math.min(existing.qty + qty, 50), existing.id);
    else db.prepare('INSERT INTO cart_lines (user_id,item_id,menu_id,qty) VALUES (?,?,?,?)')
      .run(req.user.id, isItem ? target.id : null, isItem ? null : target.id, qty);
    const currentLines = cartLines(req.user.id);
    const missing = stock.missingMenus(currentLines);
    if (missing.length) throw new HttpError(409, `${missing[0].name} est indisponible : sa composition est incomplète`);
    const needs = stock.requirements(currentLines);
    const shortages = stock.checkAvailability(needs);
    if (shortages.length) throw new HttpError(409, `Stock indisponible : ${shortages.map((x) => x.name).join(', ')}`);
  });
  res.status(201).json(cartView(req.user.id, orderTypeOf(req.query.type)));
});

router.patch('/cart/lines/:id', (req, res) => {
  const qty = reqInt(req.body.qty, 'La quantité', { min: 0, max: 50 });
  const line = db.prepare('SELECT id FROM cart_lines WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id);
  if (!line) throw notFound('Ligne introuvable');
  if (qty === 0) db.prepare('DELETE FROM cart_lines WHERE id = ?').run(line.id);
  else db.prepare('UPDATE cart_lines SET qty = ? WHERE id = ?').run(qty, line.id);
  res.json(cartView(req.user.id, orderTypeOf(req.query.type)));
});

router.delete('/cart/lines/:id', (req, res) => {
  db.prepare('DELETE FROM cart_lines WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  res.json(cartView(req.user.id, orderTypeOf(req.query.type)));
});

router.delete('/cart', (req, res) => {
  tx(() => {
    db.prepare('DELETE FROM cart_lines WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM carts WHERE user_id = ?').run(req.user.id);
  });
  res.json(cartView(req.user.id));
});

router.put('/cart/promo', (req, res) => {
  const code = reqString(req.body.code, 'Le code', { max: 30 }).toUpperCase();
  const subtotal = cartLines(req.user.id).reduce((s, l) => s + l.line_total, 0);
  checkPromo(code, subtotal); // lève une erreur 400 si inutilisable
  db.prepare('INSERT INTO carts (user_id, promo_code) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET promo_code = excluded.promo_code')
    .run(req.user.id, code);
  res.json(cartView(req.user.id, orderTypeOf(req.query.type)));
});

router.delete('/cart/promo', (req, res) => {
  db.prepare('UPDATE carts SET promo_code = NULL WHERE user_id = ?').run(req.user.id);
  res.json(cartView(req.user.id, orderTypeOf(req.query.type)));
});

// ================= Commandes =================
function orderView(id) {
  const order = db.prepare(`
    SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?`).get(id);
  if (!order) return null;
  order.lines = db.prepare('SELECT * FROM order_lines WHERE order_id = ? ORDER BY id').all(id);
  order.payment = db.prepare('SELECT id,method,status,amount,reference,card_last4,created_at FROM payments WHERE order_id = ?').get(id) || null;
  order.review = db.prepare('SELECT rating,comment,created_at FROM reviews WHERE order_id = ?').get(id) || null;
  return order;
}

router.post('/orders', (req, res) => {
  const result = tx(() => orderService.createOrder({ userId: req.user.id, body: req.body || {} }));
  res.status(201).json(orderView(result.id));
});

router.get('/orders', (req, res) => {
  const rows = db.prepare('SELECT id FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id);
  res.json(rows.map((r) => orderView(r.id)));
});

router.get('/orders/:id/history', (req, res) => {
  const id = reqInt(req.params.id, 'Commande', { min: 1 });
  const order = db.prepare('SELECT user_id FROM orders WHERE id=?').get(id);
  if (!order || order.user_id !== req.user.id) throw notFound('Commande introuvable');
  res.json(orderHistory.getForOrder(id));
});

function ownOrder(req) {
  const o = orderView(Number(req.params.id));
  if (!o || (o.user_id !== req.user.id && req.user.role !== 'admin')) throw notFound('Commande introuvable');
  return o;
}

router.get('/orders/:id', (req, res) => res.json(ownOrder(req)));

router.post('/orders/:id/cancel', (req, res) => {
  const id = reqInt(req.params.id, 'Commande', { min: 1 });
  const order = ownOrder({ ...req, params: { ...req.params, id: String(id) } });
  if (order.user_id !== req.user.id) throw notFound('Commande introuvable');
  tx(() => orderService.transitionOrder({ orderId: id, to: 'cancelled', actor: { userId: req.user.id, role: 'customer' } }));
  res.json(orderView(id));
});

router.post('/orders/:id/review', (req, res) => {
  const o = ownOrder(req);
  if (o.user_id !== req.user.id) throw notFound('Commande introuvable');
  if (o.status !== 'delivered') throw new HttpError(409, 'Vous pourrez noter cette commande une fois reçue');
  if (o.review) throw new HttpError(409, 'Vous avez déjà noté cette commande');
  const rating = reqInt(req.body.rating, 'La note', { min: 1, max: 5 });
  const comment = optString(req.body.comment, 'Le commentaire', 500);
  db.prepare('INSERT INTO reviews (order_id,user_id,rating,comment) VALUES (?,?,?,?)').run(o.id, req.user.id, rating, comment);
  res.status(201).json(orderView(o.id));
});

router.post('/orders/:id/complaints', (req, res) => {
  const id = reqInt(req.params.id, 'Commande', { min: 1 });
  const complaint = tx(() => {
    const order = db.prepare('SELECT id,user_id,status FROM orders WHERE id=?').get(id);
    if (!order || order.user_id !== req.user.id) throw notFound('Commande introuvable');
    if (order.status !== 'delivered') throw new HttpError(409, 'Une réclamation est possible uniquement pour une commande livrée');

    const category = reqString(req.body?.category, 'La catégorie', { min: 2, max: 80 });
    const description = reqString(req.body?.description, 'La description', { min: 10, max: 2000 });
    const duplicate = db.prepare(`
      SELECT id FROM complaints WHERE order_id=? AND category=? AND description=?
    `).get(id, category, description);
    if (duplicate) throw new HttpError(409, 'Cette réclamation existe déjà pour cette commande');

    const result = db.prepare(`
      INSERT INTO complaints (order_id,user_id,category,description)
      VALUES (?,?,?,?)
    `).run(id, req.user.id, category, description);
    return db.prepare(`
      SELECT id,order_id,user_id,category,description,status,created_at
      FROM complaints WHERE id=?
    `).get(Number(result.lastInsertRowid));
  });
  res.status(201).json(complaint);
});

/** « Commander à nouveau » : remet dans le panier les lignes encore disponibles. */
router.post('/orders/:id/reorder', (req, res) => {
  const o = ownOrder(req);
  if (o.user_id !== req.user.id) throw notFound('Commande introuvable');
  let skipped = 0;
  tx(() => {
    for (const l of o.lines) {
      const ref = l.item_id
        ? db.prepare('SELECT id, available AS ok FROM items WHERE id = ?').get(l.item_id)
        : db.prepare('SELECT id, active AS ok FROM menus WHERE id = ?').get(l.menu_id);
      if (!ref || !ref.ok) { skipped++; continue; }
      const col = l.item_id ? 'item_id' : 'menu_id';
      const ex = db.prepare(`SELECT id, qty FROM cart_lines WHERE user_id = ? AND ${col} = ?`).get(req.user.id, ref.id);
      if (ex) db.prepare('UPDATE cart_lines SET qty = ? WHERE id = ?').run(Math.min(ex.qty + l.qty, 50), ex.id);
      else db.prepare(`INSERT INTO cart_lines (user_id, ${col}, qty) VALUES (?,?,?)`).run(req.user.id, ref.id, l.qty);
    }
  });
  res.json({ cart: cartView(req.user.id), skipped });
});

module.exports = { router, orderView };
