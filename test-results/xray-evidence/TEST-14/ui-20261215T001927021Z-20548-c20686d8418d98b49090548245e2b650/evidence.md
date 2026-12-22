# TEST-14 — preuves d’exécution

- Statut du run isolé : **PASS**
- Durée : 20458 ms
- Collecte UTC : 2026-12-15T00:19:47.507Z
- Assertions : Pickup choisi, persisté et affiché au détail de la commande.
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
- POST /api/orders — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/orders/1 — HTTP 200 (browser)
- GET /api/orders/1/history — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"order":{"order_type":"pickup","payment_method":"cash","payment_status":"pending","delivery_fee":0,"total":1234},"payment":{"order_id":1,"method":"cash","status":"pending","amount":1234}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-commande-pickup-detail.png](screenshots/xray-screenshot-commande-pickup-detail.png)

## Note de traçabilité

Pickup choisi, persisté et affiché au détail de la commande.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
