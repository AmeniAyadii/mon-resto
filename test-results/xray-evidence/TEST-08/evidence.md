# TEST-08 — Réclamations client

- **Xray:** SCRUM-32 — « Permettre au client de créer une réclamation »
- **Exécution locale:** `node --test test/complaints.test.js`
- **Résultat observé:** PASS, 6 tests / 6, 0 échec; durée rapportée par Node: 2 935,6 ms.
- **Fichier testé:** `test/complaints.test.js`; route: `POST /api/orders/:id/complaints` dans `server/routes/customer.js`.
- **Données:** base SQLite en mémoire (`DB_FILE=:memory:`), comptes et commandes générés par le test. Aucun compte réel ni jeton conservé dans ce rapport.
- **Preuve:** sortie TAP de la session d’audit du 13 décembre 2026; aucune capture, réponse brute archivée ou trace HTTP distincte n’a été produite.

## Cas automatisés et assertions observées

1. Création sur commande livrée du client authentifié: HTTP 201; `order_id`, `user_id`, catégorie, description, statut `Ouverte`, identifiant et date de création sont vérifiés.
2. Catégorie/description obligatoires et limites de longueur: cas manquants, blancs et hors limites retournent 400; le nombre de réclamations ne change pas.
3. Commande non livrée: HTTP 409 et aucune réclamation créée.
4. Commande d’un autre client: HTTP 404 et aucune réclamation créée.
5. Sans authentification: HTTP 401 et aucune réclamation créée.
6. Doublon exact: HTTP 409, compte inchangé; contenu distinct: HTTP 201 et statut `Ouverte`.

## Évaluation face au cas Xray

La création, le rattachement à une commande livrée et au client authentifié, le statut initial et les refus principaux sont couverts au niveau API. Pas de test navigateur ni de preuve que la réclamation apparaît dans un espace client consultable; aucun endpoint de lecture/liste de réclamations n’est exercé. L’identifiant de commande inexistant n’est pas explicitement testé. Le cas Xray demande une soumission depuis l’historique et une visibilité dans l’espace client: **couverture partielle**.

**Frontend non exécuté:** `public/js/app.js` `viewOrder` (affichage du formulaire sur commande livrée, lignes 561–590) et `forms.complaint` (POST puis confirmation visible, lignes 1224–1231). La suite backend ne valide pas ces interactions DOM.

La description SCRUM-32 ne fournit pas de jeu de données précis. Une note d’activité Jira annonçait d’anciens volumes de tests; elle n’a pas été retenue comme preuve et ne correspond pas aux 6 cas actuellement dans ce fichier.
