const router = require('express').Router();
const { db, tx } = require('../lib/db');
const { HttpError, bad, notFound, reqString, optString, reqInt, flag } = require('../lib/util');
const { requireAuth, requireAdmin, tierOf } = require('../lib/auth');
const cfg = require('../lib/config');
const { orderView } = require('./customer');
const { menusWithItems } = require('./public');
const stock = require('../lib/stock');
const orderHistory = require('../lib/orderHistory');
const orderService = require('../lib/orderService');
const ai = require('./ai');
const textToSql = require('./textToSql');

router.use(requireAuth, requireAdmin);
router.use('/ai', ai.router);
router.use('/ai/text-to-sql', textToSql.router);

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
  db.prepare('INSERT INTO stock (item_id, quantity, reserved) VALUES (?, 0, 0)').run(id);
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
  const id = reqInt(req.params.id, 'Article', { min: 1 });
  const menus = db.prepare(`SELECT m.name FROM menu_items mi JOIN menus m ON m.id=mi.menu_id WHERE mi.item_id=?`).all(id);
  if (menus.length) throw new HttpError(409, `Impossible de supprimer cet article : il est utilisé dans ${menus.map((m) => `« ${m.name} »`).join(', ')}. Modifiez d’abord le menu.`);
  try {
    tx(() => {
      db.prepare('DELETE FROM stock WHERE item_id = ?').run(id);
      db.prepare('DELETE FROM items WHERE id = ?').run(id);
    });
  } catch (error) {
    if (error.code === 'ERR_SQLITE_ERROR' && (error.errcode === 787 || /FOREIGN KEY constraint failed/i.test(error.message))) {
      throw new HttpError(409, 'Impossible de supprimer cet article : des mouvements, réservations ou données associées doivent être conservés. Désactivez-le à la place.');
    }
    throw error;
  }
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
const NEXT = orderService.NEXT;

router.get('/orders', (req, res) => {
  const status = req.query.status;
  const rows = status
    ? db.prepare('SELECT id FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC LIMIT 200').all(String(status))
    : db.prepare('SELECT id FROM orders ORDER BY created_at DESC, id DESC LIMIT 200').all();
  res.json(rows.map((r) => orderView(r.id)));
});

router.get('/orders/:id', (req, res) => {
  const id = reqInt(req.params.id, 'Commande', { min: 1 });
  const order = orderView(id);
  if (!order) throw notFound('Commande introuvable');
  res.json(order);
});

router.get('/orders/:id/history', (req, res) => {
  const id = reqInt(req.params.id, 'Commande', { min: 1 });
  if (!db.prepare('SELECT 1 FROM orders WHERE id=?').get(id)) throw notFound('Commande introuvable');
  res.json(orderHistory.getForOrder(id));
});

// ================= Stock =================
router.get('/stock', (_req, res) => res.json(db.prepare(`
  SELECT i.id AS item_id, i.name, i.available AS manually_available, s.quantity, s.reserved,
         s.quantity-s.reserved AS available, s.low_stock_threshold,
         CASE WHEN s.quantity-s.reserved<=0 THEN 'out'
              WHEN s.quantity-s.reserved<=s.low_stock_threshold THEN 'low' ELSE 'ok' END AS stock_status,
         s.updated_at
  FROM stock s JOIN items i ON i.id=s.item_id ORDER BY i.name`).all()));
router.get('/stock/movements', (_req, res) => res.json(db.prepare(`
  SELECT sm.id, sm.item_id, i.name AS item_name, sm.order_id, sm.payment_id, sm.type, sm.quantity,
         sm.note, sm.created_at
  FROM stock_movements sm LEFT JOIN items i ON i.id=sm.item_id
  ORDER BY sm.id DESC LIMIT 500`).all()));
router.patch('/stock/items/:id', (req, res) => {
  const id = reqInt(req.params.id, 'Article', { min: 1 });
  const body = req.body || {};
  const quantity = reqInt(body.quantity, 'Le stock physique', { min: 0, max: 1000000 });
  const threshold = body.low_stock_threshold == null ? undefined :
    reqInt(body.low_stock_threshold, 'Le seuil de stock faible', { min: 0, max: 1000000 });
  tx(() => stock.setQuantity(id, quantity, optString(body.note, 'La note', 200) || 'Ajustement administrateur', threshold));
  res.json(db.prepare(`SELECT item_id,quantity,reserved,quantity-reserved AS available,low_stock_threshold,
    CASE WHEN quantity-reserved<=0 THEN 'out' WHEN quantity-reserved<=low_stock_threshold THEN 'low' ELSE 'ok' END AS stock_status,
    updated_at FROM stock WHERE item_id=?`).get(id));
});

