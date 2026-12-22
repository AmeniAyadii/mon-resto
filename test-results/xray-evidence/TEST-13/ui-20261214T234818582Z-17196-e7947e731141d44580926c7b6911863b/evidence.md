# TEST-13 — preuves d’exécution

- Statut du run isolé : **PASS**
- Durée : 18876 ms
- Collecte UTC : 2026-12-14T23:48:37.482Z
- Assertions : Livraison et adresse persistées, frais calculés et adresse obligatoire vérifiée.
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
- GET /api/config — HTTP 200 (page.request)
- GET /api/cart — HTTP 200 (browser)
- GET /api/me — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/items — HTTP 200 (page.request)
- POST /api/orders — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/orders/1 — HTTP 200 (browser)
- GET /api/orders/1/history — HTTP 200 (browser)
- POST /api/auth/register — HTTP 201 (page.request)
- POST /api/cart/lines — HTTP 201 (page.request)
- POST /api/orders — HTTP 400 (page.request)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"order":{"id":1,"order_type":"delivery","delivery_fee":300,"payment_method":"cash","payment_status":"pending","total":1534},"payment":{"order_id":1,"method":"cash","status":"pending","amount":1534}} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orders":1,"payments":1} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-commande-livraison-adresse-frais.png](screenshots/xray-screenshot-commande-livraison-adresse-frais.png)

## Note de traçabilité

Livraison et adresse persistées, frais calculés et adresse obligatoire vérifiée.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
