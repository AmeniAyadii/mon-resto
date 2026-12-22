# Phase 5A — audit statique et préflight TEST-12

Date : 2026-12-14  
Portée : lecture du code du runner, du scénario AC-14.2, des fixtures, des gardes d’isolation et du mécanisme de preuves. Aucun test, serveur, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte.

## Contrôles

| Contrôle | Résultat | Fichier/fonction | Justification |
|---|---|---|---|
| Mapping TEST-12 vers AC-14.2 | PASS | `test/e2e/run-isolated.js`, `SCENARIO_FILTERS` | `TEST-12` mappe exactement vers `PHASE2C-AC-14.2`. Les références SCRUM-40 et SCRUM-14 proviennent du contexte fourni; aucune consultation Jira/Xray n’a été effectuée. |
| Fichier et titre du scénario | PASS | `test/e2e/run-isolated.js`, `runPlaywright()`; `test/e2e/phase-2c.spec.js` | Le runner associe TEST-12 à `test/e2e/phase-2c.spec.js`. Le titre exact est `PHASE2C-AC-14.2 — paiement Cash explicitement choisi et persisté`. |
| Sélection d’un seul test | PASS | `requestedScenario()`, `assertSafePlaywrightArgs()`, `playwrightArgs()` dans `run-isolated.js` | Un unique filtre est exigé. Avec `--grep TEST-12`, le runner choisit TEST-12 et remplace le filtre par le titre AC-14.2 littéralement échappé; la spec n’est pas exécutée sans filtre. |
| Préconditions et étapes du scénario | PASS | `test/e2e/phase-2c.spec.js`, test AC-14.2 et helpers `register()` / `addItem()` | Le scénario inscrit un client synthétique, ajoute Pizza Soleil E2E, ouvre le panier puis le checkout, choisit le mode Cash (libellé UI « À la réception »), vérifie que `#card-fields` est masqué, renseigne un téléphone de test et soumet la commande. |
| Assertions Cash conformes à AC-14.2 | PASS | `test/e2e/phase-2c.spec.js`, test AC-14.2 | Le test attend HTTP 201, lit la commande et le paiement dans la DB temporaire en lecture seule, exige `payment_method: 'cash'`, les statuts `pending`, le bon identifiant et montant, puis vérifie le titre de confirmation. |
| Données de fixture synthétiques | PASS | `test/e2e/fixtures/test-data.js`, `seedTestDatabase()` et `seedTextSqlUiScenario()` | Le seed écrit le sentinelle `catalog-fixture@example.invalid`, les catégories E2E, trois produits E2E et un menu avec images data URI ou chemins locaux/null. Pizza Soleil E2E est disponible avec stock initial de 20. Le cas PHASE-2C ajoute un compte admin synthétique; TEST-12 ne s’en sert pas. `register()` crée le client `phase2c-cash@example.invalid`. Les mots de passe ne sont pas reproduits dans ce rapport. |
| Seed de démonstration régulier | PASS | `server/lib/seed.js`, `seed()` / `ensureDemoStock()`; `server/index.js`, `createApp()` | Après le seed E2E, le sentinelle rend la table users non vide : le seed régulier prend donc sa branche non vide et n’insère pas ses comptes/produits de démonstration. Il ne fait que rechercher les noms de produits de démonstration pour compléter leur stock; ces noms ne correspondent pas aux noms des fixtures E2E. Toute écriture éventuelle se ferait sur la DB dont le chemin a déjà été gardé. |
| Base SQLite temporaire neuve | PASS | `run-isolated.js`, `runFunctional()` / `assertNewTemporaryDb()` | Le runner crée un dossier dédié avec `mkdtempSync()` dans le répertoire temporaire OS et réserve `mon-resto-e2e.sqlite`; il refuse un fichier DB déjà existant ou hors du runDir. `DB_FILE` et `E2E_EXPECTED_DB_FILE` sont fixés à ce chemin. |
| Blocage des deux bases protégées et de `data/` | PASS | `run-isolated.js`, `assertNewTemporaryDb()` et script enfant `bootScript` | Avant le spawn, le runner compare les chemins canoniques et refuse `data/mon-resto.db`, `data/mon-resto-test.db` et tout chemin dans `data/`. Le processus enfant répète les contrôles du chemin, du parent temporaire et du fichier absent avant `require('./server/lib/db')`, donc avant l’ouverture SQLite et les migrations. |
| Garde de `server/lib/db.js` | PASS | `server/lib/db.js`, `assertBootOnlyMigrationTarget()` | Cette garde protège explicitement le mode boot-only, puis retourne sans restriction additionnelle en mode fonctionnel. Pour TEST-12, l’autorisation sûre dépend donc des contrôles parent et enfant du runner, exécutés avant l’import DB; `playwright.config.js` et `isolated-app.js` valident à nouveau le chemin avant les fixtures et inspections. |
| `.env` / `.env.test` et secrets hérités | PASS | `run-isolated.js`, `safeEnvironment()`; `server/index.js` | L’environnement enfant est reconstruit par liste blanche, sans `NODE_OPTIONS`, `DB_FILE` parent ni secrets. `server/index.js` ne charge `.env` que lorsqu’il est le module d’entrée direct; le runner le charge via `node -e` et l’importe, donc cette branche ne s’applique pas. Aucune référence de chargement `.env.test` n’a été trouvée dans le périmètre serveur/E2E inspecté. |
| Serveur local et port dynamique | PASS | script enfant `bootScript`; `startServer()`; `playwright.config.js` | `app.listen(0, '127.0.0.1')` demande un port libre et valide l’adresse/port avant `E2E_READY`. L’URL transmise et celle vérifiée par Playwright doivent être `http://127.0.0.1:<port>`; le port 3000 est refusé. |
| Absence de paiement réel pour le chemin Cash | PASS | `server/lib/orderService.js`, `createOrder()` / `chargeCard()`; `server/routes/customer.js`, POST `/orders` | `chargeCard()` n’est appelée que si `method === 'card'`. Avec la valeur `cash` choisie par TEST-12, la commande et le paiement sont persistés avec état `pending`, sans appel à la branche carte ni fournisseur de paiement. Le parcours décrit ne comporte pas d’appel externe de paiement. |
| Nettoyage du run temporaire possédé | PASS | `run-isolated.js`, `runFunctional()`, `stopServer()`, `removeOwnedRunDirectory()` | Le `finally` attend la fin du processus serveur après l’envoi `E2E_STOP`; l’enfant ferme le serveur et la DB puis émet `E2E_STOPPED`. Le nettoyage est limité au chemin canonique capturé du dossier `mon-resto-e2e-*` directement sous le répertoire temp OS. |
| Dossier de preuves unique et exclusif | PASS | `run-isolated.js`, `evidenceDirectory()`, `mkdirExclusive()` | Le dossier est créé sous `test-results/xray-evidence/TEST-12` avec timestamp, PID et 128 bits aléatoires. Les appels mkdir sont exclusifs; toute collision provoque une erreur plutôt qu’une réutilisation du dossier de run. Les composants sont vérifiés contre les liens symboliques et chemins non canoniques. |
| Non-écrasement et confinement des preuves | PASS | `assertOwnedEvidenceDirectory()`, `copyEvidenceAttachments()`, `writeExclusiveFile()` | La destination doit être le dossier enregistré comme créé par le run courant, sous le parent TEST-12 autorisé. Les sources sont confinées au runDir et régulières; les captures/JSON/résumés sont écrits exclusivement avec `wx`. Les dossiers de preuves historiques ne sont pas nettoyés. |
| Collecte capture, HTTP, snapshots et diagnostics | PASS | `test/e2e/fixtures/isolated-app.js`, `captureEvidenceScreenshot()`, `recordHttpEvidence()`, `inspectTestDatabase()`; `copyEvidenceAttachments()` | Le test capture `commande-paiement-cash`. Le fixture collecte les réponses navigateur et `page.request`, les snapshots via `inspectTestDatabase()` en lecture seule sur la DB temporaire, et les diagnostics page/console/requêtes/réponses serveur. Les pièces jointes correspondantes sont filtrées puis copiées sous des noms autorisés dans le dossier unique. |
| Dépendance Playwright présente | PASS | Présence statique de `node_modules/@playwright/test/cli.js` | Le chemin attendu par `run-isolated.js` existe. Aucun CLI ni test n’a été lancé pour cette vérification. |
| Résultat Jira/Xray et association des tickets | NOT VERIFIED | Contexte fourni par la demande | Le code confirme le mapping du scénario vers AC-14.2, mais ne prouve pas que SCRUM-40 / SCRUM-14 sont les associations courantes dans Jira/Xray. Aucun système Jira/Xray n’a été consulté ou modifié. |

