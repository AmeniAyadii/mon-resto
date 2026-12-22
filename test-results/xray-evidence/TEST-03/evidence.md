# TEST-03 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 5022 ms
- Collecte UTC : 2026-12-13T13:44:45.430Z
- Assertions : Ajout, quantités, sous-total, frais, total et suppression du panier.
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
- PATCH /api/cart/lines/1 — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- PATCH /api/cart/lines/1 — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- PATCH /api/cart/lines/1 — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":0,"payments":0,"stock":{"quantity":20,"reserved":0}} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orders":0,"payments":0,"stock":{"quantity":20,"reserved":0}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-panier-quantite-prix-frais-total.png](screenshots/xray-screenshot-panier-quantite-prix-frais-total.png)

## Note de traçabilité

Voir les assertions du test et les réponses/snapshots structurés joints.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
