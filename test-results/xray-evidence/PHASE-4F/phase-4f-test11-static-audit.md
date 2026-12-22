# Phase 4F — audit statique ciblé de TEST-11

Date : 2026-12-14  
Projet : Mon-Resto  
Périmètre : sélection, fixtures, serveur/routes utilisés, isolation SQLite, assertions, génération des preuves et nettoyage du parcours TEST-11.

## Méthode et limites

Audit statique du code uniquement. Le résultat de boot-only décrit dans la demande est pris comme contexte fourni, pas comme une observation de cet audit. Aucun serveur, scénario, test Playwright, seed, migration ou accès à une base SQLite n’a été effectué. Aucun mot de passe, jeton ou secret réel n’est reproduit ici.

Les références SCRUM-38, SCRUM-11 et Xray sont celles fournies dans la demande. Les fichiers du dépôt permettent de confirmer le scénario local TEST-11 et son filtre Phase 2C; ils ne contiennent pas de vérification indépendante de Jira/Xray.

## Parcours exact d’exécution

1. La commande isolée proposée plus bas passe les arguments `--grep TEST-11` à `run-isolated.js`. `requestedScenario()` identifie TEST-11; `assertSafePlaywrightArgs()` n’accepte qu’un sélecteur unique correspondant.
2. `runFunctional()` crée un runDir OS-temporaire et `mon-resto-e2e.sqlite`. `assertNewTemporaryDb()` refuse un fichier préexistant, les bases protégées et toute destination sous le `data/` du projet.
3. `safeEnvironment()` transmet le chemin DB temporaire comme `DB_FILE` et `E2E_EXPECTED_DB_FILE`. Le serveur enfant valide à nouveau le chemin avant d’importer `server/lib/db.js`; Playwright et `isolated-app.js` contrôlent encore l’isolation avant les vérifications DB.
4. La sélection TEST-11 définit `E2E_SCENARIO=TEST-11` et, par son mapping, `E2E_SEED_SCENARIO=PHASE-2C`. Le serveur enfant exécute `seedTestDatabase(db, { scenario: 'PHASE-2C' })`, puis appelle `createApp()`.
5. Le seed général de `createApp()` s’exécute aussi. Le compte sentinelle de la fixture fait prendre à `seed()` la branche base non vide; elle appelle `ensureDemoStock()` sur les noms de démo génériques, qui ne correspondent pas aux noms E2E. Les opérations restent sur la DB temporaire.
6. `runPlaywright()` sélectionne `test/e2e/phase-2c.spec.js` pour TEST-11 et `playwrightArgs()` remplace le filtre logique `TEST-11` par le titre exact `PHASE2C-AC-11.3`. La configuration vérifie la cohérence scénario/seed et l’URL loopback.
7. Le scénario inscrit un client synthétique, ajoute deux articles au panier, se connecte comme administrateur synthétique, met le stock du second article à zéro, prend un snapshot SQLite, soumet une commande de retrait avec paiement Cash, puis compare l’état SQLite après le refus.
8. Avec `E2E_COLLECT_XRAY_EVIDENCE=1`, les pièces jointes du run sont copiées vers `test-results/xray-evidence/TEST-11/<label-ui>/`; ensuite le serveur est arrêté et le runDir temporaire possédé par le runner est supprimé.

## Mapping, fixtures et données attendues