## Parcours isolé prévu

1. Commande proposée depuis la racine du dépôt (PowerShell) :

   ```powershell
   Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
   $env:E2E_COLLECT_XRAY_EVIDENCE = '1'
   node test/e2e/run-isolated.js --grep TEST-12
   ```

2. Le runner valide le filtre unique, résout TEST-12 vers le titre AC-14.2 et la spec `test/e2e/phase-2c.spec.js`.
3. Il crée un runDir temporaire neuf, valide que le fichier DB est absent, absolu et strictement distinct des deux DB protégées et du dossier `data/`.
4. Le script enfant répète les gardes avant l’import `server/lib/db.js`; les migrations et les seeds qui suivraient ciblent alors le seul fichier temporaire.
5. Le serveur écoute sur un port système libre de `127.0.0.1`; Playwright valide à nouveau les chemins DB et URL avant d’utiliser les fixtures.
6. La spec enregistre un client synthétique et exécute uniquement le test `PHASE2C-AC-14.2` grâce au grep mappé.
7. Après la fin du test, le runner arrête et attend le processus serveur, collecte les pièces jointes, supprime seulement le runDir possédé et écrit le résumé final `run.json`/`evidence.md` sans écraser un fichier existant.

## Risques résiduels et limites

- Les identifiants Jira indiqués dans la demande n’ont pas été vérifiés auprès de Jira/Xray.
- Une revue statique ne garantit pas le résultat d’exécution de TEST-12 ni la disponibilité effective de Chromium au moment du lancement; elle confirme seulement la présence du CLI Playwright.
- La garde SQLite de `db.js` est spécifique au boot-only. Pour TEST-12, la sécurité avant ouverture repose principalement sur le runner et le script enfant, puis sur les validations Playwright/fixture; toute exécution doit passer par le runner isolé proposé.
- Le code de collecte masque plusieurs catégories de données sensibles avant conservation, mais la revue statique n’est pas une validation dynamique exhaustive de chaque contenu d’artefact futur.

## Conclusion

**READY FOR CONTROLLED TEST-12 EXECUTION**

Le parcours du runner, l’isolation prévue, le seed synthétique, l’absence de branche de paiement réel en Cash, le nettoyage et la collecte exclusive des preuves ne présentent pas de blocage statique identifié. Cette conclusion prépare une exécution contrôlée; elle ne signifie pas que TEST-12 a été exécuté ou réussi.

Confirmation : aucun test, serveur, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte; aucun fichier source ni résultat Jira/Xray n’a été modifié.
