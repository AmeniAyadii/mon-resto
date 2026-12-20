const { db } = require('./db');
const { HttpError, bad, reqInt } = require('./util');

function requirements(lines) {
  if (!Array.isArray(lines)) throw bad('Lignes de stock invalides');
  if (!lines.length) return [];
  const totals = new Map();
  for (const line of lines) {
    if (!line || typeof line !== 'object' || Array.isArray(line)) throw bad('Ligne de stock invalide');
    const hasItem = line.item_id != null;
    const hasMenu = line.menu_id != null;
    if (hasItem === hasMenu) throw bad('Une ligne doit désigner un seul article ou menu');
    const itemId = hasItem ? reqInt(line.item_id, 'Article', { min: 1 }) : null;
    const menuId = hasMenu ? reqInt(line.menu_id, 'Menu', { min: 1 }) : null;
    const quantity = reqInt(line.qty, 'Quantité', { min: 1, max: 50 });
    if (hasItem) totals.set(itemId, (totals.get(itemId) || 0) + quantity);
    else {
      const components = db.prepare('SELECT item_id, qty FROM menu_items WHERE menu_id = ?').all(menuId);
      // An empty legacy menu is reported separately so catalog/cart reads stay usable.
      if (!components.length) continue;
      for (const c of components) totals.set(c.item_id, (totals.get(c.item_id) || 0) + c.qty * quantity);
    }
  }
  return [...totals].map(([item_id, quantity]) => ({ item_id, quantity }));
}

function missingMenus(lines) {
  const ids = [...new Set(lines.filter((line) => line.menu_id != null).map((line) => reqInt(line.menu_id, 'Menu', { min: 1 })) )];
  return ids.flatMap((id) => {
    if (db.prepare('SELECT 1 FROM menu_items WHERE menu_id=? LIMIT 1').get(id)) return [];
    const menu = db.prepare('SELECT name FROM menus WHERE id=?').get(id);
    return [{ menu_id: id, name: menu?.name || 'Menu', needed: 1, available: 0, reason: 'missing_components' }];
  });
}

function available(itemId) {
  const id = reqInt(itemId, 'Article', { min: 1 });
  const row = db.prepare('SELECT quantity - reserved AS available FROM stock WHERE item_id = ?').get(id);
  return row?.available ?? 0;
}

function checkAvailability(needs) {
  return needs.flatMap((need) => {
    const row = db.prepare(`SELECT i.name, i.available AS manually_available, s.quantity, s.reserved,
      s.low_stock_threshold, s.quantity-s.reserved AS available
      FROM items i LEFT JOIN stock s ON s.item_id=i.id WHERE i.id=?`).get(need.item_id);
    if (!row || !row.manually_available || row.available == null || row.available < need.quantity) {
      return [{ item_id: need.item_id, name: row?.name || 'Article inconnu', needed: need.quantity,
        available: row?.available ?? 0, reason: !row ? 'missing' : !row.manually_available ? 'manual_unavailable' : 'stock' }];
    }
    return [];
  });
}

function itemStatus(itemId) {
  const row = db.prepare(`SELECT i.available AS manually_available, s.quantity, s.reserved,
    s.low_stock_threshold, s.quantity-s.reserved AS available
    FROM items i LEFT JOIN stock s ON s.item_id=i.id WHERE i.id=?`).get(itemId);
  if (!row) return null;
  const stockStatus = row.available == null || row.available <= 0 ? 'out' :
    row.available <= row.low_stock_threshold ? 'low' : 'ok';
  return { ...row, manually_available: !!row.manually_available,
    available_for_sale: !!row.manually_available && stockStatus !== 'out', stock_status: stockStatus };
}

