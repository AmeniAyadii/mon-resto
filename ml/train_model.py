
import pandas as pd
import joblib

from pathlib import Path

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    confusion_matrix,
    classification_report,
    accuracy_score
)

# 1. Charger le dataset
BASE_DIR = Path(__file__).resolve().parent

df = pd.read_csv(BASE_DIR / "stock_risk_dataset.csv")

# 2. Séparer les variables explicatives et la cible
X = df.drop(columns=["risk_7_days"])
y = df["risk_7_days"]

# 3. Identifier les colonnes
categorical_features = ["season", "category"]

numerical_features = [
    "stock_available",
    "avg_daily_sales",
    "lead_time_days",
    "incoming_quantity",
    "is_promotion"
]

# 4. Prétraitement des variables catégorielles
preprocessor = ColumnTransformer(
    transformers=[
        (
            "categorical",
            OneHotEncoder(handle_unknown="ignore"),
            categorical_features
        ),
        (
            "numerical",
            "passthrough",
            numerical_features
        )
    ]
)

# 5. Diviser les données : 80% entraînement, 20% test
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.20,
    random_state=42,
    stratify=y
)

print("Nombre de données d'entraînement :", len(X_train))
print("Nombre de données de test :", len(X_test))

# 6. Créer le modèle Random Forest
model = Pipeline(
    steps=[
        ("preprocessor", preprocessor),
        (
            "classifier",
            RandomForestClassifier(
                n_estimators=300,
                class_weight="balanced",
                random_state=42
            )
        )
    ]
)

# 7. Entraîner le modèle
print("\nEntraînement du modèle...")

model.fit(X_train, y_train)

print("Entraînement terminé !")

# 8. Effectuer les prédictions
y_pred = model.predict(X_test)

# 9. Évaluer le modèle
print("\n========== RESULTATS ==========")

print("\nAccuracy :")
print(accuracy_score(y_test, y_pred))

print("\nMatrice de confusion :")
print(confusion_matrix(y_test, y_pred))

print("\nRapport de classification :")
print(
    classification_report(
        y_test,
        y_pred,
        target_names=[
            "Pas de risque",
            "Risque de rupture"
        ]
    )
)

# 10. Sauvegarder le modèle
model_path = BASE_DIR / "stock_risk_model.pkl"

joblib.dump(model, model_path)

print("\nModèle sauvegardé :", model_path)
