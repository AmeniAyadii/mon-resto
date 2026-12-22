# TEST-10 — preuves d’exécution

- Statut Playwright : **PASS**
- Durée : 10326 ms
- Collecte UTC : 2026-12-13T15:08:06.674Z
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
- POST /api/admin/ai/text-to-sql — HTTP 200 (browser)

Les corps JSON sont dans `http-responses.json` après filtrage des champs sensibles.

## Lectures SQLite en lecture seule

- Inspection 1 : {"orders":0,"users":2,"itemCount":3} (copie structurée dans `sqlite-checks.json`).
- Inspection 2 : {"orders":0,"users":2,"itemCount":3} (copie structurée dans `sqlite-checks.json`).

## Captures

- [xray-screenshot-text-to-sql-mock-et-sql-valide.png](screenshots/xray-screenshot-text-to-sql-mock-et-sql-valide.png)

## Note de traçabilité

Page Questions SQL, accès admin, validation HTML, réponse du fournisseur Mock, affichage SQL/ligne et base temporaire inchangée face à une saisie hostile.

Données personnelles, secrets, jetons, téléphones et données de carte sont filtrés avant conservation.
