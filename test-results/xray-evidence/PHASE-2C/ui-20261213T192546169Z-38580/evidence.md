# PHASE-2C — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 8720 ms
- Collecte UTC : 2026-12-13T19:25:54.904Z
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
- GET /api/me — HTTP 200 (browser)
- DELETE /api/cart — HTTP 200 (page.request)
- POST /api/orders — HTTP 400 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":0,"payments":0} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-checkout-panier-vide-message-refus.png](screenshots/xray-screenshot-checkout-panier-vide-message-refus.png)

## Note de traçabilité

Voir les assertions du test et les réponses/snapshots structurés joints.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
