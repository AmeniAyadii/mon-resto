const { db } = require('./db');
const { HttpError, reqInt } = require('./util');

const ROLES = new Set(['customer', 'admin', 'system']);

/** Caller must include this write in the same transaction as the order change. */
function record(orderId, oldStatus, newStatus, actor = {}) {
  const id = reqInt(orderId, 'Commande', { min: 1 });
  if (oldStatus !== null && (typeof oldStatus !== 'string' || !oldStatus.trim())) {
    throw new HttpError(400, 'Ancien statut invalide');
  }
  if (typeof newStatus !== 'string' || !newStatus.trim() || newStatus.length > 50) {
    throw new HttpError(400, 'Nouveau statut invalide');
  }
  const role = actor.role || 'system';
  if (!ROLES.has(role)) throw new HttpError(400, 'Rôle de l’acteur invalide');
  const actorId = actor.userId == null ? null : reqInt(actor.userId, 'Acteur', { min: 1 });
  const description = actor.description == null ? null : String(actor.description).slice(0, 500);
  const at = actor.at == null ? null : actor.at;

  const current = db.prepare('SELECT status FROM orders WHERE id=?').get(id);
  if (!current || current.status !== newStatus) {
    throw new HttpError(409, 'Le statut enregistré ne correspond pas à la commande');
  }
  const result = db.prepare(`
    INSERT OR IGNORE INTO order_status_history
      (order_id,old_status,new_status,actor_user_id,actor_role,description,created_at)
    VALUES (?,?,?,?,?,?,COALESCE(?,strftime('%Y-%m-%dT%H:%M:%fZ','now')))`).run(id, oldStatus, newStatus, actorId, role, description, at);
  return result.changes === 1;
}

function getForOrder(orderId) {
  const id = reqInt(orderId, 'Commande', { min: 1 });
  return db.prepare(`
    SELECT h.id,h.order_id,h.old_status,h.new_status,h.actor_user_id,
           h.actor_role,h.description,h.created_at,u.name AS actor_name
    FROM order_status_history h
    LEFT JOIN users u ON u.id=h.actor_user_id
    WHERE h.order_id=? ORDER BY h.created_at,h.id`).all(id);
}

module.exports = { record, getForOrder };
