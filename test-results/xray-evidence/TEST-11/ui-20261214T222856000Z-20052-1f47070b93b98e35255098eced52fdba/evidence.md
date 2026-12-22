# TEST-11 — preuves d’exécution

- Statut du run isolé : **FAIL**
- Durée : 39937 ms
- Collecte UTC : 2026-12-14T22:29:36.101Z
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

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

Aucune inspection SQLite appelée par ce scénario.

## Captures

- [xray-screenshot-final-state.png](screenshots/xray-screenshot-final-state.png)

## Note de traçabilité

Refus atomique d’un panier multi-articles lorsque le stock d’un article est insuffisant.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