// ================= Approvisionnement fournisseur =================
function optionalFlag(value, name) {
  if (value == null || value === '') return null;
  if (value === true || value === 1 || value === '1') return 1;
  if (value === false || value === 0 || value === '0') return 0;
  throw bad(`${name} invalide`);
}
function optionalDate(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw bad('La date prévue doit être au format AAAA-MM-JJ');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw bad('La date prévue est invalide');
  return value;
}
const supplyView = `SELECT i.id AS item_id, i.name, s.lead_time_days, s.is_promotion,
  COALESCE((SELECT SUM(so.quantity) FROM supplier_orders so WHERE so.item_id=i.id AND so.status='ordered'),0) AS incoming_quantity,
  (SELECT MIN(so.expected_at) FROM supplier_orders so WHERE so.item_id=i.id AND so.status='ordered') AS next_expected_at
  FROM items i LEFT JOIN item_supply_settings s ON s.item_id=i.id`;

router.get('/supply', (_req, res) => res.json(db.prepare(`${supplyView} ORDER BY i.name`).all()));
router.get('/supply/items/:id', (req, res) => {
  const id = reqInt(req.params.id, 'Article', { min: 1 });
  const row = db.prepare(`${supplyView} WHERE i.id=?`).get(id);
  if (!row) throw notFound('Article introuvable');
  res.json(row);
});
router.put('/supply/items/:id', (req, res) => {
  const id = reqInt(req.params.id, 'Article', { min: 1 });
  if (!db.prepare('SELECT 1 FROM items WHERE id=?').get(id)) throw notFound('Article introuvable');
  const leadTime = req.body?.lead_time_days == null || req.body.lead_time_days === ''
    ? null : reqInt(req.body.lead_time_days, 'Le délai de réapprovisionnement', { min: 1, max: 365 });
  const promotion = optionalFlag(req.body?.is_promotion, 'La promotion');
  db.prepare(`INSERT INTO item_supply_settings(item_id,lead_time_days,is_promotion,updated_at)
    VALUES(?,?,?,datetime('now')) ON CONFLICT(item_id) DO UPDATE SET
    lead_time_days=excluded.lead_time_days,is_promotion=excluded.is_promotion,updated_at=datetime('now')`)
    .run(id, leadTime, promotion);
  res.json(db.prepare(`${supplyView} WHERE i.id=?`).get(id));
});
router.get('/supplier-orders', (req, res) => {
  const status = req.query.status;
  if (status != null && !['ordered', 'received', 'cancelled'].includes(status)) throw bad('État de réception invalide');
  const where = status ? 'WHERE so.status=?' : '';
  res.json(db.prepare(`SELECT so.*,i.name AS item_name FROM supplier_orders so JOIN items i ON i.id=so.item_id
    ${where} ORDER BY CASE so.status WHEN 'ordered' THEN 0 ELSE 1 END, so.expected_at, so.id DESC`)
    .all(...(status ? [status] : [])));
});
router.post('/supplier-orders', (req, res) => {
  const itemId = reqInt(req.body?.item_id, 'Article', { min: 1 });
  const quantity = reqInt(req.body?.quantity, 'Quantité attendue', { min: 1, max: 1000000 });
  const expectedAt = optionalDate(req.body?.expected_at);
  if (!db.prepare('SELECT 1 FROM items WHERE id=?').get(itemId)) throw notFound('Article introuvable');
  try {
    const id = Number(db.prepare(`INSERT INTO supplier_orders(item_id,quantity,expected_at) VALUES(?,?,?)`)
      .run(itemId, quantity, expectedAt).lastInsertRowid);
    res.status(201).json(db.prepare(`SELECT so.*,i.name AS item_name FROM supplier_orders so JOIN items i ON i.id=so.item_id WHERE so.id=?`).get(id));
  } catch (error) {
    if (/UNIQUE constraint failed/.test(error.message)) throw new HttpError(409, 'Une commande identique est déjà en attente pour cet article');
    throw error;
  }
});
router.patch('/supplier-orders/:id', (req, res) => {
  const id = reqInt(req.params.id, 'Réception', { min: 1 });
  const quantity = reqInt(req.body?.quantity, 'Quantité attendue', { min: 1, max: 1000000 });
  const expectedAt = optionalDate(req.body?.expected_at);
  const current = db.prepare('SELECT status FROM supplier_orders WHERE id=?').get(id);
  if (!current) throw notFound('Commande fournisseur introuvable');
  if (current.status !== 'ordered') throw new HttpError(409, 'Seules les commandes en attente peuvent être modifiées');
  try {
    db.prepare(`UPDATE supplier_orders SET quantity=?,expected_at=?,updated_at=datetime('now') WHERE id=?`).run(quantity, expectedAt, id);
  } catch (error) {
    if (/UNIQUE constraint failed/.test(error.message)) throw new HttpError(409, 'Une commande identique est déjà en attente pour cet article');
    throw error;
  }
  res.json(db.prepare(`SELECT so.*,i.name AS item_name FROM supplier_orders so JOIN items i ON i.id=so.item_id WHERE so.id=?`).get(id));
});
router.patch('/supplier-orders/:id/status', (req, res) => {
  const id = reqInt(req.params.id, 'Réception', { min: 1 });
  const status = req.body?.status;
  if (!['received', 'cancelled'].includes(status)) throw bad('État de réception invalide');
  tx(() => {
    const order = db.prepare('SELECT * FROM supplier_orders WHERE id=?').get(id);
    if (!order) throw notFound('Commande fournisseur introuvable');
    if (order.status !== 'ordered') throw new HttpError(409, 'Cette commande fournisseur a déjà été clôturée');
    if (status === 'received') {
      const row = db.prepare('SELECT quantity FROM stock WHERE item_id=?').get(order.item_id);
      if (!row) throw notFound('Stock introuvable pour cet article');
      stock.setQuantity(order.item_id, row.quantity + order.quantity, `Réception fournisseur #${id}`);
    }
    db.prepare(`UPDATE supplier_orders SET status=?,received_at=?,updated_at=datetime('now') WHERE id=? AND status='ordered'`)
      .run(status, status === 'received' ? new Date().toISOString() : null, id);
  });
  res.json(db.prepare(`SELECT so.*,i.name AS item_name FROM supplier_orders so JOIN items i ON i.id=so.item_id WHERE so.id=?`).get(id));
});

