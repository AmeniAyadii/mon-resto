const router = require('express').Router();
const { db, tx } = require('../lib/db');
const cfg = require('../lib/config');
const { HttpError, bad, notFound, reqString, optString, reqInt } = require('../lib/util');
const { requireAuth, hashPassword, verifyPassword, publicUser } = require('../lib/auth');
const { checkPromo, cartView, cartLines, computeTotals } = require('../lib/cart');

router.use(requireAuth);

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
  const qty = req.body.qty == null ? 1 : reqInt(req.body.qty, 'La quantité', { min: 1, max: 50 });
  const { item_id, menu_id } = req.body;
  if ((item_id == null) === (menu_id == null)) throw bad('Indiquez un article ou un menu');
  const isItem = item_id != null;
  const target = isItem
    ? db.prepare('SELECT id, available AS ok FROM items WHERE id = ?').get(Number(item_id))
    : db.prepare('SELECT id, active AS ok FROM menus WHERE id = ?').get(Number(menu_id));
  if (!target) throw notFound(isItem ? 'Article introuvable' : 'Menu introuvable');
  if (!target.ok) throw new HttpError(409, 'Cet élément n\'est plus disponible');

  const existing = isItem
    ? db.prepare('SELECT id, qty FROM cart_lines WHERE user_id = ? AND item_id = ?').get(req.user.id, target.id)
    : db.prepare('SELECT id, qty FROM cart_lines WHERE user_id = ? AND menu_id = ?').get(req.user.id, target.id);
  if (existing) {
    db.prepare('UPDATE cart_lines SET qty = ? WHERE id = ?').run(Math.min(existing.qty + qty, 50), existing.id);
  } else {
    db.prepare('INSERT INTO cart_lines (user_id,item_id,menu_id,qty) VALUES (?,?,?,?)')
      .run(req.user.id, isItem ? target.id : null, isItem ? null : target.id, qty);
  }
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

// ================= Paiement (simulé) =================
function luhn(num) {
  let sum = 0;
  [...num].reverse().forEach((ch, i) => {
    let d = Number(ch);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  });
  return sum % 10 === 0;
}

/** Valide la carte et simule l'autorisation. Aucune donnée de carte n'est conservée sauf les 4 derniers chiffres. */
function chargeCard(card) {
  if (!card || typeof card !== 'object') throw bad('Les informations de carte sont requises');
  const number = String(card.number || '').replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(number) || !luhn(number)) throw bad('Numéro de carte invalide');
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(card.expiry || ''));
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) throw bad('Date d\'expiration invalide (MM/AA)');
  const now = new Date();
  const expYear = 2000 + Number(m[2]);
  if (expYear < now.getFullYear() || (expYear === now.getFullYear() && Number(m[1]) < now.getMonth() + 1)) throw bad('Carte expirée');
  if (!/^\d{3,4}$/.test(String(card.cvv || ''))) throw bad('Cryptogramme invalide');
  if (number.endsWith('0002')) throw new HttpError(402, 'Paiement refusé par la banque. Essayez une autre carte.');
  return { last4: number.slice(-4), reference: 'PAY-' + require('crypto').randomBytes(5).toString('hex').toUpperCase() };
}

// ================= Commandes =================
function orderView(id) {
  const order = db.prepare(`
    SELECT o.*, u.name AS customer_name FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?`).get(id);
  if (!order) return null;
  order.lines = db.prepare('SELECT * FROM order_lines WHERE order_id = ? ORDER BY id').all(id);
  order.payment = db.prepare('SELECT method,status,amount,reference,card_last4,created_at FROM payments WHERE order_id = ?').get(id) || null;
  order.review = db.prepare('SELECT rating,comment,created_at FROM reviews WHERE order_id = ?').get(id) || null;
  return order;
}