- Mapping de code : `TEST-11` → `PHASE2C-AC-11.3`; spec : `test/e2e/phase-2c.spec.js`; titre Playwright : `PHASE2C-AC-11.3 — refus atomique d’un panier multi-articles`.
- Le seed pour TEST-11 est **PHASE-2C**, pas TEST-11. La fixture crée un compte sentinelle client, trois catégories E2E, trois articles E2E avec stock initial de 20 chacun et un menu composé. Le menu n’est pas utilisé par ce scénario.
- Rôles et identifiants nécessaires : le client sentinelle `catalog-fixture@example.invalid` (fixture), l’administrateur `textsql-admin@example.invalid` (fixture PHASE-2C), et le client créé par le scénario `phase2c-atomic@example.invalid`. Les deux derniers sont les comptes employés pour l’ajustement de stock et le panier; leurs mots de passe synthétiques ne sont pas reproduits. Aucun compte réel n’est attendu.
- Les articles recherchés par nom sont `Pizza Soleil E2E` et `Salade Verte E2E`. Leurs IDs sont lus dans `/api/items`, puis utilisés dynamiquement; aucun ID métier préexistant n’est supposé.
- Préconditions vérifiées par les assertions avant la requête : zéro commande, zéro paiement, pizza à 20 unités, salade à 0 unité, aucune réservation, et un mouvement de stock correspondant à l’ajustement administrateur. La DB est neuve; ces états viennent des migrations et fixtures, pas des bases du projet.
- Le scénario s’attend à un HTTP 409 avec un message contenant `Stock indisponible` et le nom du second article. Le snapshot postérieur doit être identique au snapshot antérieur, ce qui vérifie l’absence de commande/paiement et l’absence de changement supplémentaire du stock/réservations/mouvements.
- Dépendance à d’autres scénarios : aucune dépendance à une exécution antérieure. Le seed PHASE-2C partage une fixture commune, mais crée sa propre DB pour ce run. Il ajoute un utilisateur admin de la suite Text-to-SQL qui n’est pas nécessaire au test; il sert de donnée commune de fixture et n’implique pas l’exécution de TEST-10.

## Contrôles

