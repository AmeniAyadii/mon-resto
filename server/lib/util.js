class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (m) => new HttpError(400, m);
const notFound = (m = 'Ressource introuvable') => new HttpError(404, m);

function reqString(v, name, { min = 1, max = 200 } = {}) {
  if (typeof v !== 'string') throw bad(`${name} est requis`);
  const s = v.trim();
  if (s.length < min || s.length > max) throw bad(`${name} invalide (${min} à ${max} caractères)`);
  return s;
}
function optString(v, name, max = 500) {
  if (v == null || v === '') return null;
  return reqString(v, name, { min: 1, max });
}
function reqInt(v, name, { min = 0, max = 1_000_000_000 } = {}) {
  let n;
  if (typeof v === 'number') n = v;
  else if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) n = Number(v.trim());
  else throw bad(`${name} invalide`);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw bad(`${name} invalide`);
  return n;
}
const flag = (v) => (v ? 1 : 0);

module.exports = { HttpError, bad, notFound, reqString, optString, reqInt, flag };
