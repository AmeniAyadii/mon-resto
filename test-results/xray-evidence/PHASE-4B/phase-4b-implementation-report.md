# Phase 4B — Rapport d’implémentation du runner E2E

Projet : Mon-Resto  
Périmètre : prise en charge isolée de TEST-11 à TEST-16  
Conclusion : implémentation syntaxiquement vérifiée; fonctionnement réel encore non vérifié.

## Changements effectués

Seuls les trois fichiers de code autorisés ont été édités :

- `test/e2e/run-isolated.js`
  - Ajout du mapping TEST-11 à TEST-16 vers les titres PHASE2C-AC correspondants et `test/e2e/phase-2c.spec.js`.
  - Le scénario de rapport reste TEST-n; `E2E_SEED_SCENARIO=PHASE-2C` est transmis séparément aux fixtures pour TEST-11 à TEST-16.
  - Le filtre envoyé à Playwright est le titre associé, échappé comme expression régulière.
  - Les arguments sont limités à un seul sélecteur `--grep`; les options capables de remplacer la configuration/spec ne sont pas transmises.
  - Le serveur enfant continue d’écouter sur `127.0.0.1` avec le port 0.
  - Les chemins temporaires sont validés contre le dossier système temporaire, le dossier du run, les chemins canoniques et le répertoire `data`; les deux noms de DB protégés sont explicitement refusés.
  - L’environnement enfant reste construit sur liste blanche et reçoit un marqueur aléatoire d’exécution isolée.
  - Les dossiers de preuves des nouveaux Tests sont propres à chaque run et comportent un suffixe aléatoire; les anciens dossiers ne sont pas réutilisés.
  - Le nettoyage vérifie l’identité canonique du dossier créé par `mkdtemp`, refuse un lien symbolique et supprime uniquement ce dossier. Les métadonnées confirment la suppression après vérification; une erreur de nettoyage transforme le résultat global en échec.
  - Ajout des résumés d’assertions et notes de traçabilité pour TEST-11 à TEST-16.

- `test/e2e/fixtures/isolated-app.js`
  - Ajout d’un contrôle fail-closed exécuté avant le premier `page.goto`.
  - Validation de l’égalité `DB_FILE` / `E2E_EXPECTED_DB_FILE`, du chemin canonique, de l’appartenance au dossier temporaire, de l’exclusion de `data`, de l’existence de la DB temporaire et du marqueur d’exécution.
  - Validation de l’URL loopback fournie par le runner, avec port dynamique, port différent de 3000 et concordance avec l’URL attendue.
  - Les inspections SQLite restent en lecture seule.

- `playwright.config.js`
  - Ajout d’une validation au chargement de la configuration pour exiger les variables du runner.
  - Contrôle du dossier temporaire, de la DB canonique, du répertoire d’artefacts attendu et de l’URL `http://127.0.0.1:<port>`.
  - Refus des DB situées dans le répertoire de données, des chemins discordants, d’une URL externe et du port 3000.

Aucun autre fichier n’a été édité par cette implémentation. Le rapport Phase 4B-Implementation est le seul livrable ajouté.

## Vérifications syntaxiques

Les trois commandes demandées ont été exécutées après les dernières modifications :

| Commande | Résultat |
|---|---|
| `node --check test/e2e/run-isolated.js` | Réussie, code retour 0 |
| `node --check test/e2e/fixtures/isolated-app.js` | Réussie, code retour 0 |
| `node --check playwright.config.js` | Réussie, code retour 0 |

Aucune commande `npm test`, `npm run test:e2e`, migration, seed ou scénario fonctionnel n’a été exécutée.

## Protections confirmées par inspection

- La création du serveur d’exécution se fait dans un processus enfant distinct, bindé à `127.0.0.1` sur port 0.
- `DB_FILE` et `E2E_EXPECTED_DB_FILE` sont fixés sur le même nouveau fichier sous le dossier du run.
- Les contrôles de chemin et d’URL sont exécutés par le runner, par la configuration Playwright et par la fixture avant navigation.
- Le runner refuse les options Playwright additionnelles qui pourraient remplacer le fichier de configuration ou sélectionner un autre projet/spec.
- Les preuves des TEST-11 à TEST-16 utilisent des répertoires horodatés et aléatoires distincts.
- Le nettoyage ne vise que le dossier temporaire dont l’identité canonique a été capturée au début du run. Les preuves persistantes sont hors de ce dossier.
- Aucun code n’envoie de résultat à Jira/Xray.
- Aucune base protégée n’a été ouverte, lue, seedée ou modifiée pendant cette implémentation. Les commandes lancées n’ont pas chargé le serveur ni les fixtures.

## Diff et état des autres fichiers

Les trois fichiers sources apparaissent non suivis (`??`) dans Git, comme lors de la vérification initiale de cette tâche. Git ne fournit donc pas de diff de base versionnée pour ces fichiers. Les modifications ont été relues dans les patchs appliqués et dans les sections finales du code; le contrôle `git diff` ne peut pas établir une comparaison à une version suivie.

Le contrôle d’état Git ne montre aucun changement sous `data`. Les dossiers de preuves historiques Phase 2C et Phase 3E sont toujours signalés non suivis, comme avant cette implémentation; aucun fichier n’y a été écrit par les commandes de cette tâche.

Git signale aussi des changements hors périmètre dans `package.json` et plusieurs fichiers `server/`, ainsi que des fichiers non suivis hors périmètre. Aucune de nos modifications n’a ciblé ces chemins; leur provenance n’a pas été établie pendant cette tâche. Ils n’ont pas été modifiés ici.

## Points encore non vérifiés

- Le runner n’a pas été exécuté; sa sélection réelle de chaque titre TEST-11 à TEST-16 reste à valider.
- Le démarrage, l’écoute, l’arrêt propre du serveur enfant et le comportement avec le port attribué restent à valider en run isolé.
- La création effective d’une DB neuve, le seed PHASE-2C, les assertions SQLite et la collecte des preuves restent à valider.
- Le nettoyage réel du dossier temporaire et la confirmation des métadonnées restent à valider par exécution.
- Les contrôles syntaxiques ne démontrent pas que le runner est opérationnel.

Le runner ne doit pas être déclaré opérationnel avant une validation isolée ultérieure autorisée. Aucun PASS Xray n’est déclaré par ce rapport.
