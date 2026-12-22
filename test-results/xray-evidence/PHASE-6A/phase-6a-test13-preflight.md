# Phase 6A — audit statique et préflight TEST-13

Date : 2026-12-15  
Portée : lecture statique du runner, de la spec AC-14.3, des fixtures, des gardes DB/serveur et du mécanisme d’artefacts. Aucun test, serveur, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte.

## Contrôles

| Contrôle | Résultat | Fichier/fonction | Justification |
|---|---|---|---|
| Mapping TEST-13 vers AC-14.3 | PASS | `test/e2e/run-isolated.js`, `SCENARIO_FILTERS` | `TEST-13` mappe vers `PHASE2C-AC-14.3`. SCRUM-41 et SCRUM-14 sont les références communiquées dans la demande; aucune consultation Jira/Xray n’a été faite. |
| Spec Playwright et titre exact | PASS | `runPlaywright()` dans `run-isolated.js`; `test/e2e/phase-2c.spec.js` | TEST-13 cible `test/e2e/phase-2c.spec.js`; le titre est `PHASE2C-AC-14.3 — livraison persistée, frais et adresse obligatoire`. |
| Filtre limité à TEST-13 | PASS | `requestedScenario()`, `assertSafePlaywrightArgs()`, `playwrightArgs()` dans `run-isolated.js` | Le runner impose un seul filtre. `--grep TEST-13` est traduit en titre AC-14.3 échappé; seul le test ayant ce titre correspond dans la spec. |
| Préconditions et données synthétiques | PASS | `test/e2e/phase-2c.spec.js`, `register()` / `addItem()`; `test/e2e/fixtures/test-data.js`, `seedTestDatabase()` | Le premier client est créé par le formulaire avec une adresse de livraison synthétique saisie ensuite; un second client synthétique sans adresse sert au cas négatif. Les deux emails sont dans `example.invalid`. La fixture contient Pizza Soleil E2E à 1234 centimes, disponible avec stock initial de 20; les identifiants DB sont obtenus par l’API/le nom du produit, pas supposés à partir d’une base préexistante. Les données de compte et coordonnées sont des valeurs E2E fixes; aucun mot de passe n’est reproduit ici. |
| Seed E2E et seed de démonstration | PASS | `seedTestDatabase()`; `server/index.js`, `createApp()`; `server/lib/seed.js`, `seed()` | Le runner passe `E2E_SEED_SCENARIO=PHASE-2C`; le seed E2E écrit le sentinelle, le catalogue synthétique, un menu et un admin synthétique inutilisé par ce scénario. Le `seed()` ordinaire voit le sentinelle, ne crée pas les utilisateurs/produits standard et ne fait que rechercher les noms de produits démo pour leur stock; ces noms ne correspondent pas aux produits de fixture. Toute écriture associée cible la DB temporaire gardée. |
| Étapes de livraison, adresse et frais | PASS | `test/e2e/phase-2c.spec.js`, test AC-14.3; `server/lib/config.js` | Le test sélectionne Livraison, vérifie le champ adresse visible, saisit une adresse synthétique, puis vérifie sur le reçu la ligne Livraison et les frais lorsqu’ils sont non nuls. La config par défaut du serveur isolé est 300 centimes de frais et 5000 de seuil gratuit; le prix fixture de 1234 centimes implique des frais attendus de 300. La lecture seule de la commande vérifie `order_type: 'delivery'`, l’adresse exacte et `delivery_fee: expectedFee`. |
| Adresse obligatoire | PASS | `test/e2e/phase-2c.spec.js`, seconde partie du test AC-14.3 | Le second client sans adresse place un article au panier et soumet une commande delivery/cash sans adresse; le test attend HTTP 400 et l’erreur `Une adresse de livraison est requise`, puis vérifie que les totaux de commandes et paiements restent à un (ceux de la première commande uniquement). |
| Choix du mode de paiement Cash | PASS | `test/e2e/phase-2c.spec.js`, test AC-14.3 | Le scénario clique le label du radio `payment_method=cash`. C’est une étape présente dans le parcours; elle ne suffit pas à démontrer que l’état choisi ou sa persistance sont vérifiés. |
| Assertions de persistance du mode de paiement | NOT VERIFIED | `test/e2e/phase-2c.spec.js`, test AC-14.3 | Après HTTP 201, la spec ne vérifie que `created.id`, puis son snapshot SQL ne sélectionne que `id`, `order_type`, `address` et `delivery_fee`. Elle n’affirme ni `payment_method='cash'`, ni le statut de paiement, ni la ligne associée de `payments`; elle ne vérifie pas non plus que les champs carte sont masqués. Le corps HTTP peut contenir ces valeurs, mais le test ne les asserte pas. C’est un blocage si TEST-13 doit aussi prouver le paiement Cash demandé dans le scénario de cette phase. |
| Nouvelle DB temporaire | PASS | `runFunctional()` / `assertNewTemporaryDb()` dans `run-isolated.js` | `mkdtempSync()` crée un dossier de run OS unique; `mon-resto-e2e.sqlite` doit être absent et sous ce dossier. `DB_FILE` et `E2E_EXPECTED_DB_FILE` sont fixés à ce fichier temporaire. |
| Bases protégées et dossier `data/` | PASS | `assertNewTemporaryDb()` et script enfant `bootScript` dans `run-isolated.js` | Le garde parent compare les chemins résolus/canoniques et rejette explicitement `data/mon-resto.db`, `data/mon-resto-test.db` et tout chemin situé dans `data/`. Le script enfant répète le contrôle du DB temporaire et du fichier absent avant `require('./server/lib/db')`, donc avant `DatabaseSync` et les migrations. |
| Port et adresse du serveur | PASS | `bootScript`, `startServer()`; `playwright.config.js` | Le serveur est lancé sur le port 0 de `127.0.0.1`, puis son adresse et port libre sont vérifiés avant `E2E_READY`. La config Playwright exige la même origine loopback et refuse le port 3000. |
| Environnement et fichiers `.env` | PASS | `safeEnvironment()` dans `run-isolated.js`; `server/index.js` | Le runner construit l’environnement enfant par liste blanche et ne transmet ni `DB_FILE` parent, ni `NODE_OPTIONS`, ni secrets. `server/index.js` ne charge `.env` que lorsqu’il est l’entrée directe; il est importé depuis le script enfant `node -e`. Aucune référence de chargement `.env.test` n’a été trouvée dans le périmètre inspecté. |
| Branche paiement Cash sans fournisseur réel | PASS | `server/lib/orderService.js`, `createOrder()` / `chargeCard()`; `server/routes/customer.js`, POST `/orders` | `chargeCard()` n’est appelée que pour `method === 'card'`. Le chemin Cash place la commande et le paiement avec état pending dans la DB et n’appelle pas de fournisseur externe. |
| Arrêt serveur et nettoyage | PASS | `stopServer()`, `runFunctional()`, `removeOwnedRunDirectory()` dans `run-isolated.js` | Le runner envoie `E2E_STOP` et attend la sortie du processus; l’enfant ferme le serveur et la DB puis écrit `E2E_STOPPED`. La suppression est limitée au runDir canonique capturé sous le temp OS et n’est atteinte qu’après l’arrêt/la sortie du processus. |
| Dossier TEST-13 exclusif et preuves historiques | PASS | `evidenceDirectory()`, `mkdirExclusive()`, `assertOwnedEvidenceDirectory()`, `writeExclusiveFile()` | Si `E2E_COLLECT_XRAY_EVIDENCE=1`, un nouveau dossier sous `test-results/xray-evidence/TEST-13/` est créé avec timestamp, PID et 128 bits aléatoires. Les créations sont exclusives, les liens symboliques refusés et les fichiers écrits avec `wx`; les dossiers historiques ne sont pas remplacés ni supprimés. |
| Collecte des captures, HTTP, snapshots et diagnostics | PASS | `captureEvidenceScreenshot()`, `recordHttpEvidence()`, `inspectTestDatabase()` dans `isolated-app.js`; `copyEvidenceAttachments()` dans `run-isolated.js` | La spec demande la capture `commande-livraison-adresse-frais`. Le fixture collecte réponses navigateur et `page.request`, snapshots SQLite par ouverture en lecture seule strictement sur le DB temporaire, et diagnostics page/console/requêtes/réponses serveur. Les pièces jointes autorisées sont copiées dans le dossier unique et les résumés sont créés exclusivement. |
| Association SCRUM-41 / SCRUM-14 dans Jira/Xray | NOT VERIFIED | Références fournies par la demande | Le code mappe le test vers AC-14.3, mais l’association des tickets n’a pas été contrôlée dans Jira/Xray. |

