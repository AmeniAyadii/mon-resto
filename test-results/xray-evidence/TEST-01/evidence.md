# TEST-01 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 10461 ms
- Collecte UTC : 2026-12-13T13:44:34.752Z
- Assertions : Catalogue, catégories, images/fallback, recherche, filtres et composition des menus.
- Isolation SQLite : confirmée
- Serveur arrêté : oui
- Répertoire temporaire supprimé : oui

## Réponses HTTP API observées

- GET /api/config — HTTP 200 (browser)
- GET /api/categories — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"categoryCount":3,"itemCount":3,"menuCount":1,"pizza":{"price":1234,"available":1}} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-catalogue-filtres-menu.png](screenshots/xray-screenshot-catalogue-filtres-menu.png)

## Note de traçabilité

Écart fixture/Xray : le cas SCRUM-25 nomme Pizza Margherita ; cette exécution déterministe utilise Pizza Soleil E2E.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
