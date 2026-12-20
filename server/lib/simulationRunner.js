const fs = require('node:fs');
const path = require('node:path');
const { db } = require('./db');
const { assertTestDatabase } = require('./simulationGuard');
const { createOrder, transitionOrder } = require('./orderService');
const { orderView } = require('../routes/customer');

const SIMULATION_KEY = 'ai-sales-synthetic-v1';
const TARGETS = Object.freeze({ Margherita: 36, Classic: 42, 'Limonade maison': 48, Tiramisu: 30 });
const STATUSES = ['confirmed', 'preparing', 'ready', 'delivered'];

function isoDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Date de simulation invalide.');
  return date;
}

function buildPlan(now = new Date()) {
  const today = isoDate(now);
  return Array.from({ length: 16 }, (_, index) => {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() - Math.floor(index * 29 / 15));
    day.setUTCHours(12, 0, 0, 0);
    return {
      key: `${SIMULATION_KEY}-${String(index + 1).padStart(2, '0')}`,
      at: day.toISOString(),
      lines: {
        Margherita: index < 4 ? 3 : 2,
        Classic: index < 10 ? 3 : 2,
        'Limonade maison': 3,
        Tiramisu: index < 14 ? 2 : 1,
      },
    };
  });
}

function validatePlan(plan, now = new Date()) {
  if (!Array.isArray(plan) || plan.length !== 16) throw new Error('Le plan doit contenir exactement 16 commandes.');
  const itemRows = db.prepare(`SELECT i.id,i.name,i.available,s.quantity,s.reserved FROM items i
    LEFT JOIN stock s ON s.item_id=i.id WHERE i.name IN (?,?,?,?)`).all(...Object.keys(TARGETS));
  const byName = new Map(itemRows.map((row) => [row.name, row]));
  if (byName.size !== 4 || Object.keys(TARGETS).some((name) => !byName.has(name))) throw new Error('Un ou plusieurs articles cibles sont absents.');
  const totals = Object.fromEntries(Object.keys(TARGETS).map((name) => [name, 0]));
  const ids = new Map();
  for (const [name, item] of byName) {
    if (!item.available || item.quantity == null || item.reserved == null) throw new Error(`Article indisponible ou stock non configuré : ${name}.`);
    ids.set(name, item.id);
  }
  for (const [index, order] of plan.entries()) {
    if (!order.at || !Number.isFinite(Date.parse(order.at)) || new Date(order.at).toISOString() !== order.at) throw new Error(`Date invalide pour la commande ${index + 1}.`);
    const day = order.at.slice(0, 10);
    const today = new Date(now); today.setUTCHours(0, 0, 0, 0);
    const earliest = new Date(today); earliest.setUTCDate(earliest.getUTCDate() - 29);
    if (day < earliest.toISOString().slice(0, 10) || day > today.toISOString().slice(0, 10)) throw new Error(`La date de la commande ${index + 1} est hors des 30 derniers jours.`);
    if (Object.keys(order.lines).length !== 4) throw new Error(`La commande ${index + 1} doit contenir les quatre articles cibles.`);
    for (const name of Object.keys(TARGETS)) {
      const qty = order.lines[name];
      if (!Number.isInteger(qty) || qty < 1 || qty > 3) throw new Error(`Quantité invalide (${name}) à la commande ${index + 1}.`);
      totals[name] += qty;
    }
  }
  const customer = db.prepare("SELECT id FROM users WHERE role='customer' ORDER BY id LIMIT 1").get();
  if (!customer) throw new Error('Aucun compte client disponible pour la simulation.');
  const cartLines = db.prepare('SELECT COUNT(*) AS n FROM cart_lines WHERE user_id=?').get(customer.id).n;
  const promo = db.prepare('SELECT promo_code FROM carts WHERE user_id=?').get(customer.id)?.promo_code;
  if (cartLines || promo) throw new Error('Le panier du compte client choisi doit être vide et sans promotion. Aucune donnée existante ne sera remplacée.');
  for (const [name, target] of Object.entries(TARGETS)) if (totals[name] !== target) throw new Error(`Total incorrect pour ${name}: ${totals[name]} au lieu de ${target}.`);
  const shortages = Object.entries(TARGETS).flatMap(([name, needed]) => {
    const item = byName.get(name); const available = item.quantity - item.reserved;
    return available < needed ? [{ name, needed, available }] : [];
  });
  if (shortages.length) throw new Error(`Stock insuffisant pour le plan complet : ${shortages.map((x) => `${x.name} (${x.available}/${x.needed})`).join(', ')}. Stocks inchangés; simulation arrêtée.`);
  const start = Date.parse(plan[0].at); const end = Date.parse(plan[plan.length - 1].at);
  const span = Math.abs(start - end) / 86400000;
  if (span < 29 || span > 30) throw new Error('Les dates ne couvrent pas les 30 derniers jours attendus.');
  const prior = db.prepare("SELECT COUNT(*) AS n FROM orders WHERE note LIKE ?").get(`${SIMULATION_KEY}-%`).n;
  if (prior) throw new Error(`Une simulation de ce type existe déjà (${prior} commande(s)); aucune nouvelle commande créée.`);
  return { totals, itemIds: Object.fromEntries(ids) };
}

