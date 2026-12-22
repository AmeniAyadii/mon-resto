
import numpy as np
import pandas as pd
from pathlib import Path

# 1. Configuration
rng = np.random.default_rng(42)
N = 5000

categories = ["pizza", "burger", "boisson", "dessert", "salade"]
seasons = ["hiver", "printemps", "ete", "automne"]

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

rows = []

# 2. Génération des 5000 situations
for _ in range(N):

    stock = int(rng.integers(5, 151))
    avg_sales = round(float(rng.uniform(1, 20)), 2)
    lead_time = int(rng.integers(1, 11))
    incoming = int(rng.integers(0, 101))
    promotion = int(rng.choice([0, 1], p=[0.75, 0.25]))

    season = str(rng.choice(seasons))
    category = str(rng.choice(categories))

    # 3. Simulation de la demande pendant 7 jours
    current_stock = stock
    risk = 0

    for day in range(1, 8):

        # Livraison au début du jour prévu
        if day == lead_time:
            current_stock += incoming

        daily_mean = (
            avg_sales
            * category_factors[category]
            * season_factors[season]
        )

        if promotion == 1:
            daily_mean *= 1.5

        daily_sales = int(rng.poisson(daily_mean))

        # Si la demande dépasse le stock disponible :
        if daily_sales > current_stock:
            risk = 1
            break

        current_stock -= daily_sales

    # 4. Enregistrement de la situation
    rows.append({
        "stock_available": stock,
        "avg_daily_sales": avg_sales,
        "lead_time_days": lead_time,
        "incoming_quantity": incoming,
        "is_promotion": promotion,
        "season": season,
        "category": category,
        "risk_7_days": risk
    })

# 5. Création du dataset
df = pd.DataFrame(rows)

# 6. Enregistrement CSV
output_path = Path(__file__).resolve().parent / "stock_risk_dataset.csv"
df.to_csv(output_path, index=False)

# 7. Affichage des résultats
print("DATASET GENERE AVEC SUCCES")
print("Nombre de lignes :", len(df))

print("\nRépartition des classes :")
print(df["risk_7_days"].value_counts().sort_index())

print("\nPourcentage des classes :")
print(
    (df["risk_7_days"].value_counts(normalize=True)
     .sort_index() * 100).round(2)
)

print("\nAperçu du dataset :")
print(df.head(10))

print("\nFichier créé :", output_path)
