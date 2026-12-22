# TEST-07 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 10123 ms
- Collecte UTC : 2026-12-13T13:45:22.869Z
- Assertions : Historique client, statuts/acteurs/horodatages, état vide et isolation inter-clients.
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
- GET /api/cart — HTTP 200 (browser)
- GET /api/favorites — HTTP 200 (browser)
- GET /api/orders — HTTP 200 (browser)
- GET /api/orders/1 — HTTP 200 (browser)
- GET /api/orders/1/history — HTTP 200 (browser)
- GET /api/orders — HTTP 200 (page.request)
- GET /api/orders/1/history — HTTP 200 (page.request)
- GET /api/orders/3 — HTTP 404 (page.request)
- GET /api/orders/3/history — HTTP 404 (page.request)
- POST /api/auth/login — HTTP 200 (page.request)
- GET /api/orders — HTTP 200 (page.request)
- GET /api/me — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- POST /api/auth/login — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/favorites — HTTP 200 (browser)
- GET /api/orders — HTTP 200 (browser)
- GET /api/orders — HTTP 200 (page.request)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":[{"id":1,"status":"preparing","created_at":"2026-10-01T10:00:00.000Z","total":1234,"payment_method":"cash","payment_status":"pending"},{"id":2,"status":"pending","created_at":"2026-10-02T11:00:00.000Z","total":1234,"payment_method":"cash","payment_status":"pending"},{"id":3,"status":"confirmed","created_at":"2026-10-03T12:00:00.000Z","total":1234,"payment_method":"cash","payment_status":"pending"}],"lines":[{"order_id":1,"label":"Pizza Soleil E2E","qty":1,"unit_price":1234,"line_total":1234},{"order_id":2,"label":"Pizza Soleil E2E","qty":1,"unit_price":1234,"line_total":1234},{"order_id":3,"label":"Pizza Soleil E2E","qty":1,"unit_price":1234,"line_total":1234}],"payments":[{"order_id":1,"method":"cash","status":"pending","amount":1234,"created_at":"2026-10-01T10:00:00.000Z"},{"order_id":2,"method":"cash","status":"pending","amount":1234,"created_at":"2026-10-02T11:00:00.000Z"},{"order_id":3,"method":"cash","status":"pending","amount":1234,"created_at":"2026-10-03T12:00:00.000Z"}],"events":[{"order_id":1,"old_status":null,"new_status":"pending","actor_role":"customer","description":null,"created_at":"2026-10-01T10:00:00.000Z"},{"order_id":1,"old_status":"pending","new_status":"confirmed","actor_role":"admin","description":null,"created_at":"2026-10-01T10:05:00.000Z"},{"order_id":1,"old_status":"confirmed","new_status":"preparing","actor_role":"admin","description":null,"created_at":"2026-10-01T10:10:00.000Z"},{"order_id":2,"old_status":null,"new_status":"pending","actor_role":"customer","description":null,"created_at":"2026-10-02T11:00:00.000Z"},{"order_id":3,"old_status":null,"new_status":"pending","actor_role":"customer","description":null,"created_at":"2026-10-03T12:00:00.000Z"},{"order_id":3,"old_status":"pending","new_status":"confirmed","actor_role":"admin","description":null,"created_at":"2026-10-03T12:05:00.000Z"}],"stock":[{"item_id":1,"quantity":20,"reserved":0},{"item_id":2,"quantity":20,"reserved":0},{"item_id":3,"quantity":20,"reserved":0}],"reservations":[],"movements":[]} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orders":[{"id":1,"status":"preparing","created_at":"2026-10-01T10:00:00.000Z","total":1234,"payment_method":"cash","payment_status":"pending"},{"id":2,"status":"pending","created_at":"2026-10-02T11:00:00.000Z","total":1234,"payment_method":"cash","payment_status":"pending"},{"id":3,"status":"confirmed","created_at":"2026-10-03T12:00:00.000Z","total":1234,"payment_method":"cash","payment_status":"pending"}],"lines":[{"order_id":1,"label":"Pizza Soleil E2E","qty":1,"unit_price":1234,"line_total":1234},{"order_id":2,"label":"Pizza Soleil E2E","qty":1,"unit_price":1234,"line_total":1234},{"order_id":3,"label":"Pizza Soleil E2E","qty":1,"unit_price":1234,"line_total":1234}],"payments":[{"order_id":1,"method":"cash","status":"pending","amount":1234,"created_at":"2026-10-01T10:00:00.000Z"},{"order_id":2,"method":"cash","status":"pending","amount":1234,"created_at":"2026-10-02T11:00:00.000Z"},{"order_id":3,"method":"cash","status":"pending","amount":1234,"created_at":"2026-10-03T12:00:00.000Z"}],"events":[{"order_id":1,"old_status":null,"new_status":"pending","actor_role":"customer","description":null,"created_at":"2026-10-01T10:00:00.000Z"},{"order_id":1,"old_status":"pending","new_status":"confirmed","actor_role":"admin","description":null,"created_at":"2026-10-01T10:05:00.000Z"},{"order_id":1,"old_status":"confirmed","new_status":"preparing","actor_role":"admin","description":null,"created_at":"2026-10-01T10:10:00.000Z"},{"order_id":2,"old_status":null,"new_status":"pending","actor_role":"customer","description":null,"created_at":"2026-10-02T11:00:00.000Z"},{"order_id":3,"old_status":null,"new_status":"pending","actor_role":"customer","description":null,"created_at":"2026-10-03T12:00:00.000Z"},{"order_id":3,"old_status":"pending","new_status":"confirmed","actor_role":"admin","description":null,"created_at":"2026-10-03T12:05:00.000Z"}],"stock":[{"item_id":1,"quantity":20,"reserved":0},{"item_id":2,"quantity":20,"reserved":0},{"item_id":3,"quantity":20,"reserved":0}],"reservations":[],"movements":[]} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-historique-statuts-commande.png](screenshots/xray-screenshot-historique-statuts-commande.png)

## Note de traçabilité

Les refus d’accès à la commande et à son historique par HTTP 404 sont archivés ; l’historique et les snapshots SQLite avant/après sont vérifiés.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