router.patch('/orders/:id/status', (req, res) => {
  const id = reqInt(req.params.id, 'Commande', { min: 1 });
  const to = req.body?.status;
  if (typeof to !== 'string' || !to.trim()) throw bad('Statut invalide');
  tx(() => orderService.transitionOrder({ orderId: id, to, actor: { userId: req.user.id, role: 'admin' } }));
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
  const stockSummary = db.prepare(`SELECT
    COALESCE(SUM(CASE WHEN i.available=1 AND s.quantity-s.reserved>0 THEN 1 ELSE 0 END),0) AS available_items,
    COALESCE(SUM(CASE WHEN s.quantity-s.reserved>0 AND s.quantity-s.reserved<=s.low_stock_threshold THEN 1 ELSE 0 END),0) AS low_stock,
    COALESCE(SUM(CASE WHEN s.quantity-s.reserved<=0 THEN 1 ELSE 0 END),0) AS out_of_stock,
    COALESCE(SUM(s.quantity),0) AS total_quantity
    FROM stock s JOIN items i ON i.id=s.item_id`).get();
  stockSummary.restock_items = db.prepare(`SELECT i.id AS item_id,i.name,i.available AS manually_available,
    s.quantity,s.reserved,s.quantity-s.reserved AS stock_available,s.low_stock_threshold,
    CASE WHEN s.quantity-s.reserved<=0 THEN 'out' ELSE 'low' END AS stock_status
    FROM stock s JOIN items i ON i.id=s.item_id
    WHERE s.quantity-s.reserved<=s.low_stock_threshold
    ORDER BY stock_status='out' DESC, stock_available, i.name`).all();
  res.json({
    orders: totals.orders, revenue: totals.revenue,
    average_basket: totals.orders ? Math.round(totals.revenue / totals.orders) : 0,
    today, by_status: byStatus, top_items: topItems, last7, customers, rating, stock: stockSummary,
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
