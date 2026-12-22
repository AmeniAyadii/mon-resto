# PHASE-2C — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 8740 ms
- Collecte UTC : 2026-12-13T19:22:11.834Z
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
- POST /api/orders — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/orders/1 — HTTP 200 (browser)
- GET /api/orders/1/history — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"order":{"id":1,"payment_method":"cash","payment_status":"pending"},"payment":{"order_id":1,"method":"cash","status":"pending","amount":1234}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-commande-paiement-cash.png](screenshots/xray-screenshot-commande-paiement-cash.png)

## Note de traçabilité

Voir les assertions du test et les réponses/snapshots structurés joints.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