| Contrôle | Résultat | Fichier/fonction | Justification |
| -------- | -------- | ---------------- | ------------- |
| Sélection du scénario TEST-11 | PASS | `test/e2e/run-isolated.js` — `requestedScenario`, `assertSafePlaywrightArgs`, `runFunctional` | `--grep TEST-11` est le sélecteur supporté; le runner valide un seul filtre avant de créer le runDir et transmet `E2E_SCENARIO=TEST-11`. |
| Mapping vers PHASE2C-AC-11.3 | PASS | `run-isolated.js` — `SCENARIO_FILTERS`, `playwrightArgs`, `runPlaywright` | La table associe TEST-11 au filtre `PHASE2C-AC-11.3`; TEST-11 utilise `phase-2c.spec.js` et le filtre est substitué au lancement de Playwright. |
| Concordance du filtre avec le titre du test | PASS | `test/e2e/phase-2c.spec.js` — test `PHASE2C-AC-11.3` | Le titre Playwright contient exactement le filtre transmis. Le grep cible ce test précis dans le fichier de spec. |
| Référence Jira/Xray SCRUM-38 / SCRUM-11 | NOT VERIFIED | Dépôt inspecté — métadonnées locales | Ces associations proviennent du contexte fourni; aucun lien/API/export Jira/Xray n’a été inspecté ou appelé. Le code confirme uniquement TEST-11 et AC-11.3 localement. |
| Fixture synthétique et préconditions identifiées | PASS | `test/e2e/fixtures/test-data.js` — `TEST_CATALOG`, `seedTestDatabase`, `seedTextSqlUiScenario`; spec TEST-11 | Catégories, produits, prix, stocks et utilisateurs créés sont codés comme données E2E; les comptes de test utilisent des identifiants synthétiques. Le test lit les IDs par nom et vérifie les comptes/états initiaux requis. |
| Seed général ne complète pas le catalogue de démo sur ce run | PASS | `server/index.js` — `createApp`; `server/lib/seed.js` — `seed`, `ensureDemoStock`; fixture `seedTestDatabase` | Le sentinelle inséré avant `createApp()` rend `users.count > 0`; le seed général saute le catalogue complet et appelle seulement `ensureDemoStock()`. Les noms E2E ne figurent pas dans `DEMO_ITEM_NAMES`. Cette fonction seed est néanmoins appelée, sur la DB temporaire. |
| TEST-11 utilise exclusivement une DB neuve temporaire | PASS | `run-isolated.js` — `assertNewTemporaryDb`, `safeEnvironment`; script enfant; `playwright.config.js`; `isolated-app.js` — `verifiedTestDatabasePath` | Le runner crée un nouveau fichier sous un runDir OS-temporaire; le parent, l’enfant, la config Playwright et le fixture d’inspection vérifient que les chemins concordent et restent hors de `data/`. |
| `data/mon-resto.db`, `data/mon-resto-test.db` et tout `data/` non ouverts | PASS | `run-isolated.js` — `assertNewTemporaryDb`; `server/lib/db.js` — `assertBootOnlyMigrationTarget`; `playwright.config.js`; `isolated-app.js` | Le `DB_FILE` passé au processus serveur désigne le nouveau fichier du runDir; les gardes excluent les deux chemins protégés et toute cible dans `data/`. L’inspection SQLite du test ouvre le fichier validé avec `readOnly: true`. |
| Aucun seed n’écrit dans une base protégée | PASS | `run-isolated.js` — branche seed de `bootScript`; fixture `seedTestDatabase`; `server/index.js` — `createApp`; `server/lib/db.js` | Le seed de test reçoit l’instance DB importée après les gardes, tandis que le seed général utilise le même module/instance dans le processus serveur. Les deux chemins DB ont déjà été fixés et validés comme temporaires avant l’import. |
| Migrations et fixtures bornées à la DB temporaire | PASS | `server/lib/db.js` — garde avant `DatabaseSync`; runner — `assertNewTemporaryDb` | Le runner transmet le chemin temporaire avant le démarrage du serveur; `db.js` vérifie le chemin avant `DatabaseSync` et les migrations. Les fixtures reçoivent ensuite cette même instance `db`. |
| Aucun `.env` ou secret de production nécessaire | PASS | `run-isolated.js` — `safeEnvironment`; `server/index.js`; `server/lib/auth.js` — `loadSecret` | L’environnement enfant est une liste blanche sans `NODE_OPTIONS` ni secrets applicatifs. L’index n’appelle `loadEnvFile` que si lancé comme module principal; le serveur est chargé par le script enfant. `auth` génère au besoin un secret aléatoire dans le dossier de la DB temporaire, supprimé avec le runDir. Les identifiants de fixture sont synthétiques. |
| Aucun appel à un service externe dans le chemin navigateur TEST-11 | FAIL | `public/index.html` — liens/preconnect Google Fonts; `isolated-app.js` — `page.goto('/')` | Le fixture ouvre `/`; la page HTML demande des connexions et feuilles de style à `fonts.googleapis.com` et `fonts.gstatic.com`. Le code ordonne donc une requête externe potentielle. La réussite effective de ces requêtes n’a pas été observée en audit statique. |
| Aucun vrai moyen de paiement utilisé | PASS | Spec TEST-11; `server/routes/customer.js` — `POST /orders`; `server/lib/orderService.js` — `createOrder` | Le POST de TEST-11 utilise `payment_method: 'cash'` et le stock insuffisant est détecté avant insertion de commande/paiement. La branche `chargeCard()` est réservée à `card`; elle n’est pas sollicitée par ce scénario. Aucun fournisseur de paiement externe n’est appelé par ce chemin. |
| Assertions conformes à l’objectif d’atomicité | PASS | `phase-2c.spec.js` — TEST-11; `server/lib/orderService.js` — `createOrder`; `server/lib/stock.js` — `checkAvailability` | Le scénario force le stock du second article à zéro, exige HTTP 409 et un message de rupture, puis exige l’égalité complète des snapshots avant/après. Le service revérifie le stock avant d’insérer l’ordre ou le paiement. |
| Preuves rangées dans un nouveau dossier et sans écraser l’historique | FAIL | `run-isolated.js` — `evidenceDirectory`, `copyEvidenceAttachments` | Le libellé `ui-<date>-<pid>-<random>` réduit fortement les collisions, mais `mkdirSync(..., { recursive: true })` réutilise une destination existante; les fichiers `run.json`, `evidence.md` et captures sont ensuite écrits avec `writeFileSync`. De plus, `isInside()` vérifie le chemin lexical, sans résoudre/valider un éventuel lien symbolique `TEST-11` (ou le dossier de run) avant écriture. Une collision, un dossier précréé ou un symlink peut donc entraîner remplacement ou sortie du répertoire attendu. |
| Nettoyage limité aux ressources du run | PASS | `run-isolated.js` — `stopServer`, `removeOwnedRunDirectory`, `runFunctional` | Après la fin du test, le runner demande l’arrêt du serveur et attend la fin du processus avant suppression. La suppression récursive vérifie que le chemin canonique est le dossier capturé, enfant direct de temp, avec le préfixe du runner, et refuse un lien symbolique. Les preuves Xray ne sont pas dans ce runDir et ne sont pas nettoyées. |
| Copie conditionnelle de preuves locales | PASS | `run-isolated.js` — `evidenceDirectory`, `copyEvidenceAttachments`, `updateCleanupEvidence`; `isolated-app.js` — attaches et `sanitizeEvidence` | La collecte Xray n’est activée que si `E2E_COLLECT_XRAY_EVIDENCE=1`. Les réponses HTTP et inspections SQLite sont attachées; les captures sont masquées avant attachement. Le runner copie les noms d’attachement autorisés dans le dossier TEST-11 et écrit `run.json`/`evidence.md`. La sûreté anti-écrasement de la destination reste en échec ci-dessus. |
| Chemin de nettoyage sans suppression d’une autre DB | PASS | `run-isolated.js` — `removeOwnedRunDirectory` | Le nettoyage cible seulement le runDir temporaire capturé, pas `data/` ni le dossier Xray. Le serveur est attendu à l’arrêt avant l’appel de suppression. Une course avec un acteur modifiant simultanément temp reste une limite statique. |

