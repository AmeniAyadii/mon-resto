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

function sanitizeLogMessage(msg) {
  return String(msg || '')
    .replace(/sk-[A-Za-z0-9_\-*]+/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [REDACTED]');
}

function isRecoverableValidationError(error) {
  if (!error || error.status !== 400 || !error.expose) return false;
  const msg = String(error.message || '');
  // Never auto-repair security violations (write/DDL/multiple statements/recursive CTE/wildcard)
  if (/Opération SQL interdite|Une seule instruction SELECT|WITH RECURSIVE|Colonnes génériques|Construction SELECT interdite|Seul UNION ALL/i.test(msg)) {
    return false;
  }
  return /Colonne non autorisée|Colonne ambiguë|Table non autorisée|paramètres nommés|placeholders SQL|Paramètre SQL manquant|LIMIT|jointure|Alias SQL dupliqué/i.test(msg);
}

async function runTextToSqlPipeline(question, { env = process.env, generate = generateSql, validate = validateCandidate, execute = queryReadOnly } = {}) {
  const providerName = (env.TEXT_TO_SQL_PROVIDER || 'openai').toLowerCase();
  const modelName = providerName === 'ollama'
    ? (env.OLLAMA_MODEL || 'qwen2.5-coder:3b')
    : (env.TEXT_TO_SQL_MODEL || 'gpt-4.1-mini');
  console.info(`[Text-to-SQL] Provider: ${providerName}`);
  if (providerName === 'openai' || providerName === 'ollama') console.info(`[Text-to-SQL] Model: ${modelName}`);

  console.info('[Text-to-SQL] API request started');
  let generated = await generate(question, { env });
  console.info('[Text-to-SQL] API response received');

  console.info('[Text-to-SQL] SQL validation started');
  let validated;
  try {
    validated = validate(generated);
  } catch (validationErr) {
    if (providerName !== 'ollama' || !isRecoverableValidationError(validationErr)) {
      throw validationErr;
    }
    console.warn(`[Text-to-SQL] Recoverable AST error, auto-repair 1/1: ${sanitizeLogMessage(validationErr.message)}`);
    generated = await generate(question, {
      env,
      repairContext: {
        previousSql: generated.sql,
        previousParameters: generated.parameters,
        validationError: validationErr.message,
      },
    });
    console.info('[Text-to-SQL] Auto-repair response received');
    console.info('[Text-to-SQL] SQL validation started (attempt 2/2)');
    validated = validate(generated);
  }

  console.info('[Text-to-SQL] SQL execution started');
  const rows = await execute(validated);
  const columns = rows.length ? Object.keys(rows[0]) : validated.columns.filter(Boolean);
  const response = { columns, rows, rowCount: rows.length, generatedSql: validated.sql, provider: generated.provider };
  if (Buffer.byteLength(JSON.stringify(response), 'utf8') > 100_000) {
    const err = new Error('Résultat trop volumineux.');
    err.status = 413;
    err.expose = true;
    throw err;
  }
  console.info('[Text-to-SQL] Request completed');
  return response;
}

router.post('/', async (req, res) => {
  if (!rateLimit(req.user.id)) return res.status(429).json({ error: 'Limite de 10 questions par minute atteinte.' });
  const question = req.body?.question;
  if (typeof question !== 'string' || question.trim().length < 5 || question.trim().length > 500) {
    return res.status(400).json({ error: 'La question doit contenir entre 5 et 500 caractères.' });
  }
  try {
    const response = await runTextToSqlPipeline(question.trim());
    res.json(response);
  } catch (error) {
    const upstreamStatus = error.status || 'unknown';
    const errorType = error.code || error.type || error.name || 'Error';
    console.error(`[Text-to-SQL] Error (upstream=${upstreamStatus}, type=${errorType}): ${sanitizeLogMessage(error.message)}`);
    // Never forward upstream auth errors (401/403) as Mon-Resto session errors
    const isExposedAppError = Boolean(error.expose) && error.status !== 401 && error.status !== 403;
    const status = isExposedAppError || error.status === 504 ? (error.status || 502) : 502;
    res.status(status).json({ error: isExposedAppError || status === 504 ? error.message : 'Text-to-SQL indisponible ou réponse refusée.' });
  }
});

module.exports = { router, isRecoverableValidationError, runTextToSqlPipeline };
