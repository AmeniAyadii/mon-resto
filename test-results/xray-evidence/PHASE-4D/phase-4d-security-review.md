# Phase 4D — revue statique de sécurité du mode boot-only

Date : 2026-12-14  
Portée : `test/e2e/run-isolated.js`, `server/index.js`, `server/lib/db.js` et le plan `PHASE-4C/phase-4c-boot-only-plan.md`.

## Méthode et limites

Revue statique uniquement. La commande `node test/e2e/run-isolated.js --boot-only --allow-temp-migrations` n’a pas été exécutée. Aucun serveur, test, scénario, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte. Les conclusions ci-dessous portent sur les chemins de code inspectés et ne constituent pas une validation opérationnelle.

Le dépôt contenait déjà de nombreuses modifications locales, notamment dans `server/index.js` et `server/lib/db.js`; elles ont été préservées. Seul ce rapport a été créé.

## Contrôles

| Contrôle | Résultat | Justification statique |
|---|---|---|
| Arguments contrôlés avant toute création de dossier | **PASS** | `main()` route vers `runBootOnly()` lorsque l’un des drapeaux est présent. `runBootOnly()` exige exactement les deux arguments attendus et rejette doublons/arguments supplémentaires aux lignes 567–571 avant `mkdtempSync` à la ligne 573. |
| Répertoire temporaire unique et validé | **PASS** | `fs.mkdtempSync(os.tmpdir() + préfixe réservé)` crée un nom unique (ligne 573), dont le chemin canonique est capturé immédiatement. `assertNewBootOnlyDb()` vérifie l’absence de lien symbolique, l’égalité canonique, l’enfant direct de la racine temp, le préfixe réservé et le fichier DB absent (lignes 288–307 et appel ligne 587). L’enfant répète ces validations dans `bootScript` avant l’import SQLite (lignes 28–52). |
| `DB_FILE` identique à la base temporaire prévue | **PASS** | Le parent construit `mon-resto-e2e.sqlite` sous le runDir validé (lignes 573–575) et `safeEnvironment()` attribue la même valeur à `DB_FILE` et `E2E_EXPECTED_DB_FILE` (lignes 88–94). Le script enfant compare les chemins résolus et exige le nom/parent attendus (lignes 36–48); `db.js` répète l’égalité avant ouverture (lignes 38–69). |
| Deux bases protégées et tout `data/` bloqués | **PASS** | Les gardes parent, enfant et `db.js` refusent les deux chemins de base et toute cible contenue dans le répertoire `data` (runner lignes 276–280, 291–305; script enfant lignes 27, 36–41; `db.js` lignes 45–68). |
| Garde SQLite avant `DatabaseSync` et avant toute migration | **PASS** | `assertBootOnlyMigrationTarget()` est appelé à la ligne 73, avant `new DatabaseSync(file)` à la ligne 77 et avant les instructions de schéma/migrations à partir de la ligne 78. Le script enfant valide encore les chemins avant `require('./server/lib/db')` (lignes 30–53). |
| Aucun `.env` ou `.env.test` chargé par ce chemin | **PASS** | Le processus enfant reçoit un environnement construit sur liste blanche; les variables d’application et `NODE_OPTIONS` ne sont pas héritées (`safeEnvironment`, lignes 83–95). `server/index.js` ne charge `.env` que lorsque `require.main === module` (lignes 2–5); ici il est requis depuis `node -e`, donc cette condition est fausse. La configuration inspectée ne charge aucun fichier env et aucune intégration dotenv/chargement de `.env.test` n’apparaît dans les références examinées. |
| Seed réellement désactivé | **PASS** | Le boot-only place `E2E_SEED_DISABLED=1` dans l’environnement enfant et appelle `createApp({ seedDatabase: false })` (runner lignes 589–592 et script enfant lignes 55–59). `createApp` vérifie les trois marqueurs avant d’accepter l’option, puis n’appelle `seed()` que dans la branche par défaut (index lignes 11–19). Le seed de fixtures n’est appelé que dans la branche non boot-only (script enfant lignes 60–62). |
| Vrai serveur limité à `127.0.0.1` et port dynamique | **PASS** | L’application réelle est démarrée avec `app.listen(0, '127.0.0.1', ...)`; l’enfant n’émet READY que si l’adresse retournée est `127.0.0.1` et le port est valide/non-3000 (script enfant lignes 64–70). Le parent valide aussi l’intervalle du port READY (runner lignes 593–598). |
| Protocole READY, STOP et STOPPED | **PASS** | Le parent attend `E2E_READY <port>` avec timeout (lignes 490–527), envoie `E2E_STOP` (lignes 546–553); l’enfant appelle `server.close()`, ferme SQLite, écrit `E2E_STOPPED`, puis quitte 0 (script enfant lignes 72–80). Le résultat exige le message, le code 0 et la confirmation de sortie (lignes 554–564, 623–631). Le traitement réel reste non exécuté dans cette revue. |
| Nettoyage seulement après arrêt confirmé | **PASS** | Le `finally` attend la fin du processus enfant et conserve le répertoire si la sortie n’est pas confirmée. Le nettoyage n’est tenté que si `processExitConfirmed` est vrai (lignes 601–620), puis revalide le propriétaire/canonique du dossier avant suppression (lignes 309–320). En cas de fin sans STOPPED/code 0, le résultat échoue mais la suppression n’intervient qu’après confirmation de sortie du processus. |
| Aucun Playwright, scénario métier ou preuve Xray lancé/modifié par boot-only | **PASS** | Le mode retourne via `runBootOnly()` avant `runFunctional()` (lignes 749–753). Le chemin boot-only ne fait qu’engendrer le script serveur Node; il n’appelle ni `runPlaywright`, ni les fonctions de collecte de preuves, ni les fixtures métier. La définition de `cliPath` et des fonctions Playwright au chargement du runner ne déclenche pas leur exécution. |
| Fonctionnement normal du projet inchangé par ces branches | **PASS** | `createApp()` conserve `seedDatabase = true` par défaut et le seed ordinaire reste dans la branche `else` (index lignes 11–19). Le garde SQLite retourne sans effet spécial lorsque le mode boot-only est absent (db.js lignes 18–36), et le routage du runner conserve `runFunctional()` pour les arguments ordinaires (runner lignes 749–753). |
| Validation opérationnelle du mode | **NOT VERIFIED** | Conformément au périmètre statique, le démarrage réel, l’application des migrations sur la base temporaire, la réception des signaux/protocoles et la suppression effective n’ont pas été observés. |

## Risques et limites résiduels

- Les validations de chemin sont répétées avant l’ouverture SQLite, mais une revue statique ne démontre pas l’absence de toute course entre la dernière validation et l’ouverture du fichier si un autre acteur peut modifier le répertoire temporaire simultanément.
- Les conclusions supposent que les API Node (`mkdtemp`, `realpath`, `lstat`, `DatabaseSync`, `server.close`) se comportent comme décrit sur l’environnement où la commande sera lancée. Cette revue ne confirme pas la version/runtime ni les résultats d’exécution.
- Le démarrage sans seed peut réussir même si certaines routes nécessitent des données; le mode vise uniquement le cycle de démarrage/arrêt.

## Conclusion

**SAFE TO RUN BOOT-ONLY** — La lecture statique montre que la commande demandée passe par des gardes qui la limitent à un nouveau fichier SQLite dans un répertoire temporaire dédié, excluent `data/` et les deux bases nommées, sautent les seeds et isolent le chemin boot-only des scénarios Playwright/Xray. Cette conclusion est une appréciation statique de la cible de base et des contrôles de code; elle ne déclare pas le mode opérationnel ni ne remplace une validation d’exécution séparément autorisée.
