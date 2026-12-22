# TEST-11 — preuves d’exécution

- Statut du run isolé : **PASS**
- Durée : 5575 ms
- Collecte UTC : 2026-12-14T22:36:55.075Z
- Assertions : Refus atomique d’une commande multi-articles lorsque le stock d’un article est insuffisant.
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
- POST /api/cart/lines — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (page.request)
- POST /api/auth/login — HTTP 200 (page.request)
- PATCH /api/admin/stock/items/2 — HTTP 200 (page.request)
- POST /api/orders — HTTP 409 (page.request)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":0,"payments":0,"reservations":[],"movements":[{"item_id":2,"order_id":null,"payment_id":null,"type":"adjustment","quantity":-20}],"stock":[{"item_id":1,"quantity":20,"reserved":0},{"item_id":2,"quantity":0,"reserved":0}]} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orders":0,"payments":0,"reservations":[],"movements":[{"item_id":2,"order_id":null,"payment_id":null,"type":"adjustment","quantity":-20}],"stock":[{"item_id":1,"quantity":20,"reserved":0},{"item_id":2,"quantity":0,"reserved":0}]} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-panier-multi-lignes-refuse-atomique.png](screenshots/xray-screenshot-panier-multi-lignes-refuse-atomique.png)

## Note de traçabilité

Refus atomique d’un panier multi-articles lorsque le stock d’un article est insuffisant.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
