const { db } = require('./db');
const cfg = require('./config');
const { HttpError, bad, notFound, reqString, optString } = require('./util');
const { checkPromo, cartLines, computeTotals } = require('./cart');
const stock = require('./stock');
const orderHistory = require('./orderHistory');

function timestamp(value) {
  if (value == null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.toISOString() !== value) throw bad('Horodatage interne invalide');
  return value;
}

/** Caller owns the transaction. at is reserved for trusted internal callers. */
function createOrder({ userId, body = {}, at: rawAt = null, role = 'customer' }) {
  const at = timestamp(rawAt);
  const orderType = body.order_type === 'delivery' ? 'delivery' : body.order_type === 'pickup' ? 'pickup' : null;
  if (!orderType) throw bad('Choisissez la livraison ou le retrait');
  const method = body.payment_method;
  if (!['card', 'cash'].includes(method)) throw bad('Choisissez un mode de paiement');
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(userId);
  if (!user) throw notFound('Client introuvable');
  const phone = optString(body.phone, 'Le téléphone', 30) || user.phone;
  if (!phone) throw bad('Un numéro de téléphone est requis');
  const address = orderType === 'delivery' ? (optString(body.address, "L'adresse", 200) || user.address) : null;
  if (orderType === 'delivery' && !address) throw bad('Une adresse de livraison est requise');
  const note = optString(body.note, 'La note', 300);
  const lines = cartLines(userId);
  if (!lines.length) throw bad('Votre panier est vide');
  const gone = lines.filter((line) => !line.available);
  if (gone.length) throw new HttpError(409, `Plus disponible : ${gone.map((line) => line.name).join(', ')}. Retirez-le du panier.`);
  const shortages = stock.checkAvailability(stock.requirements(lines));
  if (shortages.length) throw new HttpError(409, `Stock indisponible : ${shortages.map((item) => item.name).join(', ')}`);

  const subtotal = lines.reduce((sum, line) => sum + line.line_total, 0);
  const cart = db.prepare('SELECT promo_code FROM carts WHERE user_id = ?').get(userId);
  const promo = cart?.promo_code ? checkPromo(cart.promo_code, subtotal) : null;
  const totals = computeTotals({ subtotal, orderType, promo });
  const card = method === 'card' ? chargeCard(body.card) : null;
  const paymentStatus = method === 'card' ? 'paid' : 'pending';
  const orderId = Number(db.prepare(`
    INSERT INTO orders (user_id,status,order_type,address,phone,note,subtotal,discount,delivery_fee,tax,total,promo_code,payment_method,payment_status,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,COALESCE(?,datetime('now')),COALESCE(?,datetime('now')))`)
    .run(userId, 'pending', orderType, address, phone, note, totals.subtotal, totals.discount, totals.delivery_fee, totals.tax,
      totals.total, promo?.code || null, method, paymentStatus, at, at).lastInsertRowid);
  orderHistory.record(orderId, null, 'pending', { userId, role, at });
  const addLine = db.prepare('INSERT INTO order_lines (order_id,item_id,menu_id,label,emoji,unit_price,qty,line_total) VALUES (?,?,?,?,?,?,?,?)');
  for (const line of lines) {
    const lineId = Number(addLine.run(orderId, line.item_id, line.menu_id, line.name, line.emoji, line.unit_price, line.qty, line.line_total).lastInsertRowid);
    if (line.menu_id != null) {
      const components = db.prepare('SELECT item_id,qty FROM menu_items WHERE menu_id=? ORDER BY item_id').all(line.menu_id);
      const addComponent = db.prepare('INSERT INTO order_line_components(order_line_id,item_id,quantity) VALUES(?,?,?)');
      components.forEach((component) => addComponent.run(lineId, component.item_id, component.qty * line.qty));
    }
  }
  const paymentId = Number(db.prepare(`INSERT INTO payments (order_id,method,status,amount,reference,card_last4,created_at)
    VALUES (?,?,?,?,?,?,COALESCE(?,datetime('now')))`)
    .run(orderId, method, paymentStatus, totals.total, card?.reference || null, card?.last4 || null, at).lastInsertRowid);
  stock.reserve(orderId, lines, { at });
  if (method === 'card') stock.consume(orderId, paymentId, { at });
  db.prepare('DELETE FROM cart_lines WHERE user_id=?').run(userId);
  db.prepare('DELETE FROM carts WHERE user_id=?').run(userId);
  db.prepare('UPDATE users SET phone=COALESCE(phone,?),address=COALESCE(address,?) WHERE id=?').run(phone, address, userId);
  return { id: orderId, paymentId };
}

