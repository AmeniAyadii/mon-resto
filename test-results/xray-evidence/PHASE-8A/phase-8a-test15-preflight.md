# Phase 8A — préflight statique de TEST-15

Date : 2026-12-15

## Périmètre et méthode

Audit en lecture seule des fichiers du scénario, du runner, de ses fixtures, du helper E2E, de la route admin et du rendu de stock. Aucun serveur, scénario, test, seed ou migration n’a été lancé. Aucune base SQLite n’a été ouverte. Aucun accès Jira/Xray n’a été effectué.

## Parcours exact

1. `node test/e2e/run-isolated.js --grep TEST-15` identifie TEST-15 dans `SCENARIO_FILTERS` et le mappe vers `PHASE2C-AC-09.1-09.2`.
2. `specByScenario` choisit `test/e2e/phase-2c.spec.js`; `playwrightArgs()` remplace le filtre par le titre exact échappé. `assertSafePlaywrightArgs()` n’accepte qu’un seul sélecteur correspondant au scénario choisi.
3. Le runner crée un répertoire neuf dans le répertoire temporaire du système et choisit `mon-resto-e2e.sqlite`. `assertNewTemporaryDb()` refuse une DB hors du run, sous `data/`, ou égale à `data/mon-resto.db` / `data/mon-resto-test.db`.
4. L’environnement du processus enfant est construit par `safeEnvironment()` à partir d’une liste blanche. Il reçoit `NODE_ENV=test`, le chemin DB contrôlé et les variables E2E nécessaires; les secrets hérités et `NODE_OPTIONS` ne sont pas transmis.
5. Le serveur de test démarre dans le processus enfant sur `127.0.0.1` avec `listen(0, ...)`; le port attribué est validé avant `E2E_READY`. Après Playwright, le runner demande l’arrêt, attend la confirmation d’arrêt propre, puis ne supprime que le répertoire temporaire canonique créé par ce run.
6. Le seed `PHASE-2C` peuple la DB temporaire avec les fixtures synthétiques; il crée l’administrateur utilisé par le scénario. Le scénario consulte `/api/admin/stock`, modifie la quantité de `Pizza Soleil E2E`, vérifie le PATCH et le mouvement d’ajustement, puis vérifie l’interface actualisée.

## Contrôles

