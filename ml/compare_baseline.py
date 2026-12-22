
import pandas as pd

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    classification_report
)

BASE_DIR = Path(__file__).resolve().parent
df = pd.read_csv(BASE_DIR / "stock_risk_dataset.csv")

X = df.drop(columns=["risk_7_days"])
y = df["risk_7_days"]

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

category_factors = {
    "pizza": 1.15,
    "burger": 1.10,
    "boisson": 1.20,
    "dessert": 0.85,
    "salade": 0.90
}

season_factors = {
    "hiver": 0.90,
    "printemps": 1.00,
    "ete": 1.20,
    "automne": 1.00
}

predictions = []

for _, row in X_test.iterrows():

    daily_demand = (
        row["avg_daily_sales"]
        * category_factors[row["category"]]
        * season_factors[row["season"]]
    )

    if row["is_promotion"] == 1:
        daily_demand *= 1.5

    # Nombre de jours avant وصول التوصيل
    days_before_delivery = min(
        row["lead_time_days"] - 1,
        7
    )

    # Demande prévue avant la livraison
    demand_before = daily_demand * days_before_delivery

    # Stock estimé au moment de la livraison
    stock_at_delivery = row["stock_available"] - demand_before

    if row["lead_time_days"] <= 7:

        stock_after_delivery = (
            stock_at_delivery + row["incoming_quantity"]
        )

        days_after_delivery = 7 - days_before_delivery
        demand_after = daily_demand * days_after_delivery

        risk = int(
            stock_at_delivery < 0
            or stock_after_delivery < demand_after
        )

    else:
        # Aucune livraison pendant les 7 jours
        risk = int(
            row["stock_available"] < daily_demand * 7
        )

    predictions.append(risk)

print("========== REGLE DE SEUIL AMELIOREE ==========")

print("\nAccuracy :")
print(accuracy_score(y_test, predictions))

print("\nMatrice de confusion :")
print(confusion_matrix(y_test, predictions))

print("\nRapport de classification :")
print(
    classification_report(
        y_test,
        predictions,
        target_names=["Pas de risque", "Risque de rupture"]
    )
)
