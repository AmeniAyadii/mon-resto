# TEST-02 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 3989 ms
- Collecte UTC : 2026-12-13T13:44:39.333Z
- Assertions : Produit épuisé visible, ajout désactivé, refus API et panier inchangé.
- Isolation SQLite : confirmée
- Serveur arrêté : oui
- Répertoire temporaire supprimé : oui

## Réponses HTTP API observées

- GET /api/config — HTTP 200 (browser)
- GET /api/categories — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- POST /api/auth/register — HTTP 201 (page.request)
- GET /api/items — HTTP 200 (page.request)
- POST /api/cart/lines — HTTP 409 (page.request)
- GET /api/cart — HTTP 200 (page.request)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"quantity":0,"reserved":0} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"quantity":0,"reserved":0} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-produit-epuise-catalogue.png](screenshots/xray-screenshot-produit-epuise-catalogue.png)

## Note de traçabilité

Voir les assertions du test et les réponses/snapshots structurés joints.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
