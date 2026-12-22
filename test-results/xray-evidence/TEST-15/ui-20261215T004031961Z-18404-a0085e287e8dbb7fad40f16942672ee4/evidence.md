# TEST-15 — preuves d’exécution

- Statut du run isolé : **PASS**
- Durée : 11416 ms
- Collecte UTC : 2026-12-15T00:40:43.393Z
- Assertions : Colonnes de stock administrateur et ajustement du stock vérifiés.
- Isolation SQLite : confirmée
- Serveur arrêté : oui
- Répertoire temporaire supprimé : oui

## Réponses HTTP API observées

- GET /api/config — HTTP 200 (browser)
- GET /api/categories — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- POST /api/auth/login — HTTP 200 (browser)
- GET /api/admin/stock — HTTP 200 (browser)
- GET /api/admin/stock/movements — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/admin/stock — HTTP 200 (page.request)
- PATCH /api/admin/stock/items/1 — HTTP 200 (browser)
- GET /api/admin/stock — HTTP 200 (browser)
- GET /api/admin/stock/movements — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"stock":{"item_id":1,"quantity":18},"movement":{"type":"adjustment","quantity":-2,"note":"Ajustement administrateur"}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png](screenshots/xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png)

## Note de traçabilité

Colonnes de stock administrateur et ajustement du stock vérifiés.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
