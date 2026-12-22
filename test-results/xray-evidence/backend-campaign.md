# Résultats backend TEST-08 à TEST-10

Audit du 13 décembre 2026 — Node.js v22.18.0. Les commandes ont été lancées séparément, puis la suite backend complète.

| Xray | Fichier | Commande | Résultat | Durée Node |
|---|---|---|---:|---:|
| TEST-08 / SCRUM-32 | `test/complaints.test.js` | `node --test test/complaints.test.js` | PASS 6/6 | 2 935,6 ms |
| TEST-09 / SCRUM-33 | `test/profileSecurity.test.js` | `node --test test/profileSecurity.test.js` | PASS 5/5 | 3 498,9 ms |
| TEST-10 / SCRUM-34 | `test/textToSql.test.js` | `node --test test/textToSql.test.js` | PASS 4/4 | 4 507,9 ms |
| Suite entière | `test/*.test.js` | `npm.cmd test` | PASS 45/45 | 6 776,9 ms |

Les durées ci-dessus sont celles du résumé TAP de Node. Les tests émettent des avertissements `ExperimentalWarning` pour `node:sqlite`; aucune suite n’a échoué.

## Isolation

- TEST-08 et TEST-09 affectent `DB_FILE=:memory:` avant d’importer le serveur.
- TEST-10 crée des bases API/témoin dans un répertoire temporaire `mon-resto-textsql-*`, affecte explicitement `DB_FILE` à l’API temporaire, puis ferme les connexions et supprime le répertoire dans `after`.
- Les suites ciblées ne chargent pas `.env`; aucune migration manuelle n’a été lancée. Le test global inclut des tests de migration sur des bases de test dédiées.
- Aucune base du projet `data/` n’a été ciblée ni utilisée par ces commandes.

## Traçabilité Xray observée en lecture seule

Les cas sont TEST-08→SCRUM-32, TEST-09→SCRUM-33 et TEST-10→SCRUM-34. SCRUM-35 affiche les dix tests, tous « TO DO ». Les descriptions de SCRUM-36 et SCRUM-37 indiquent respectivement des périmètres TEST-01..07 et TEST-08..10, mais leur section « Tests » n’affiche pas d’association de cas visible. Il faut donc confirmer leur composition dans Xray avant d’affecter des résultats; aucun doublon n’a été créé.

Les sorties TAP et les assertions du code constituent les preuves enregistrées ici. Aucune capture, payload HTTP complet, trace navigateur ni export de base n’est fourni pour ces tests backend. Les tests modifient leurs propres bases mémoire/temporaires conformément à leurs scénarios; aucun snapshot SQLite n’a été extrait pendant cet audit.

## Conclusion de couverture

Les trois suites ciblées et les 45 tests passent. Cela établit leur état technique, pas une réussite Xray complète. TEST-08 à TEST-10 restent à rapprocher de leurs critères: TEST-08 n’a pas de preuve d’affichage client, TEST-09 n’a pas de parcours UI ni d’accès par identifiant d’URL, TEST-10 ne fait pas appel à un véritable fournisseur LLM. Voir les fiches individuelles.
