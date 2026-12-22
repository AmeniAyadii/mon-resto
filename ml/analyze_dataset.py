
import pandas as pd
from pathlib import Path

# Charger le dataset
path = Path(__file__).resolve().parent / "stock_risk_dataset.csv"
df = pd.read_csv(path)

print("========== DATASET INFORMATION ==========")

# Dimensions
print("\nDimensions :", df.shape)

# Types des colonnes
print("\nTypes des colonnes :")
print(df.dtypes)

# Valeurs manquantes
print("\nValeurs manquantes :")
print(df.isnull().sum())

# Doublons
print("\nNombre de doublons :", df.duplicated().sum())

# Statistiques descriptives
print("\nStatistiques descriptives :")
print(df.describe())

# Répartition des classes
print("\nRépartition des classes :")
print(df["risk_7_days"].value_counts())

# Vérification des valeurs de la cible
print("\nValeurs possibles de la cible :")
print(df["risk_7_days"].unique())

print("\n========== ANALYSE TERMINEE ==========")