function createCoherentBackup(database, databasePath, now = new Date(), root) {
  const approved = assertTestDatabase({ DB_FILE: databasePath }, root);
  if (path.resolve(databasePath) !== approved) throw new Error('Sauvegarde refusée : cible de base non autorisée.');
  const dir = path.dirname(databasePath);
  const stamp = now.toISOString().replace(/[:.]/g, '-');
  const destination = path.join(dir, `mon-resto-test.pre-simulation-${stamp}.db`);
  if (fs.existsSync(destination)) throw new Error('La sauvegarde cible existe déjà; aucune écriture effectuée.');
  database.exec(`VACUUM INTO '${destination.replace(/'/g, "''")}'`);
  return destination;
}

function runPlan(plan, checked) {
  checked = validatePlan(plan);
  if (db.prepare('SELECT 1 FROM orders WHERE note LIKE ? LIMIT 1').get(`${SIMULATION_KEY}-%`)) throw new Error('Une simulation existe déjà.');
  const customer = db.prepare("SELECT id FROM users WHERE role='customer' ORDER BY id LIMIT 1").get();
  if (!customer) throw new Error('Aucun compte client disponible pour la simulation.');
  const addCart = db.prepare('INSERT INTO carts(user_id,promo_code) VALUES(?,NULL) ON CONFLICT(user_id) DO UPDATE SET promo_code=NULL');
  const addLine = db.prepare('INSERT INTO cart_lines(user_id,item_id,menu_id,qty) VALUES(?,?,NULL,?)');
  const orderIds = [];
  for (const [index, order] of plan.entries()) {
    addCart.run(customer.id);
    for (const [name, qty] of Object.entries(order.lines)) addLine.run(customer.id, checked.itemIds[name], qty);
    const created = createOrder({ userId: customer.id, body: { order_type: 'pickup', payment_method: 'cash', note: order.key }, at: order.at, role: 'system' });
    for (let step = 0; step < STATUSES.length; step += 1) {
      const eventTime = new Date(Date.parse(order.at) + (step + 1) * 1000).toISOString();
      transitionOrder({ orderId: created.id, to: STATUSES[step], actor: { role: 'system', description: `Simulation ${SIMULATION_KEY}` }, at: eventTime });
    }
    orderIds.push(created.id);
  }
  const observed = db.prepare(`SELECT ol.label,SUM(ol.qty) AS quantity FROM order_lines ol JOIN orders o ON o.id=ol.order_id
    WHERE o.note LIKE ? GROUP BY ol.label`).all(`${SIMULATION_KEY}-%`);
  const quantities = Object.fromEntries(observed.map((row) => [row.label, row.quantity]));
  for (const [name, target] of Object.entries(TARGETS)) if (quantities[name] !== target) throw new Error(`Vérification des ventes échouée pour ${name}.`);
  const invalidLine = db.prepare(`SELECT COUNT(*) AS n FROM order_lines ol JOIN orders o ON o.id=ol.order_id WHERE o.note LIKE ? AND (ol.qty<1 OR ol.qty>3)`).get(`${SIMULATION_KEY}-%`).n;
  if (invalidLine) throw new Error('Une commande dépasse la limite de quantité par article.');
  const invalidOrders = db.prepare("SELECT COUNT(*) AS n FROM orders WHERE note LIKE ? AND (status!='delivered' OR payment_status!='paid' OR order_type!='pickup' OR payment_method!='cash')").get(`${SIMULATION_KEY}-%`).n;
  if (invalidOrders !== 0 || orderIds.length !== 16) throw new Error('Vérification finale du statut ou du nombre de commandes échouée.');
  return { orders: orderIds.map((id) => orderView(id)), quantities, count: orderIds.length };
}

module.exports = { SIMULATION_KEY, TARGETS, buildPlan, validatePlan, createCoherentBackup, runPlan };
