# Phase 9A — préflight statique de TEST-16

Date : 2026-12-15

## Périmètre

Lecture statique de `test/e2e/run-isolated.js`, `test/e2e/phase-2c.spec.js`, des fixtures E2E et des helpers d’isolation/preuve. Aucun test, serveur, seed, migration ou accès SQLite n’a été effectué. Aucun résultat Jira/Xray n’a été modifié.

## Parcours identifié

1. `SCENARIO_FILTERS` mappe `TEST-16` vers `PHASE2C-AC-13.2`; `specByScenario` choisit `test/e2e/phase-2c.spec.js`.
2. `requestedScenario()` accepte le filtre unique `--grep TEST-16`; `assertSafePlaywrightArgs()` le valide et `playwrightArgs()` le traduit en filtre exact du titre `PHASE2C-AC-13.2 — soumission checkout avec panier devenu vide`.
3. Le scénario enregistre un client synthétique via `register()`, ajoute le produit synthétique `Pizza Soleil E2E`, ouvre le checkout, vide le panier via `DELETE /api/cart`, puis soumet avec le mode Cash.
4. Il attend la réponse `POST /api/orders`, exige HTTP 400 et le corps `{ error: 'Votre panier est vide' }`, puis vérifie le même message dans l’interface.
5. L’inspection `inspectTestDatabase()` est protégée par `verifiedTestDatabasePath()` et ouvre la base du run avec `DatabaseSync(..., { readOnly: true })`. Après le refus, le scénario exige zéro commande et zéro paiement.

## Contrôles

