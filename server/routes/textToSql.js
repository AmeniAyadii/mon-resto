const router = require('express').Router();
const { generateSql } = require('../lib/textToSql/llm');
const { validateCandidate } = require('../lib/textToSql/policy');
const { queryReadOnly } = require('../lib/textToSql/executor');

const attempts = new Map();
function rateLimit(adminId) {
  const now = Date.now();
  const recent = (attempts.get(adminId) || []).filter((time) => now - time < 60_000);
  if (recent.length >= 10) return false;
  recent.push(now); attempts.set(adminId, recent);
  return true;
}

router.post('/', async (req, res) => {
  if (!rateLimit(req.user.id)) return res.status(429).json({ error: 'Limite de 10 questions par minute atteinte.' });
  const question = req.body?.question;
  if (typeof question !== 'string' || question.trim().length < 5 || question.trim().length > 500) {
    return res.status(400).json({ error: 'La question doit contenir entre 5 et 500 caractères.' });
  }
  try {
    const generated = await generateSql(question.trim());
    const validated = validateCandidate(generated);
    const rows = await queryReadOnly(validated);
    const columns = rows.length ? Object.keys(rows[0]) : validated.columns.filter(Boolean);
    const response = { columns, rows, rowCount: rows.length, generatedSql: validated.sql, provider: generated.provider };
    if (Buffer.byteLength(JSON.stringify(response), 'utf8') > 100_000) return res.status(413).json({ error: 'Résultat trop volumineux.' });
    res.json(response);
  } catch (error) {
    const status = error.status || 502;
    res.status(status).json({ error: error.expose || status === 504 ? error.message : 'Text-to-SQL indisponible ou réponse refusée.' });
  }
});

module.exports = { router };
