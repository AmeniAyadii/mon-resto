const { db } = require('./db');
const cfg = require('./config');
const { HttpError } = require('./util');
const stock = require('./stock');

/** Calcule la remise d'un code promo ; lève une erreur 400 si le code est inutilisable. */
function checkPromo(code, subtotal) {
  const p = db.prepare('SELECT * FROM promo_codes WHERE code = ?').get(String(code).trim().toUpperCase());
  if (!p || !p.active) throw new HttpError(400, 'Code promo invalide');
  if (p.expires_at && new Date(p.expires_at) < new Date()) throw new HttpError(400, 'Ce code promo a expiré');
  if (subtotal < p.min_order) {
    throw new HttpError(400, `Commande minimale de ${(p.min_order / 100).toFixed(2)} ${cfg.CURRENCY} pour ce code`);
  }
  return p;
}

/** Détail du prix à payer. Les prix sont TTC : la TVA est indiquée comme « dont TVA ». */
function computeTotals({ subtotal, orderType, promo }) {
  let discount = 0;
  if (promo) {
    discount = promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : Math.min(promo.value, subtotal);
  }
  const net = subtotal - discount;
  const delivery_fee =
    orderType === 'delivery' && subtotal > 0 && net < cfg.FREE_DELIVERY_FROM ? cfg.DELIVERY_FEE : 0;
  const tax = Math.round((net * cfg.TAX_RATE) / (1 + cfg.TAX_RATE));
  return { subtotal, discount, delivery_fee, tax, total: net + delivery_fee };
}

function cartLines(userId) {
  return db.prepare(`
    SELECT cl.id, cl.qty, cl.item_id, cl.menu_id,
           COALESCE(i.name, m.name) AS name,
           COALESCE(i.emoji, m.emoji) AS emoji,
           COALESCE(i.price, m.price) AS unit_price,
           COALESCE(i.available, m.active) AS available
    FROM cart_lines cl
    LEFT JOIN items i ON i.id = cl.item_id
    LEFT JOIN menus m ON m.id = cl.menu_id
    WHERE cl.user_id = ? ORDER BY cl.id`).all(userId)
    .map((l) => ({ ...l, line_total: l.unit_price * l.qty, available: !!l.available }));
}

/** Vue complète du panier (lignes + totaux + promo). Un code devenu invalide est retiré. */
function cartView(userId, orderType = 'pickup') {
  const lines = cartLines(userId);
  const needs = stock.requirements(lines);
  const insufficiencies = [...stock.checkAvailability(needs), ...stock.missingMenus(lines)].map((n) => ({
    item_id: n.item_id, name: n.name, needed: n.needed, available: n.available, reason: n.reason,
  }));
  const subtotal = lines.reduce((s, l) => s + l.line_total, 0);
  const cart = db.prepare('SELECT promo_code FROM carts WHERE user_id = ?').get(userId);
  let promo = null;
  let promo_error = null;
  if (cart?.promo_code) {
    try { promo = checkPromo(cart.promo_code, subtotal); }
    catch (e) { promo_error = e.message; }
  }
  return {
    lines,
    stock_sufficient: insufficiencies.length === 0,
    stock_insufficiencies: insufficiencies,
    count: lines.reduce((s, l) => s + l.qty, 0),
    promo_code: promo ? promo.code : null,
    promo_error,
    order_type: orderType,
    totals: computeTotals({ subtotal, orderType, promo }),
  };
}

module.exports = { checkPromo, computeTotals, cartLines, cartView };