| Contrôle | Résultat | Fichier/fonction | Justification |
|---|---|---|---|
| Mapping TEST-16 vers AC-13.2 et spec | PASS | `test/e2e/run-isolated.js`: `SCENARIO_FILTERS`, `specByScenario`, `requestedScenario`, `assertSafePlaywrightArgs`, `playwrightArgs` | TEST-16 cible le titre AC-13.2 dans `test/e2e/phase-2c.spec.js`; le runner n’accepte qu’un filtre `--grep`. |
| Panier vidé avant validation | PASS | `test/e2e/phase-2c.spec.js`, scénario AC-13.2 | Le scénario part d’un panier avec un article, appelle `DELETE /api/cart` avec le token client et exige HTTP 200 avant la soumission. Le POST ultérieur est explicitement refusé avec l’erreur métier « Votre panier est vide », confirmant le panier vide côté serveur au moment de la commande. Aucun GET cart distinct n’est effectué juste après le DELETE. |
| Tentative de validation et refus HTTP/UI | PASS | `test/e2e/phase-2c.spec.js` | La soumission `#pay-btn` est synchronisée avec `POST /api/orders`; le statut attendu est 400, le corps JSON doit contenir l’erreur exacte, et l’alerte UI doit afficher le même texte. |
| Aucune commande/paiement après refus | PASS | `test/e2e/phase-2c.spec.js`; `test/e2e/fixtures/test-data.js`: `seedTestDatabase`; `test/e2e/fixtures/isolated-app.js`: `inspectTestDatabase`, `verifiedTestDatabasePath` | Après le refus, le scénario lit les comptes SQLite et exige `{ orders: 0, payments: 0 }`. La DB neuve contient le sentinel qui fait ignorer le seed démo normal; le seed PHASE-2C ne crée ni commande ni paiement, donc les compteurs de départ sont statiquement à zéro. |
| Compteurs explicitement relevés avant et après | NOT VERIFIED | `test/e2e/phase-2c.spec.js`; `test/e2e/fixtures/test-data.js`: `seedTestDatabase` | Le zéro initial peut être déduit statiquement de la DB nouvellement créée et du seed, mais le scénario ne prend qu’un snapshot après le refus. Il ne conserve pas une paire de valeurs avant/après ni une assertion explicite d’égalité des compteurs. C’est une lacune par rapport au contrôle demandé de comparaison avant/après. |
| Données synthétiques et absence de paiement réel | PASS | `test/e2e/phase-2c.spec.js`; `test/e2e/fixtures/test-data.js` | Le client est créé avec un email `.invalid`, le produit et les catégories viennent du catalogue E2E synthétique. Le mode Cash est sélectionné, mais le POST échoue car le panier est vide; aucun paiement n’est accepté ou envoyé à un prestataire externe. |
| Base temporaire unique et DB protégées | PASS | `test/e2e/run-isolated.js`: `runFunctional`, `assertNewTemporaryDb`; fixture `verifiedTestDatabasePath` | Le runner crée un nouveau dossier `mkdtemp` sous le répertoire temporaire du système et une DB neuve dedans. Il refuse tout chemin dans `data/` et les chemins `data/mon-resto.db` / `data/mon-resto-test.db`. |
| Serveur loopback et port dynamique | PASS | `bootScript`, `startServer` dans `test/e2e/run-isolated.js` | Le serveur écoute sur `127.0.0.1` avec le port 0; le port attribué est vérifié avant `E2E_READY`. |
| Environnement enfant en liste blanche | PASS | `safeEnvironment` dans `test/e2e/run-isolated.js` | L’environnement est reconstruit à partir de variables système autorisées et variables E2E; les secrets hérités, `DB_FILE` hérité et `NODE_OPTIONS` ne sont pas transmis. |
| Arrêt et nettoyage du dossier propre au run | PASS | `runFunctional`, `stopServer`, `removeOwnedRunDirectory` | Le runner demande l’arrêt, attend la fin du processus et l’arrêt propre, puis vérifie le chemin canonique et l’appartenance du dossier temporaire avant de le supprimer. |
| Six preuves | PASS | `captureEvidenceScreenshot`, fixture `appPage`, `copyEvidenceAttachments`, `evidenceDirectory` | Le scénario demande une capture `checkout-panier-vide-message-refus`; le helper attache les réponses HTTP, snapshots SQLite et diagnostics. Le runner produit `run.json` et `evidence.md`. Les six artefacts sont screenshot, `http-responses.json`, `sqlite-checks.json`, `browser-diagnostics.json`, `run.json` et `evidence.md`. |
| Exclusivité des preuves TEST-16 | PASS | `evidenceDirectory`, `mkdirExclusive`, `writeExclusiveFile`, `assertOwnedEvidenceDirectory` dans `test/e2e/run-isolated.js` | Le run reçoit un nom unique (date, PID et aléa), le dossier est créé exclusivement et les écritures utilisent le mode exclusif `wx`; une collision ne remplace pas une preuve historique. L’existence de runs antérieurs sous TEST-16 n’a pas été nécessaire pour établir ce comportement. |
| Références Jira/Xray | NOT VERIFIED | Aucun accès Jira/Xray | Les références fournies (SCRUM-44, SCRUM-13, AC-13.2, SCRUM-39) sont reprises comme contexte utilisateur; leur présence et leur liaison dans Jira/Xray n’ont pas été consultées. |

## Correction minimale proposée

Dans le seul scénario AC-13.2, juste avant la validation de commande, relever en lecture seule les nombres de lignes de `orders` et `payments`. Après le refus, conserver l’assertion actuelle `{ orders: 0, payments: 0 }` et comparer également les valeurs finales aux compteurs initiaux. Cela rendrait la preuve avant/après explicite, en plus du seed qui garantit actuellement un état initial à zéro.

Aucune correction n’a été appliquée.

## Conclusion

**NOT READY**

Le parcours métier, le refus HTTP 400, le message UI, l’absence finale de commande/paiement, les données synthétiques et les gardes d’isolation sont cohérents. Le scénario ne relève toutefois pas explicitement les compteurs avant soumission, alors que le préflight demande les nombres avant et après. La valeur initiale zéro est seulement déduite de la création de DB neuve et du code du seed. Les références Jira/Xray n’ont pas été vérifiées directement.
