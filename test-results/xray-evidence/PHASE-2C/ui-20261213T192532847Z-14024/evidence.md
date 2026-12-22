# PHASE-2C — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 8728 ms
- Collecte UTC : 2026-12-13T19:25:41.591Z
- Assertions : undefined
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

- Inspection 1 : {"type":"adjustment","quantity":-2,"note":"Ajustement administrateur"} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png](screenshots/xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png)

## Note de traçabilité

Voir les assertions du test et les réponses/snapshots structurés joints.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