function chargeCard(card) {
  if (!card || typeof card !== 'object') throw bad('Les informations de carte sont requises');
  const number = String(card.number || '').replace(/[\s-]/g, '');
  if (!/^\d{13,19}$/.test(number) || !luhn(number)) throw bad('Numéro de carte invalide');
  const match = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(card.expiry || ''));
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) throw bad("Date d'expiration invalide (MM/AA)");
  const now = new Date(); const year = 2000 + Number(match[2]);
  if (year < now.getFullYear() || (year === now.getFullYear() && Number(match[1]) < now.getMonth() + 1)) throw bad('Carte expirée');
  if (!/^\d{3,4}$/.test(String(card.cvv || ''))) throw bad('Cryptogramme invalide');
  if (number.endsWith('0002')) throw new HttpError(402, 'Paiement refusé par la banque. Essayez une autre carte.');
  return { last4: number.slice(-4), reference: 'PAY-' + require('crypto').randomBytes(5).toString('hex').toUpperCase() };
}
function luhn(number) {
  let sum = 0;
  [...number].reverse().forEach((char, index) => { let digit = Number(char); if (index % 2) { digit *= 2; if (digit > 9) digit -= 9; } sum += digit; });
  return sum % 10 === 0;
}

/** Caller owns the transaction. at is reserved for trusted internal callers. */
function transitionOrder({ orderId, to, actor = {}, at: rawAt = null }) {
  const at = timestamp(rawAt);
  const order = db.prepare(`SELECT o.*,p.id AS payment_id FROM orders o LEFT JOIN payments p ON p.order_id=o.id WHERE o.id=?`).get(orderId);
  if (!order) throw notFound('Commande introuvable');
  if (!(NEXT[order.status] || []).includes(to)) throw new HttpError(409, `Transition impossible : ${order.status} → ${to}`);
  if (to === 'out_for_delivery' && order.order_type !== 'delivery') throw new HttpError(409, 'Cette commande est à emporter');
  let paymentStatus = order.payment_status; let points = 0;
  if (to === 'delivered') {
    paymentStatus = 'paid';
    if (order.payment_method === 'cash') stock.consume(orderId, order.payment_id, { at });
    points = Math.floor(order.total / 100) * cfg.POINTS_PER_UNIT;
    db.prepare('UPDATE users SET points=points+? WHERE id=?').run(points, order.user_id);
  }
  if (to === 'cancelled') {
    paymentStatus = order.payment_status === 'paid' ? 'refunded' : 'cancelled';
    if (order.payment_status === 'paid') stock.restock(orderId, order.payment_id, { at }); else stock.release(orderId, { at });
  }
  const changed = db.prepare(`UPDATE orders SET status=?,payment_status=?,points_earned=?,updated_at=COALESCE(?,datetime('now')) WHERE id=? AND status=?`)
    .run(to, paymentStatus, points, at, orderId, order.status);
  if (!changed.changes) throw new HttpError(409, 'La commande a déjà changé de statut');
  db.prepare('UPDATE payments SET status=? WHERE order_id=?').run(paymentStatus, orderId);
  orderHistory.record(orderId, order.status, to, { ...actor, at });
  return orderId;
}

const NEXT = { pending: ['confirmed', 'cancelled'], confirmed: ['preparing', 'cancelled'], preparing: ['ready'], ready: ['out_for_delivery', 'delivered'], out_for_delivery: ['delivered'] };
module.exports = { createOrder, transitionOrder, NEXT };
