# TEST-04 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 10377 ms
- Collecte UTC : 2026-12-13T13:44:56.952Z
- Assertions : Stock dépassé refusé, aucune commande/paiement, stock et panier cohérents.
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
- POST /api/auth/register — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/favorites — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- POST /api/cart/lines — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- PATCH /api/cart/lines/1 — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- PATCH /api/cart/lines/1 — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/me — HTTP 200 (browser)
- POST /api/orders — HTTP 409 (browser)
- GET /api/cart — HTTP 200 (page.request)
- GET /api/cart — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":0,"payments":0,"stock":{"quantity":2,"reserved":0}} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orders":0,"payments":0,"stock":{"quantity":2,"reserved":0}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-commande-refusee-stock-insuffisant.png](screenshots/xray-screenshot-commande-refusee-stock-insuffisant.png)

## Note de traçabilité

Le refus de POST /api/orders (HTTP 409) est archivé. Les snapshots avant/après montrent les comptes commandes/paiements et le stock quantity/reserved vérifiés.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
