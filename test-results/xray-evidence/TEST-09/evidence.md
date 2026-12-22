# TEST-09 — Sécurité des profils clients

- **Xray:** SCRUM-33 — « Vérifier la protection des profils clients »
- **Exécution locale:** `node --test test/profileSecurity.test.js`
- **Résultat observé:** PASS, 5 tests / 5, 0 échec; durée rapportée par Node: 3 498,9 ms.
- **Fichier testé:** `test/profileSecurity.test.js`; routes `GET/PUT /api/me` et `PUT /api/me/password` dans `server/routes/customer.js`.
- **Données:** SQLite en mémoire (`DB_FILE=:memory:`); deux comptes synthétiques A et B créés pour chaque processus de test. Les identifiants et mots de passe ne sont pas reproduits ici.
- **Preuve:** sortie TAP de la session d’audit du 13 décembre 2026; aucune capture ou réponse HTTP brute n’a été archivée.

## Cas automatisés et assertions observées

1. `GET /me`: HTTP 200, profil conforme à A et absence de `password_hash` dans la réponse.
2. Avec le jeton B, `/me` renvoie B et n’expose pas les valeurs privées comparées à celles de A.
3. `PUT /me` avec des identifiants de B dans le corps et le jeton A: la réponse et la relecture montrent A modifié et B inchangé.
4. Les trois routes de profil testées sans authentification retournent HTTP 401.
5. `PUT /me/password` avec le jeton A ne modifie que le mot de passe A; les essais de connexion vérifient l’ancien/nouveau mot de passe pour A et l’absence de changement pour B.

## Évaluation face au cas Xray

L’isolation des données de deux clients et la résistance aux identifiants forgés dans le corps des requêtes sont exercées au niveau API. Le contrat `/me` ne reçoit pas d’identifiant de profil dans l’URL; le cas ne tente donc pas un `GET /profile/:id` (route non présente dans le routeur client examiné). Aucun parcours UI n’est couvert. Les validations de champs invalides et la tentative explicite de modifier des champs de rôle/hash par `PUT /me` ne sont pas vérifiées. **Couverture partielle** du cas Xray, malgré le succès des 5 tests.

**Frontend non exécuté:** `public/js/app.js` `viewProfile` (ligne 599 et suivantes), `forms.profile` (lignes 1213–1215) et `forms.password` (lignes 1216–1218). Les formulaires visibles, erreurs et confirmation utilisateur restent à vérifier dans Chromium.

SCRUM-33 décrit des comptes distincts mais laisse son champ « Résultat obtenu » à renseigner après exécution. Aucun statut Xray n’a été modifié.
