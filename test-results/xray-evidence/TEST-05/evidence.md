# TEST-05 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 7112 ms
- Collecte UTC : 2026-12-13T13:45:05.447Z
- Assertions : Paiement accepté, commande, paiement, réservation, consommation stock et rejeu idempotent.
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
- POST /api/orders — HTTP 201 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/orders/1 — HTTP 200 (browser)
- GET /api/orders/1/history — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (page.request)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":0,"payments":0,"stock":{"quantity":2,"reserved":0}} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orderCount":1,"paymentCount":1,"order":{"id":1,"status":"pending","payment_status":"paid","total":1234,"subtotal":1234},"payment":{"id":1,"order_id":1,"method":"card","status":"paid","amount":1234},"line":{"order_id":1,"item_id":1,"qty":1,"unit_price":1234,"line_total":1234},"stock":{"quantity":1,"reserved":0},"reservation":{"order_id":1,"item_id":1,"quantity":1,"status":"consumed"},"receipt":{"order_id":1,"status":"consumed"},"movements":[{"type":"consumption","count":1,"quantity":-1},{"type":"reservation","count":1,"quantity":1}]} (copie structurée dans `sqlite-checks.json`).
- Inspection 3 : {"orderCount":1,"paymentCount":1,"stock":{"quantity":1,"reserved":0},"movementCount":1,"receipt":{"order_id":1,"status":"consumed"}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-commande-payee-stock-consomme.png](screenshots/xray-screenshot-commande-payee-stock-consomme.png)

## Note de traçabilité

Le paiement accepté et la consommation du stock sont vérifiés. L’idempotence porte sur stock.consume ; le rejeu complet de l’API de paiement n’est pas testé.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