function menuStatus(menuId) {
  const menu = db.prepare('SELECT name,active FROM menus WHERE id=?').get(menuId);
  if (!menu) return null;
  if (!db.prepare('SELECT 1 FROM menu_items WHERE menu_id=? LIMIT 1').get(menuId)) {
    return { active: !!menu.active, available_for_sale: false, stock_status: 'out',
      stock_shortages: [{ menu_id: menuId, name: menu.name, needed: 1, available: 0, reason: 'missing_components' }] };
  }
  const needs = requirements([{ menu_id: menuId, qty: 1 }]);
  const shortages = checkAvailability(needs);
  const low = needs.some((need) => {
    const row = db.prepare('SELECT quantity-reserved AS available, low_stock_threshold FROM stock WHERE item_id=?').get(need.item_id);
    return row && row.available > 0 && row.available <= row.low_stock_threshold;
  });
  return { active: !!menu.active, available_for_sale: !!menu.active && !shortages.length,
    stock_status: shortages.length ? 'out' : low ? 'low' : 'ok', stock_shortages: shortages };
}

function reserve(orderId, lines, { at = null } = {}) {
  const id = reqInt(orderId, 'Commande', { min: 1 });
  if (!db.prepare('SELECT 1 FROM orders WHERE id=?').get(id)) throw new HttpError(404, 'Commande introuvable');
  const missing = missingMenus(lines);
  if (missing.length) throw new HttpError(409, `${missing[0].name} est indisponible : sa composition est incomplète`);
  const needs = requirements(lines);
  if (!needs.length) throw bad('La réservation doit contenir au moins un article');
  const existing = db.prepare('SELECT item_id,quantity FROM stock_reservations WHERE order_id=?').all(id);
  if (existing.length) {
    const old = new Map(existing.map((row) => [row.item_id, row.quantity]));
    const same = old.size === needs.length && needs.every((need) => old.get(need.item_id) === need.quantity);
    if (same) return { idempotent: true, reservations: existing };
    throw new HttpError(409, 'Cette commande possède déjà une réservation avec une composition différente');
  }
  const insufficiencies = checkAvailability(needs);
  if (insufficiencies.length) {
    const first = insufficiencies[0];
    throw new HttpError(409, first.reason === 'manual_unavailable'
      ? `${first.name} n’est plus proposé à la commande`
      : `Stock insuffisant pour ${first.name} (disponible : ${first.available})`);
  }
  const add = db.prepare("INSERT INTO stock_reservations (order_id,item_id,quantity,status,created_at,updated_at) VALUES (?,?,?,'reserved',COALESCE(?,datetime('now')),COALESCE(?,datetime('now')))");
  const upd = db.prepare("UPDATE stock SET reserved=reserved+?, updated_at=COALESCE(?,datetime('now')) WHERE item_id=?");
  needs.forEach((n) => {
    add.run(id, n.item_id, n.quantity, at, at);
    upd.run(n.quantity, at, n.item_id);
    db.prepare("INSERT INTO stock_movements (item_id,order_id,type,quantity,idempotency_key,created_at) VALUES (?,?,'reservation',?,?,COALESCE(?,datetime('now')))")
      .run(n.item_id, id, n.quantity, `reserve:${id}:${n.item_id}`, at);
  });
  return { idempotent: false, reservations: needs };
}

function consume(orderId, paymentId = null, { at = null } = {}) {
  const id = reqInt(orderId, 'Commande', { min: 1 });
  const payment = paymentId == null ? null : reqInt(paymentId, 'Paiement', { min: 1 });
  const receipt = db.prepare('SELECT status FROM stock_receipts WHERE order_id=?').get(id);
  if (receipt) return false;
  const rows = db.prepare("SELECT item_id, quantity FROM stock_reservations WHERE order_id=? AND status='reserved'").all(id);
  if (!rows.length) return false;
  rows.forEach(({ item_id, quantity }) => {
    db.prepare("UPDATE stock SET quantity=quantity-?, reserved=reserved-?, updated_at=COALESCE(?,datetime('now')) WHERE item_id=?").run(quantity, quantity, at, item_id);
    db.prepare("UPDATE stock_reservations SET status='consumed', updated_at=COALESCE(?,datetime('now')) WHERE order_id=? AND item_id=?").run(at, id, item_id);
    db.prepare("INSERT INTO stock_movements (item_id,order_id,payment_id,type,quantity,idempotency_key,created_at) VALUES (?,?,?,'consumption',?,?,COALESCE(?,datetime('now')))")
      .run(item_id, id, payment, -quantity, `consume:${id}:${item_id}`, at);
  });
  db.prepare("INSERT INTO stock_receipts (order_id,status,created_at) VALUES (?,'consumed',COALESCE(?,datetime('now')))").run(id, at);
  return true;
}