| Contrôle | Résultat | Fichier/fonction | Justification |
|---|---|---|---|
| Mapping TEST-15 → AC-09.1/09.2 et sélection de la spec | PASS | `test/e2e/run-isolated.js`: `SCENARIO_FILTERS`, `specByScenario`, `playwrightArgs`, `assertSafePlaywrightArgs` | TEST-15 mappe exactement vers `PHASE2C-AC-09.1-09.2`; la spec est `phase-2c.spec.js` et le runner limite les arguments à un seul `--grep`. |
| Consultation admin et colonnes physique, réservé, disponible | PASS | `test/e2e/phase-2c.spec.js`, scénario AC-09.1-09.2 | Le scénario se connecte avec le compte admin synthétique, vérifie le titre et les trois en-têtes. La ligne Pizza est confrontée aux données de `/api/admin/stock`. |
| Stock initial affiché | PASS | `test/e2e/phase-2c.spec.js`; `public/js/app.js`: `adminStock`, `renderAdminStockTable` | Le champ physique et les cellules réservé/disponible sont comparés à `apiBefore`. Le seed établit 20 unités pour Pizza dans ce scénario. Le test ne fixe pas séparément la valeur initiale à 20 : il vérifie la cohérence UI/API. |
| Ajustement par l’administrateur et mise à jour de l’interface | PASS | `test/e2e/phase-2c.spec.js`; `public/js/app.js`: handler `stock-save`, `adminStock` | Le scénario diminue la quantité de deux, vérifie la réponse PATCH HTTP 200 avec quantité/réservé/disponible attendus, puis attend les valeurs UI rechargées et le mouvement affiché. |
| Consultation HTTP : code et contenu explicitement assertés | NOT VERIFIED | `test/e2e/phase-2c.spec.js`; fixture `recordHttpEvidence` | Le scénario lit le JSON de GET `/api/admin/stock` et utilise l’entrée Pizza, mais ne fait pas d’assertion explicite sur le code HTTP ni sur la présence de l’entrée avant de l’utiliser. Le helper archive la réponse observée, sans transformer cela en assertion du scénario. |
| Modification HTTP : code et contenu | PASS | `test/e2e/phase-2c.spec.js`, scénario AC-09.1-09.2 | Le PATCH `/api/admin/stock/items/:id` est attendu, son statut doit être 200 et son corps est comparé à la quantité diminuée de deux, au réservé inchangé et au disponible recalculé. |
| Quantité finale persistée directement dans SQLite | NOT VERIFIED | `test/e2e/phase-2c.spec.js`; fixture `inspectTestDatabase` | L’inspection en lecture seule ne sélectionne que `stock_movements` et vérifie `type='adjustment'`, `quantity=-2`. Elle ne relit pas `stock.quantity` après modification et ne compare donc pas la valeur stockée à la réponse PATCH. |
| Accès admin et refus non-admin | NOT VERIFIED | `test/e2e/phase-2c.spec.js`; `server/routes/admin.js`, `server/lib/auth.js` | Le scénario prouve le parcours admin réussi, mais n’essaie pas d’appeler l’opération comme client ou anonyme. Le code protège les routes admin avec `requireAuth` et `requireAdmin` (401 sans session, 403 sans rôle admin); ce comportement n’est pas exercé par TEST-15. |
| Fixtures synthétiques et données nécessaires | PASS | `test/e2e/fixtures/test-data.js`: `TEST_CATALOG`, `seedTestDatabase`, `seedTextSqlUiScenario` | Les produits, catégories, menu, stock et compte admin sont créés dans la DB passée au seed. L’article ciblé est `Pizza Soleil E2E`, identifiant numérique attribué à l’insertion, quantité initiale 20, réservé 0, seuil 3. L’admin synthétique est `textsql-admin@example.invalid`; son mot de passe est une constante E2E du code, non un secret réel. Aucun jeu de données préexistant n’est requis. |
| DB temporaire et chemins protégés | PASS | `test/e2e/run-isolated.js`: `runFunctional`, `assertNewTemporaryDb`; `test/e2e/fixtures/isolated-app.js`: `verifiedTestDatabasePath` | Les gardes imposent un fichier neuf dans le dossier temporaire dédié, hors de `data/`, et rejettent les deux chemins protégés. L’inspection fixture est en lecture seule et revérifie le chemin du run. |
| Hôte loopback, port dynamique et environnement enfant | PASS | `bootScript`, `safeEnvironment`, `startServer` dans `test/e2e/run-isolated.js` | Le serveur écoute sur `127.0.0.1` et le port 0; le port attribué est contrôlé. L’environnement enfant est explicitement reconstruit sur liste blanche et ne charge pas de `.env` par héritage. |
| Arrêt propre et nettoyage borné au run | PASS | `runFunctional`, `stopServer`, `removeOwnedRunDirectory` dans `test/e2e/run-isolated.js` | Le runner attend l’arrêt du processus, enregistre l’état d’arrêt, puis vérifie le chemin canonique et le nom du répertoire temporaire possédé avant suppression. |
| Six preuves TEST-15 et capture | PASS | `captureEvidenceScreenshot`, fixture `appPage`, `copyEvidenceAttachments`, `evidenceDirectory` | Le scénario appelle la capture `admin-stock-physique-reserve-disponible-ajustement`. La fixture attache réponses HTTP, snapshots SQLite filtrés et diagnostics; le runner crée `run.json` et `evidence.md`, soit les six fichiers demandés. |
| Exclusivité et préservation des preuves historiques | PASS | `evidenceDirectory`, `mkdirExclusive`, `writeExclusiveFile`, `assertOwnedEvidenceDirectory` dans `test/e2e/run-isolated.js` | Un répertoire de run unique est créé exclusivement sous `TEST-15`; collisions et liens symboliques sont refusés. Les fichiers utilisent une écriture exclusive (`wx`), sans remplacement des preuves existantes. |
| Traçabilité Jira/Xray | NOT VERIFIED | Aucun accès Jira/Xray pendant cet audit | Les références fournies (SCRUM-43, SCRUM-9, AC-09.1/09.2, SCRUM-39) sont rapportées comme contexte utilisateur; leur mapping réel dans Jira/Xray n’a pas été consulté. |

## Données et limites

- Le scénario utilise seulement le catalogue synthétique de la fixture : les catégories E2E et `Pizza Soleil E2E`. L’ID produit est attribué à l’insertion dans la nouvelle DB; aucun ID réel codé en dur n’est utilisé.
- Pour le seed `PHASE-2C`, le produit Pizza reçoit `quantity=20`, `reserved=0` et `low_stock_threshold=3`. La fixture ajoute également le compte administrateur `textsql-admin@example.invalid` via `seedTextSqlUiScenario()`.
- L’interface affiche d’abord la valeur reçue de GET `/api/admin/stock`. Le PATCH vérifie sa réponse et la nouvelle valeur affichée. Le snapshot SQLite porte uniquement sur le journal des mouvements, pas sur la quantité finale dans `stock`.
- L’absence de test négatif non-admin ne démontre pas une faille de contrôle d’accès : la route est protégée dans le code. Cela laisse toutefois le refus non-admin non vérifié par ce scénario.
- L’audit statique n’établit aucun résultat d’exécution ni ne valide le comportement réel de la page, du serveur ou des preuves qui seraient créées lors d’un futur run.

## Correction minimale proposée

Avant exécution, compléter uniquement le scénario TEST-15 pour :

1. Vérifier le statut 200 et la présence de `Pizza Soleil E2E` dans la réponse GET de consultation.
2. Après le PATCH, relire en lecture seule `stock.quantity` pour l’`item_id` ciblé et comparer cette valeur à `apiAfter.quantity` (et, si souhaité, archiver quantité avant/après dans le snapshot).
3. Ajouter un appel PATCH sans privilège admin et vérifier le refus attendu (401 sans session ou 403 avec un compte client), puis confirmer que le stock reste inchangé. Ce point étend la couverture du scénario; les middlewares d’accès existent déjà dans le code.

Aucune correction n’a été appliquée.

## Conclusion

**NOT READY**

La persistance de la quantité finale en SQLite et l’assertion explicite de la réponse GET ne sont pas vérifiées par TEST-15. L’accès non-admin n’est pas couvert par le scénario. Aucun test, serveur, accès SQLite, seed ou migration n’a été exécuté pendant cet audit.
