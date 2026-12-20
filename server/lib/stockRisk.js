const { db } = require('./db');

const CATEGORY_MAP = new Map([
  ['pizzas', 'pizza'],
  ['burgers', 'burger'],
  ['boissons', 'boisson'],
  ['desserts', 'dessert'],
]);
const MODEL_RANGES = {
  stock_available: [5, 150],
  avg_daily_sales: [1, 20],
  lead_time_days: [1, 10],
  incoming_quantity: [0, 100],
};

function currentSeason(now = new Date()) {
  const month = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Tunis', month: 'numeric' })
    .formatToParts(now).find((part) => part.type === 'month').value);
  if (month === 12 || month <= 2) return 'hiver';
  if (month <= 5) return 'printemps';
  if (month <= 8) return 'ete';
  return 'automne';
}

function tunisDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type) => parts.find((value) => value.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

function daysUntilTunisDate(date, now = new Date()) {
  const start = tunisDate(now).split('-').map(Number);
  const end = date.split('-').map(Number);
  return Math.round((Date.UTC(end[0], end[1] - 1, end[2]) - Date.UTC(start[0], start[1] - 1, start[2])) / 86400000);
}

function buildPredictionInputs({ now = new Date() } = {}) {
  const sales = db.prepare(`
    SELECT sold.item_id, SUM(sold.quantity) AS units
    FROM (
      SELECT ol.item_id, ol.qty AS quantity
      FROM order_lines ol JOIN orders o ON o.id=ol.order_id
      WHERE ol.item_id IS NOT NULL AND o.status='delivered' AND o.payment_status='paid'
        AND date(o.created_at) BETWEEN date('now','-29 days') AND date('now')
      UNION ALL
      SELECT olc.item_id, olc.quantity
      FROM order_line_components olc
      JOIN order_lines ol ON ol.id=olc.order_line_id
      JOIN orders o ON o.id=ol.order_id
      WHERE o.status='delivered' AND o.payment_status='paid'
        AND date(o.created_at) BETWEEN date('now','-29 days') AND date('now')
    ) sold GROUP BY sold.item_id
  `).all();
  const unitsByItem = new Map(sales.map((row) => [row.item_id, row.units]));
  const missingMenuSnapshots = db.prepare(`
    SELECT COUNT(*) AS n FROM order_lines ol JOIN orders o ON o.id=ol.order_id
    WHERE ol.menu_id IS NOT NULL AND o.status='delivered' AND o.payment_status='paid'
      AND date(o.created_at) BETWEEN date('now','-29 days') AND date('now')
      AND NOT EXISTS (SELECT 1 FROM order_line_components olc WHERE olc.order_line_id=ol.id)
  `).get().n;
  const rows = db.prepare(`
    SELECT i.id AS item_id,i.name AS item_name,c.name AS category_name,
      s.quantity-s.reserved AS stock_available,
      ss.lead_time_days,ss.is_promotion,
      COALESCE((SELECT SUM(so.quantity) FROM supplier_orders so
        WHERE so.item_id=i.id AND so.status='ordered'),0) AS incoming_quantity
      ,(SELECT COUNT(*) FROM supplier_orders so WHERE so.item_id=i.id AND so.status='ordered') AS incoming_order_count
      ,(SELECT COUNT(DISTINCT COALESCE(so.expected_at,'__NO_DATE__')) FROM supplier_orders so
        WHERE so.item_id=i.id AND so.status='ordered') AS incoming_schedule_count
      ,(SELECT MIN(so.expected_at) FROM supplier_orders so WHERE so.item_id=i.id AND so.status='ordered') AS incoming_expected_at
    FROM items i JOIN categories c ON c.id=i.category_id
    LEFT JOIN stock s ON s.item_id=i.id
    LEFT JOIN item_supply_settings ss ON ss.item_id=i.id
    ORDER BY i.name,i.id
  `).all();
  const season = currentSeason(now);
  const evaluable = [];
  const non_evaluable = [];
  const warnings = [];

  for (const row of rows) {
    const reasons = [];
    const category = CATEGORY_MAP.get(String(row.category_name).trim().toLocaleLowerCase('fr-FR'));
    const units = unitsByItem.get(row.item_id) || 0;
    const avgDailySales = units / 30;
    let modelLeadTime = row.lead_time_days;
    if (row.incoming_order_count > 0 && row.incoming_schedule_count > 1) {
      reasons.push({ code: 'INCOMING_SCHEDULES_UNREPRESENTABLE', message: 'Plusieurs dates de réception fournisseur sont attendues ; le modèle ne représente qu’une seule date de livraison.' });
    } else if (row.incoming_expected_at) {
      const daysToReceipt = daysUntilTunisDate(row.incoming_expected_at, now);
      if (daysToReceipt < 1) {
        reasons.push({ code: 'INCOMING_ETA_NOT_FUTURE', message: 'La date de réception attendue est aujourd’hui ou passée ; le délai réel restant est inconnu.' });
      } else {
        modelLeadTime = daysToReceipt;
      }
    }
    if (row.stock_available == null) reasons.push({ code: 'STOCK_UNAVAILABLE', message: 'Stock physique ou réservations introuvables.' });
    if (units <= 0) reasons.push({ code: 'NO_SALES_IN_30_DAYS', message: 'Aucune vente livrée et payée observée sur les 30 derniers jours.' });
    if (modelLeadTime == null) reasons.push({ code: 'LEAD_TIME_MISSING', message: 'Délai fournisseur non renseigné.' });
    if (row.is_promotion == null) reasons.push({ code: 'PROMOTION_UNKNOWN', message: 'État de promotion non renseigné.' });
    if (!category) reasons.push({ code: 'CATEGORY_UNMAPPED', message: `La catégorie « ${row.category_name} » ne possède pas de correspondance explicite pour le modèle.` });
    if (missingMenuSnapshots > 0) reasons.push({ code: 'LEGACY_MENU_SALES_UNATTRIBUTABLE', message: 'Des ventes de menus finalisées sans instantané empêchent une attribution fiable des ventes par article.' });
    if (reasons.length) {
      non_evaluable.push({ item_id: row.item_id, item_name: row.item_name, category: row.category_name, reasons });
      continue;
    }

    const input = {
      item_id: row.item_id,
      item_name: row.item_name,
      stock_available: row.stock_available,
      avg_daily_sales: Number(avgDailySales.toFixed(4)),
      lead_time_days: modelLeadTime,
      incoming_quantity: row.incoming_quantity,
      is_promotion: row.is_promotion,
      season,
      category,
    };
    const outOfTrainingRange = Object.entries(MODEL_RANGES).flatMap(([key, [min, max]]) =>
      input[key] < min || input[key] > max ? [{ field: key, value: input[key], trained_min: min, trained_max: max }] : []);
    if (outOfTrainingRange.length) warnings.push({
      item_id: row.item_id,
      item_name: row.item_name,
      code: 'OUTSIDE_TRAINING_RANGE',
      message: 'Au moins une valeur est hors de la plage observée dans le dataset synthétique d’entraînement.',
      fields: outOfTrainingRange,
    });
    if (row.incoming_expected_at && row.lead_time_days != null && modelLeadTime !== row.lead_time_days) warnings.push({
      item_id: row.item_id,
      item_name: row.item_name,
      code: 'EXPECTED_DATE_USED_AS_LEAD_TIME',
      message: `La prévision utilise le délai réel de ${modelLeadTime} jour(s) jusqu’à la réception attendue au lieu du délai habituel (${row.lead_time_days} jours).`,
      fields: [],
    });
    evaluable.push(input);
  }

  return { evaluable, non_evaluable, warnings, season, period_days: 30, missing_menu_snapshots: missingMenuSnapshots };
}

module.exports = { buildPredictionInputs, currentSeason, CATEGORY_MAP, MODEL_RANGES };
