# Complément UI — TEST-08 à TEST-10

Exécutions du 13 décembre 2026 avec Chromium, Node.js v22.18.0 et Playwright 1.66.0. Chaque scénario a été lancé séparément avec `npm.cmd run test:e2e -- --grep TEST-XX` et le runner isolé existant. Le mode de collecte a conservé les screenshots, réponses HTTP filtrées, contrôles SQLite et diagnostics dans un nouveau sous-dossier `ui-*`, sans écraser les fiches backend antérieures.

| Test | Backend ciblé | UI Playwright | Capture | Résultat global Xray |
|---|---:|---|---|---|
| TEST-08 / SCRUM-32 | PASS 6/6 | PASS — création depuis une commande livrée, formulaire invalide bloqué, confirmation, doublon 409 | [capture](TEST-08/ui-20261213T150737710Z-15312/screenshots/xray-screenshot-reclamation-creee-confirmation.png) | PARTIAL |
| TEST-09 / SCRUM-33 | PASS 5/5 | PASS — profil anonyme redirigé, deux sessions client isolées dans l’interface | [capture](TEST-09/ui-20261213T150904486Z-16688/screenshots/xray-screenshot-profil-second-client-isole.png) | PARTIAL |
| TEST-10 / SCRUM-34 | PASS 4/4 | PASS — page admin, validation de longueur, résultat et SQL affichés avec fournisseur Mock | [capture](TEST-10/ui-20261213T150756332Z-8700/screenshots/xray-screenshot-text-to-sql-mock-et-sql-valide.png) | PARTIAL |

## Détails des exécutions PASS

| Test | ID d’exécution | Durée totale | Durée Playwright | HTTP notable | Base temporaire |
|---|---|---:|---:|---|---|
| TEST-08 | `ui-20261213T150737710Z-15312` | 11 858 ms | 5 118 ms | création 201, doublon 409 | Oui; zéro réclamation avant, une après et toujours une après le doublon |
| TEST-09 | `ui-20261213T150904486Z-16688` | 10 192 ms | 2 757 ms | authentification/profil 200 | Oui; deux fixtures synthétiques vérifiées en lecture seule |
| TEST-10 | `ui-20261213T150756332Z-8700` | 10 326 ms | 3 256 ms | requête Mock 200 | Oui; compteurs commandes/utilisateurs/articles inchangés |

Les trois exécutions PASS signalent zéro erreur JavaScript et zéro réponse serveur 5xx. Les ressources externes (Google Fonts et images distantes) sont bloquées par CSP/réseau. TEST-08 journalise également en console le HTTP 409 attendu du doublon. Aucun échec de requête API n’est relevé. Le runner confirme pour les trois: isolation SQLite, arrêt propre du serveur et suppression du dossier de base temporaire.

## Portée et limites

- **TEST-08:** le formulaire est celui du détail d’une commande livrée. Le test vérifie les contraintes HTML, l’absence de POST lorsque le formulaire est vide, la création et sa confirmation, puis la réponse 409 pour un doublon. L’application ne présente pas de liste permettant de retrouver la réclamation après la confirmation; cette partie Xray n’a pas de preuve UI.
- **TEST-09:** le navigateur montre successivement les champs propres à chaque compte synthétique et redirige l’accès anonyme vers la connexion. Il n’existe pas de route UI de profil par identifiant à attaquer; le test ne fabrique pas d’URL de fonctionnalité inexistante. Modification du profil et changement de mot de passe restent couverts uniquement par les tests backend antérieurs.
- **TEST-10:** l’interface réellement présente est testée avec le fournisseur local Mock; il n’y a aucun appel à une API payante. La saisie hostile est traitée par le Mock comme paramètre et retourne son SELECT fixe sûr. Les attaques contre candidats SQL générés, la whitelist, le mode SQLite read-only et la limite effective restent prouvés par les tests backend, pas par le navigateur ni par un LLM réel.

Deux premières tentatives (TEST-09 et TEST-10) ont échoué à cause d’attentes erronées du test sur l’état après déconnexion. Ces hypothèses ont été corrigées dans les tests uniquement; les exécutions finales passent. Les résumés et screenshots d’échec restent dans leurs propres dossiers d’exécution. Les traces des échecs n’ont pas été conservées après le nettoyage du répertoire temporaire du runner.

## Validation backend et sécurité

- `node --test test/complaints.test.js`: 6/6 PASS.
- `node --test test/profileSecurity.test.js`: 5/5 PASS.
- `node --test test/textToSql.test.js`: 4/4 PASS.
- `npm.cmd test`: 45/45 PASS.
- `npm.cmd run test:e2e -- --grep TEST-07`: PASS après extension du dispatch du runner.
- Les fixtures utilisent les nouveaux utilisateurs/commande uniquement dans la base créée par le runner après son garde de chemin. Le runner filtre l’environnement, n’hérite pas `DB_FILE` ou `.env`, affecte un fichier SQLite neuf et vérifie son chemin avant le chargement du serveur/SQLite. Aucune migration sur une base existante ni opération Jira/Xray n’a eu lieu.

Le statut Playwright des trois scénarios est PASS. La couverture des critères Xray reste **PARTIAL**, donc aucun PASS Xray n’est recommandé automatiquement.
