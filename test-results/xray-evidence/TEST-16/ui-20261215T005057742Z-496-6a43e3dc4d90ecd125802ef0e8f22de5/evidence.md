# TEST-16 — preuves d’exécution

- Statut du run isolé : **PASS**
- Durée : 10970 ms
- Collecte UTC : 2026-12-15T00:51:08.721Z
- Assertions : Soumission checkout refusée lorsque le panier est devenu vide.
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
- Inspection 2 : {"orders":0,"payments":0} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-checkout-panier-vide-message-refus.png](screenshots/xray-screenshot-checkout-panier-vide-message-refus.png)

## Note de traçabilité

Soumission checkout refusée lorsque le panier est devenu vide.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