## Parcours et commande envisagés

Le parcours cible est `TEST-13` → `PHASE2C-AC-14.3` → `test/e2e/phase-2c.spec.js`. Il crée deux clients synthétiques, vérifie une commande avec livraison, adresse et frais persistés, puis vérifie le refus d’une seconde commande sans adresse.

Commande correspondant au filtre attendu, non exécutée :

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-13
```

## Blocage et limites

- La couverture livraison/adresse/frais est explicitement assertée. Le Cash est sélectionné, mais TEST-13 n’affirme pas sa persistance. TEST-12 vérifie séparément Cash; cela ne prouve pas le champ Cash dans la commande de livraison de TEST-13.
- Pour couvrir toute la portée décrite dans cette phase, ajouter au scénario des assertions sur la sélection Cash et sur `payment_method`/`payment_status` de la commande ainsi que `method`/`status` de la ligne `payments`. Aucune correction n’a été appliquée conformément aux contraintes.
- La revue ne prouve pas le résultat d’exécution, le trafic ou le rendu réel. Les identifiants Jira ne sont pas vérifiés et les créations de preuves peuvent laisser un dossier unique incomplet si un run échoue pendant la collecte; les écritures exclusives empêchent alors l’écrasement d’un historique.

## Conclusion

**NOT READY — ISSUES FOUND**

Les gardes d’isolation, le mapping et les assertions de livraison sont statiquement cohérents. Le blocage est une lacune de couverture : selon la portée demandée ici, le paiement Cash n’est pas vérifié comme persisté dans la commande delivery. Cette conclusion ne concerne pas une défaillance SQLite ni un résultat d’exécution; aucun test n’a été exécuté.

Confirmation : aucun test, serveur, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte; aucun code source ni résultat Jira/Xray n’a été modifié.