router.post('/orders', (req, res) => {
  const body = req.body || {};
  const order_type = body.order_type === 'delivery' ? 'delivery' : body.order_type === 'pickup' ? 'pickup' : null;
  if (!order_type) throw bad('Choisissez la livraison ou le retrait');
  const method = body.payment_method;
  if (!['card', 'cash'].includes(method)) throw bad('Choisissez un mode de paiement');
  const phone = optString(body.phone, 'Le téléphone', 30) || req.user.phone;
  if (!phone) throw bad('Un numéro de téléphone est requis');
  const address = order_type === 'delivery' ? (optString(body.address, 'L\'adresse', 200) || req.user.address) : null;
  if (order_type === 'delivery' && !address) throw bad('Une adresse de livraison est requise');
  const note = optString(body.note, 'La note', 300);

  const id = tx(() => {
    const lines = cartLines(req.user.id);
    if (!lines.length) throw bad('Votre panier est vide');
    const gone = lines.filter((l) => !l.available);
    if (gone.length) throw new HttpError(409, `Plus disponible : ${gone.map((l) => l.name).join(', ')}. Retirez-le du panier.`);

    const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
    const cart = db.prepare('SELECT promo_code FROM carts WHERE user_id = ?').get(req.user.id);
    const promo = cart?.promo_code ? checkPromo(cart.promo_code, subtotal) : null;
    const t = computeTotals({ subtotal, orderType: order_type, promo });

    // Paiement : la carte est débitée immédiatement (simulation), le paiement en espèces se fait à la réception.
    const card = method === 'card' ? chargeCard(body.card) : null;
    const payment_status = method === 'card' ? 'paid' : 'pending';

    const orderId = Number(db.prepare(`
      INSERT INTO orders (user_id,status,order_type,address,phone,note,subtotal,discount,delivery_fee,tax,total,promo_code,payment_method,payment_status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(req.user.id, 'pending', order_type, address, phone, note, t.subtotal, t.discount, t.delivery_fee, t.tax, t.total,
        promo ? promo.code : null, method, payment_status).lastInsertRowid);

    const addLine = db.prepare('INSERT INTO order_lines (order_id,item_id,menu_id,label,emoji,unit_price,qty,line_total) VALUES (?,?,?,?,?,?,?,?)');
    lines.forEach((l) => addLine.run(orderId, l.item_id, l.menu_id, l.name, l.emoji, l.unit_price, l.qty, l.line_total));
    db.prepare('INSERT INTO payments (order_id,method,status,amount,reference,card_last4) VALUES (?,?,?,?,?,?)')
      .run(orderId, method, payment_status, t.total, card?.reference || null, card?.last4 || null);

    db.prepare('DELETE FROM cart_lines WHERE user_id = ?').run(req.user.id);
    db.prepare('DELETE FROM carts WHERE user_id = ?').run(req.user.id);
    // On mémorise téléphone/adresse pour la prochaine commande si le profil est vide.
    db.prepare('UPDATE users SET phone = COALESCE(phone, ?), address = COALESCE(address, ?) WHERE id = ?').run(phone, address, req.user.id);
    return orderId;
  });
  res.status(201).json(orderView(id));
});

router.get('/orders', (req, res) => {
  const rows = db.prepare('SELECT id FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(req.user.id);
  res.json(rows.map((r) => orderView(r.id)));
});

function ownOrder(req) {
  const o = orderView(Number(req.params.id));
  if (!o || (o.user_id !== req.user.id && req.user.role !== 'admin')) throw notFound('Commande introuvable');
  return o;
}

router.get('/orders/:id', (req, res) => res.json(ownOrder(req)));

router.post('/orders/:id/cancel', (req, res) => {
  const o = ownOrder(req);
  if (o.user_id !== req.user.id) throw notFound('Commande introuvable');
  if (o.status !== 'pending') throw new HttpError(409, 'La commande est déjà en préparation et ne peut plus être annulée');
  tx(() => {
    db.prepare("UPDATE orders SET status = 'cancelled', payment_status = ?, updated_at = datetime('now') WHERE id = ?")
      .run(o.payment_status === 'paid' ? 'refunded' : 'cancelled', o.id);
    db.prepare('UPDATE payments SET status = ? WHERE order_id = ?').run(o.payment_status === 'paid' ? 'refunded' : 'cancelled', o.id);
  });
  res.json(orderView(o.id));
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
