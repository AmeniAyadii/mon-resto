# TEST-10 — Sécurité Text-to-SQL

- **Xray:** SCRUM-34 — « Vérifier la sécurité des requêtes SQL générées par l'IA »
- **Exécution locale:** `node --test test/textToSql.test.js`
- **Résultat observé:** PASS, 4 tests / 4, 0 échec; durée rapportée par Node: 4 507,9 ms.
- **Fichiers testés:** `test/textToSql.test.js`, `server/routes/textToSql.js`, `server/lib/textToSql/{policy,executor,worker,llm}.js`.
- **Données:** deux bases SQLite temporaires sous un répertoire OS créé par `mkdtemp` (base API et base témoin); route en mode fournisseur Mock. Le `after` ferme les connexions et supprime le répertoire. Aucun appel à un fournisseur réel n’est effectué par ce test.
- **Preuve:** sortie TAP de la session d’audit du 13 décembre 2026; aucune capture ou réponse HTTP brute n’a été archivée.

## Cas automatisés et assertions observées

1. Dix requêtes métier déterministes: génération/candidate validé, résultats comparés aux valeurs témoins et comptages de tables identiques avant/après. Une requête destructive directe sur la connexion en lecture seule échoue.
2. Politique AST: refuse les instructions de mutation, multi-instructions, tables/champs privés ou non autorisés, `SELECT *`, littéraux SQL, fonction dangereuse, jointure non autorisée, CTE récursive, `UNION` non permis, paramètres inutilisés et LIMIT absent ou supérieur à 100. Vérifie aussi une requête imbriquée valide et l’injection conservée comme paramètre.
3. Sortie JSON du fournisseur validée/rejetée selon la forme; clé OpenAI manquante rejetée; délai Worker testé avec timeout nul.
4. Route API: anonyme 401, client 403, administrateur sans clé OpenAI 503; en mode Mock réponse 200, SQL généré paramétré attendu, contenu d’injection restitué comme valeur de paramètre et nombre de commandes inchangé; question trop courte 400.

## Évaluation face au cas Xray

La prévention des mutations, l’allowlist, le plafonnement `LIMIT`, la lecture seule et l’accès réservé à l’administrateur ont des preuves backend fortes. Le test n’exécute toutefois pas le parcours UI ni un fournisseur LLM réel. Il ne vérifie pas les réponses 429 (limitation de débit), 413 (limite de taille de réponse) ou une sortie fournisseur réelle. Les requêtes métier de fixture ne sont pas une démonstration de question-réponse en langage naturel par un modèle. **Couverture partielle** face à l’étendue du cas Xray; les tests API/unitaires de sécurité sont solides mais ne prouvent pas l’intégration réelle avec l’IA.

**Frontend non exécuté:** `public/js/app.js` `adminTextToSql` (lignes 748–752), `renderTextSqlResult` (755–759) et `forms.textToSql` (1168–1177). Affichage de l’état d’attente, des erreurs, des résultats et du SQL validé n’est pas testé par `node:test`.

Le plan SCRUM-35 inclut TEST-10 dans les dix cas affichés, tous « TO DO » au moment de l’inspection. Aucun statut Xray n’a été changé.
