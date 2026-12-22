# TEST-10 — preuves d’exécution

- Statut Playwright : **FAIL**
- Durée : 40540 ms
- Collecte UTC : 2026-12-13T15:04:01.537Z
- Assertions : Interface admin Text-to-SQL en mode Mock, contrainte de saisie, affichage de résultat/SQL et absence de modification SQLite.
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

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

Aucune inspection SQLite appelée par ce scénario.

## Captures

- [xray-screenshot-final-state.png](screenshots/xray-screenshot-final-state.png)

## Note de traçabilité

Page Questions SQL, accès admin, validation HTML, réponse du fournisseur Mock, affichage SQL/ligne et base temporaire inchangée face à une saisie hostile.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
