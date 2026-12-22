# TEST-06 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 5455 ms
- Collecte UTC : 2026-12-13T13:45:11.806Z
- Assertions : Carte refusée, message de reprise, panier conservé et absence de consommation.
- Isolation SQLite : confirmée
- Serveur arrêté : oui
- Répertoire temporaire supprimé : oui

## Réponses HTTP API observées

- GET /api/config — HTTP 200 (browser)
- GET /api/categories — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- GET /api/items — HTTP 200 (page.request)
- GET /api/config — HTTP 200 (page.request)
- POST /api/auth/register — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/favorites — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- POST /api/cart/lines — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/me — HTTP 200 (browser)
- POST /api/orders — HTTP 402 (browser)
- GET /api/cart — HTTP 200 (page.request)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orderCount":0,"paymentCount":0,"stock":{"quantity":2,"reserved":0},"reservationCount":0,"movementCount":0} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orderCount":0,"paymentCount":0,"stock":{"quantity":2,"reserved":0},"reservationCount":0,"movementCount":0,"consumptionCount":0} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-paiement-refuse-reessai.png](screenshots/xray-screenshot-paiement-refuse-reessai.png)

## Note de traçabilité

Le refus POST /api/orders (HTTP 402) et les snapshots d’absence de commande/paiement et de stock inchangé sont archivés.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