function release(orderId, { at = null } = {}) {
  const id = reqInt(orderId, 'Commande', { min: 1 });
  const rows = db.prepare("SELECT item_id, quantity FROM stock_reservations WHERE order_id=? AND status='reserved'").all(id);
  rows.forEach(({ item_id, quantity }) => {
    db.prepare("UPDATE stock SET reserved=reserved-?, updated_at=COALESCE(?,datetime('now')) WHERE item_id=?").run(quantity, at, item_id);
    db.prepare("UPDATE stock_reservations SET status='released', updated_at=COALESCE(?,datetime('now')) WHERE order_id=? AND item_id=?").run(at, id, item_id);
    db.prepare("INSERT INTO stock_movements (item_id,order_id,type,quantity,idempotency_key,created_at) VALUES (?,?,'release',?,?,COALESCE(?,datetime('now')))")
      .run(item_id, id, -quantity, `release:${id}:${item_id}`, at);
  });
  return rows.length > 0;
}

// Refund policy: a paid order cancelled after consumption is fully returned to inventory once.
function restock(orderId, paymentId = null, { at = null } = {}) {
  const id = reqInt(orderId, 'Commande', { min: 1 });
  const payment = paymentId == null ? null : reqInt(paymentId, 'Paiement', { min: 1 });
  const receipt = db.prepare("SELECT status FROM stock_receipts WHERE order_id=?").get(id);
  if (!receipt || receipt.status === 'restocked') return false;
  const rows = db.prepare("SELECT item_id, quantity FROM stock_reservations WHERE order_id=? AND status='consumed'").all(id);
  rows.forEach(({ item_id, quantity }) => {
    db.prepare("UPDATE stock SET quantity=quantity+?, updated_at=COALESCE(?,datetime('now')) WHERE item_id=?").run(quantity, at, item_id);
    db.prepare("UPDATE stock_reservations SET status='restocked', updated_at=COALESCE(?,datetime('now')) WHERE order_id=? AND item_id=?").run(at, id, item_id);
    db.prepare("INSERT INTO stock_movements (item_id,order_id,payment_id,type,quantity,idempotency_key,created_at) VALUES (?,?,?,'restock',?,?,COALESCE(?,datetime('now')))")
      .run(item_id, id, payment, quantity, `restock:${id}:${item_id}`, at);
  });
  db.prepare("UPDATE stock_receipts SET status='restocked',created_at=COALESCE(?,created_at) WHERE order_id=?").run(at, id);
  return true;
}

function setQuantity(itemId, quantity, note = 'Ajustement administrateur', lowStockThreshold) {
  const id = reqInt(itemId, 'Article', { min: 1 });
  const amount = reqInt(quantity, 'Le stock physique', { min: 0, max: 1000000 });
  const threshold = lowStockThreshold == null ? null : reqInt(lowStockThreshold, 'Le seuil de stock faible', { min: 0, max: 1000000 });
  const row = db.prepare('SELECT quantity,reserved FROM stock WHERE item_id=?').get(id);
  if (!row) throw new HttpError(404, 'Stock introuvable');
  if (amount < row.reserved) throw new HttpError(409, `Quantité inférieure aux réservations (${row.reserved})`);
  const delta = amount - row.quantity;
  if (threshold != null) db.prepare("UPDATE stock SET quantity=?,low_stock_threshold=?,updated_at=datetime('now') WHERE item_id=?")
    .run(amount, threshold, id);
  else db.prepare("UPDATE stock SET quantity=?, updated_at=datetime('now') WHERE item_id=?").run(amount, id);
  if (delta) db.prepare("INSERT INTO stock_movements (item_id,type,quantity,idempotency_key,note) VALUES (?,'adjustment',?,?,?)")
    .run(id, delta, `adjust:${id}:${Date.now()}:${Math.random()}`, note);
}

module.exports = { requirements, missingMenus, available, checkAvailability, itemStatus, menuStatus, reserve, consume, release, restock, setQuantity };