## Risques résiduels et corrections à prévoir

1. **Requêtes externes de polices** : retirer les preconnect/liens Google Fonts du parcours E2E ou servir les polices localement. Ajouter ensuite une règle de contrôle réseau E2E si l’absence de trafic externe doit être garantie.
2. **Écriture des preuves** : canonicaliser et vérifier le vrai chemin de la racine/scénario/destination après résolution des liens; refuser tout symlink; créer le dossier de run de façon exclusive et échouer s’il existe déjà. Éviter toute écriture qui tronque un fichier historique.
3. **Répertoire de campagne hérité** : `E2E_CAMPAIGN_DIR`, s’il est défini dans l’environnement parent, active une copie d’artefacts d’échec vers `test-results/campaigns`. La commande proposée ci-dessous le retire de l’environnement PowerShell pour limiter le run à sa preuve Xray propre.
4. **Course temporelle** : les chemins DB/temp sont contrôlés à plusieurs niveaux, mais une revue statique ne peut pas prouver l’absence de remplacement concurrent entre validation et ouverture/suppression.

Les corrections ci-dessus ne sont pas appliquées dans le cadre de cet audit.

## Commande à proposer après autorisation

À exécuter dans PowerShell, depuis la racine du projet, après correction/acceptation des points bloquants et autorisation explicite du lancement :

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-11
```

Cette commande n’a pas été exécutée dans le présent audit.

## Conclusion

**NOT SAFE TO RUN TEST-11**

Les gardes DB, le mapping, le seed synthétique, les assertions et le nettoyage du run sont statiquement cohérents. Toutefois, le chemin de page demande des ressources Google Fonts externes et le chemin de preuve ne garantit ni une création exclusive ni l’absence de symlink/réutilisation d’un dossier historique. Ces deux contrôles obligatoires échouent; corriger ces points avant de proposer l’exécution avec génération de preuves. Cette conclusion n’est pas une preuve d’exécution réussie.

Confirmation : aucun serveur, scénario, test Playwright, seed, migration ou accès à une base SQLite n’a été effectué pendant cet audit.
