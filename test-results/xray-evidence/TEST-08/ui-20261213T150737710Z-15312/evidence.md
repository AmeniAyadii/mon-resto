# TEST-08 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 11858 ms
- Collecte UTC : 2026-12-13T15:07:49.582Z
- Assertions : Formulaire de réclamation en UI, création confirmée et doublon refusé, avec vérification SQLite filtrée.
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
- POST /api/orders/1/complaints — HTTP 201 (browser)
- GET /api/config — HTTP 200 (browser)
- GET /api/categories — HTTP 200 (browser)
- GET /api/auth/session — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/favorites — HTTP 200 (browser)
- GET /api/orders/1 — HTTP 200 (browser)
- GET /api/orders/1/history — HTTP 200 (browser)
- POST /api/orders/1/complaints — HTTP 409 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"user":{"id":2},"order":{"id":1,"status":"delivered"},"complaintCount":0} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"count":1,"row":{"order_id":1,"category":"Livraison","description":"Le colis de test est arrivé incomplet.","status":"Ouverte"}} (copie structurée dans `sqlite-checks.json`).
- Inspection 3 : 1 (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-reclamation-creee-confirmation.png](screenshots/xray-screenshot-reclamation-creee-confirmation.png)

## Note de traçabilité

Parcours UI de réclamation sur commande livrée, confirmation de création, contrôle SQLite en lecture seule et refus visible du doublon.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
