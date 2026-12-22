# TEST-09 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 10192 ms
- Collecte UTC : 2026-12-13T15:09:14.693Z
- Assertions : Redirection d’un utilisateur anonyme et isolation visuelle des profils de deux clients synthétiques.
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
- GET /api/me — HTTP 200 (browser)
- GET /api/items — HTTP 200 (browser)
- GET /api/menus — HTTP 200 (browser)
- GET /api/reviews/summary — HTTP 200 (browser)
- POST /api/auth/login — HTTP 200 (browser)
- GET /api/cart — HTTP 200 (browser)
- GET /api/favorites — HTTP 200 (browser)
- GET /api/me — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : 2 (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-profil-second-client-isole.png](screenshots/xray-screenshot-profil-second-client-isole.png)

## Note de traçabilité

Accès profil anonyme redirigé, connexion successive de deux comptes synthétiques et vérification UI que chacun ne voit que son profil.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
