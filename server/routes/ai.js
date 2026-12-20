const router = require('express').Router();
const { buildPredictionInputs } = require('../lib/stockRisk');

const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');
let predictionsInFlight = null;

async function requestAi(path, body) {
  const response = await fetch(`${AI_SERVICE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.detail || result?.error || `Réponse HTTP ${response.status} du service IA`);
    error.status = response.status;
    throw error;
  }
  return result;
}

router.post('/predict', async (req, res, next) => {
  try {
    const {
      stock_available, avg_daily_sales, lead_time_days, incoming_quantity,
      is_promotion, season, category,
    } = req.body || {};
    const result = await requestAi('/predict', {
      stock_available, avg_daily_sales, lead_time_days, incoming_quantity,
      is_promotion, season, category,
    });
    res.json(result);
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({ error: 'Le service IA ne répond pas à temps' });
    }
    if (error.cause || error.name === 'TypeError') {
      return res.status(503).json({ error: 'Le service IA est indisponible' });
    }
    if (error.status) return res.status(502).json({ error: 'Le service IA a refusé la demande', details: error.message });
    next(error);
  }
});

async function runPredictions() {
  const analyzedAt = new Date().toISOString();
  const prepared = buildPredictionInputs();
  let predictions = [];
  let failed = [];
  let serviceError = null;

  if (prepared.evaluable.length) {
    try {
      const result = await requestAi('/predict/batch', { items: prepared.evaluable });
      if (!Array.isArray(result?.predictions)) throw new Error('Réponse batch FastAPI invalide');
      const byId = new Map(result.predictions.map((prediction) => [prediction.item_id, prediction]));
      predictions = prepared.evaluable.flatMap((input) => {
        const prediction = byId.get(input.item_id);
        return prediction ? [{
          item_id: input.item_id,
          item_name: input.item_name,
          risk_class: prediction.risk_class,
          risk_label: prediction.risk_label,
          risk_probability: prediction.risk_probability,
          forecast_horizon_days: prediction.forecast_horizon_days,
          input: {
            stock_available: input.stock_available,
            avg_daily_sales: input.avg_daily_sales,
            lead_time_days: input.lead_time_days,
            incoming_quantity: input.incoming_quantity,
            is_promotion: input.is_promotion,
            season: input.season,
            category: input.category,
          },
        }] : [];
      });
      const returnedIds = new Set(predictions.map((prediction) => prediction.item_id));
      failed = prepared.evaluable.filter((input) => !returnedIds.has(input.item_id)).map((input) => ({
        item_id: input.item_id,
        item_name: input.item_name,
        code: 'PREDICTION_MISSING',
        message: 'Le service IA n’a pas retourné de prédiction pour cet article.',
      }));
    } catch (error) {
      serviceError = error.name === 'TimeoutError' || error.name === 'AbortError'
        ? 'Délai dépassé lors de la communication avec le service IA.'
        : `Service IA indisponible ou réponse invalide : ${error.message}`;
      failed = prepared.evaluable.map((input) => ({
        item_id: input.item_id,
        item_name: input.item_name,
        code: 'AI_SERVICE_UNAVAILABLE',
        message: serviceError,
      }));
    }
  }

  const highRiskCount = predictions.filter((prediction) => prediction.risk_class === 1).length;
  return {
    analyzed_at: analyzedAt,
    forecast_horizon_days: 7,
    period_days: prepared.period_days,
    season: prepared.season,
    status: serviceError ? 'service_unavailable' : 'completed',
    service_error: serviceError,
    item_count: prepared.evaluable.length + prepared.non_evaluable.length,
    evaluated_count: predictions.length,
    high_risk_count: highRiskCount,
    low_risk_count: predictions.length - highRiskCount,
    predictions,
    non_evaluable: prepared.non_evaluable,
    failed,
    warnings: prepared.warnings,
  };
}

async function getPredictionsSingleFlight() {
  if (predictionsInFlight) return predictionsInFlight;
  const pending = runPredictions();
  predictionsInFlight = pending;
  try {
    return await pending;
  } finally {
    if (predictionsInFlight === pending) predictionsInFlight = null;
  }
}

router.get('/predictions', async (_req, res, next) => {
  try {
    res.json(await getPredictionsSingleFlight());
  } catch (error) {
    next(error);
  }
});

module.exports = { router, getPredictionsSingleFlight };
