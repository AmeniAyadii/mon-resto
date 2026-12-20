
from pathlib import Path

import joblib

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


# ==========================================
# 1. INITIALISATION DE L'API
# ==========================================

app = FastAPI(
    title="Mon-Resto AI Service",
    description="Service de prédiction du risque de rupture de stock",
    version="1.1.0"
)


# ==========================================
# 2. CHARGEMENT DU MODELE ML
# ==========================================

BASE_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = BASE_DIR / "ml" / "stock_risk_model.pkl"

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"Modèle introuvable : {MODEL_PATH}"
    )

model = joblib.load(MODEL_PATH)

print("Modèle Random Forest chargé avec succès !")


# ==========================================
# 3. STRUCTURE DES DONNEES RECUES
# ==========================================

class StockInput(BaseModel):

    stock_available: int = Field(ge=0)

    avg_daily_sales: float = Field(gt=0)

    lead_time_days: int = Field(ge=1)

    incoming_quantity: int = Field(ge=0)

    is_promotion: int = Field(ge=0, le=1)

    season: str

    category: str


class StockBatchItem(StockInput):
    item_id: int = Field(gt=0)
    item_name: str = Field(min_length=1, max_length=200)


class StockBatchInput(BaseModel):
    items: list[StockBatchItem]


# ==========================================
# 4. ROUTE DE VERIFICATION
# ==========================================

@app.get("/health")
def health():

    return {
        "status": "ok",
        "service": "Mon-Resto AI",
        "model_loaded": True
    }


# ==========================================
# 5. ROUTE DE PREDICTION
# ==========================================

@app.post("/predict")
def predict_stock_risk(data: StockInput):

    try:

        # Transformer les données en DataFrame
        import pandas as pd

        input_data = pd.DataFrame([{
            "stock_available": data.stock_available,
            "avg_daily_sales": data.avg_daily_sales,
            "lead_time_days": data.lead_time_days,
            "incoming_quantity": data.incoming_quantity,
            "is_promotion": data.is_promotion,
            "season": data.season,
            "category": data.category
        }])

        # Prédiction de la classe
        prediction = int(model.predict(input_data)[0])

        # Probabilité de risque
        probabilities = model.predict_proba(input_data)[0]

        risk_index = list(model.classes_).index(1)

        risk_probability = float(probabilities[risk_index])

        # Préparer le résultat
        return {
            "risk_class": prediction,
            "risk_label": (
                "HIGH_RISK" if prediction == 1
                else "LOW_RISK"
            ),
            "risk_probability": round(risk_probability, 4),
            "forecast_horizon_days": 7
        }

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=str(error)
        )


@app.post("/predict/batch")
def predict_stock_risk_batch(data: StockBatchInput):
    try:
        import pandas as pd

        if not 1 <= len(data.items) <= 500:
            raise HTTPException(status_code=422, detail="Le batch doit contenir entre 1 et 500 articles")
        records = []
        for item in data.items:
            dump = getattr(item, "model_dump", None)
            record = dump() if dump else item.dict()
            record.pop("item_id", None)
            record.pop("item_name", None)
            records.append(record)
        input_data = pd.DataFrame(records)
        predictions = model.predict(input_data)
        probabilities = model.predict_proba(input_data)
        classes = list(model.classes_)
        if 1 not in classes:
            raise ValueError("La classe de risque 1 est absente du modèle")
        risk_index = classes.index(1)

        return {
            "predictions": [
                {
                    "item_id": item.item_id,
                    "item_name": item.item_name,
                    "risk_class": int(prediction),
                    "risk_label": "HIGH_RISK" if int(prediction) == 1 else "LOW_RISK",
                    "risk_probability": round(float(probabilities[index][risk_index]), 4),
                    "forecast_horizon_days": 7,
                }
                for index, (item, prediction) in enumerate(zip(data.items, predictions))
            ]
        }
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


# ==========================================
# 6. ROUTE DES METRIQUES
# ==========================================

@app.get("/model/metrics")
def model_metrics():

    return {
        "model": "RandomForestClassifier",
        "accuracy": 0.922,
        "precision_risk": 0.90,
        "recall_risk": 0.91,
        "f1_score_risk": 0.90,
        "test_samples": 1000,
        "note": "Résultats obtenus sur le dataset synthétique."
    }
