# Phase 7A — audit statique et préflight TEST-14

Date : 2026-12-15  
Portée : lecture statique du mapping, du scénario Pickup, des fixtures, des gardes d’isolation et de la collecte de preuves. Aucun test ou serveur n’a été lancé; aucune base SQLite n’a été ouverte; aucun seed ni migration n’a été exécuté.

## Contrôles

| Contrôle | Résultat | Fichier/fonction | Justification |
|---|---|---|---|
| Mapping TEST-14 vers PHASE2C-AC-14.4 | PASS | `test/e2e/run-isolated.js`, `SCENARIO_FILTERS` et `runPlaywright()`; `test/e2e/phase-2c.spec.js` | Le mapping est déclaré dans `SCENARIO_FILTERS` (`TEST-14` → `PHASE2C-AC-14.4`) et cible `phase-2c.spec.js`. Dans la spec, le titre exact est `PHASE2C-AC-14.4 — Pickup choisi, persisté et affiché au détail`. Le mapping n’est pas déclaré dans la spec elle-même. |
| Filtre isolé vers le seul TEST-14 | PASS | `requestedScenario()`, `assertSafePlaywrightArgs()`, `playwrightArgs()` | Le runner accepte un seul filtre. `--grep TEST-14` est remplacé par le titre AC-14.4 échappé et la spec Phase 2C est lancée avec ce filtre. |
| Parcours Pickup et résultat UI | PASS | `test/e2e/phase-2c.spec.js`, test AC-14.4 | Le test inscrit un client synthétique, ajoute Pizza Soleil E2E, ouvre checkout, clique Pickup, cache l’adresse, clique Cash, soumet et attend HTTP 201. Il vérifie le titre « Retrait au restaurant » et le texte demandant de présenter le numéro de commande au comptoir. |
| Pickup sélectionné et type persisté | PASS | Test AC-14.4 | Le clic sélectionne `input[name="order_type"][value="pickup"]`; l’assertion SQL vérifie `order_type: 'pickup'`. Le détail UI de retrait est également exigé. Il n’y a cependant pas d’assertion `toBeChecked()` du radio. |
| Adresse non exigée pour Pickup | PASS | Test AC-14.4; `public/js/app.js`, `viewCheckout()` / `paintCheckout()` | La spec vérifie que `#addr-field` est masqué. L’export read-only vérifie aussi que la colonne `address` de la commande Pickup vaut `null`. |
| Absence de frais de livraison pour Pickup | NOT VERIFIED | Test AC-14.4; `orders.delivery_fee` | La spec ne vérifie pas que `delivery_fee` vaut zéro et ne vérifie pas l’absence de ligne/frais Livraison dans le reçu. La colonne existe dans le schéma `orders`, mais n’est pas lue par la requête de ce test. |
| Choix Cash et champs carte masqués | NOT VERIFIED | Test AC-14.4; `public/js/app.js`, `viewCheckout()` / `paintCheckout()` | Le scénario clique le label associé à `input[name="payment_method"][value="cash"]`, mais n’attend pas que le radio soit coché et ne vérifie pas que `#card-fields` est masqué. L’interface expose bien ces sélecteurs; la vérification Playwright manque dans ce test. |
| Mode et statut de paiement persistés | NOT VERIFIED | Test AC-14.4; `orders`, `payments` dans `server/lib/db.js` | La requête `inspectTestDatabase()` ne sélectionne que `order_type,address` depuis `orders`; elle ne lit ni `payment_method`/`payment_status`, ni la ligne de `payments`. Le scénario ne vérifie donc pas Cash/pending ni le montant associé, même si le clic Cash est prévu. |
| Réponses HTTP et contrôles négatifs | PASS | Test AC-14.4; fixture `isolated-app.js` | Le scénario attend la création de commande HTTP 201 et vérifie le résultat Pickup. Il ne comporte pas de cas API négatif séparé; l’absence d’adresse est vérifiée par champ masqué et valeur persistée `null`. Le fixture enregistre les réponses HTTP du navigateur et `page.request` pour l’artefact. |
| Données de démonstration synthétiques | PASS | `test/e2e/fixtures/test-data.js`, `seedTestDatabase()`; `server/lib/seed.js`, `seed()` | Le runner fixe le seed à PHASE-2C. Il crée un client sentinelle et un catalogue E2E synthétique, dont Pizza Soleil E2E (1234 centimes, stock 20); `register()` crée le client `phase2c-pickup@example.invalid`. L’admin synthétique de PHASE-2C est inutilisé. Le sentinelle fait éviter au seed régulier l’insertion des comptes/produits démo; son chemin non vide ne recherche que des noms de stock de démonstration. Toutes les écritures resteraient sur la DB temporaire gardée. |
| Nouvelle DB temporaire unique | PASS | `runFunctional()` / `assertNewTemporaryDb()` dans `run-isolated.js` | Le runner crée un runDir unique par `mkdtempSync()` dans le temp OS et réserve `mon-resto-e2e.sqlite`; il refuse un fichier DB existant ou hors de ce dossier. `DB_FILE` et `E2E_EXPECTED_DB_FILE` pointent vers cette DB. |
| Protection des DB existantes et de `data/` | PASS | `assertNewTemporaryDb()` et script enfant `bootScript` | Les chemins des deux DB protégées sont comparés, et tout chemin dans `data/` est refusé. Le parent valide avant le spawn; le script enfant répète les gardes avant `require('./server/lib/db')`, donc avant `DatabaseSync` et les migrations. |
| Serveur local sur port dynamique | PASS | Script enfant `bootScript`, `startServer()`; `playwright.config.js` | Le serveur écoute avec `app.listen(0, '127.0.0.1')`, puis valide l’adresse et le port libre avant `E2E_READY`. L’URL de Playwright doit être la même origine loopback; le port 3000 est rejeté. |
| Fichiers `.env` et secrets hérités | PASS | `safeEnvironment()`; `server/index.js` | L’environnement enfant est reconstruit par liste blanche, sans `DB_FILE` hérité, `NODE_OPTIONS` ni secrets. `server/index.js` ne charge `.env` qu’en entrée directe; il est importé via `node -e`. Aucun chargeur `.env.test` n’a été trouvé dans le périmètre inspecté. |
| Arrêt du serveur et nettoyage après arrêt | PASS | `runFunctional()`, `stopServer()`, `removeOwnedRunDirectory()` | Le runner envoie `E2E_STOP`, attend la sortie du processus, puis supprime seulement le chemin canonique du runDir temporaire capturé. L’enfant ferme serveur et DB avant d’émettre `E2E_STOPPED`. Ces fonctions prévoient le cycle; leur résultat réel restera à constater pendant l’exécution. |
| Dossier de preuves TEST-14 exclusif | PASS | `evidenceDirectory()`, `mkdirExclusive()`, `assertOwnedEvidenceDirectory()`, `writeExclusiveFile()` | Avec `E2E_COLLECT_XRAY_EVIDENCE=1`, le runner crée un dossier sous `test-results/xray-evidence/TEST-14/` avec timestamp, PID et aléa 128 bits. Création exclusive, contrôle des liens symboliques, validation d’appartenance et écritures `wx` empêchent collision et écrasement des preuves historiques. |
| Collecte des six preuves | PASS | `captureEvidenceScreenshot()`, `recordHttpEvidence()`, `inspectTestDatabase()` dans `isolated-app.js`; `copyEvidenceAttachments()` dans `run-isolated.js` | La spec demande une capture `commande-pickup-detail`, exportée sous `screenshots/xray-screenshot-commande-pickup-detail.png`. Le fixture attache les réponses HTTP, les snapshots SQLite en lecture seule sur la DB temporaire et les diagnostics navigateur. Le runner copie ces quatre artefacts puis crée `run.json` et `evidence.md`. Il s’agit de la capacité statique de collecte, pas de preuves déjà produites pour ce run. |
| Associations SCRUM-42 / SCRUM-14 dans Jira/Xray | NOT VERIFIED | Références fournies par la demande | Le code confirme le mapping vers AC-14.4, mais les liens Jira/Xray SCRUM-42 et SCRUM-14 n’ont pas été consultés. |

## Commande envisagée — non exécutée

Après ajout des assertions manquantes et autorisation de l’exécution, le filtre ciblé correspondant serait :

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-14
```

## Correction minimale proposée — non appliquée

Dans le seul test AC-14.4 : après le clic Cash, attendre `toBeChecked()` sur `input[name="payment_method"][value="cash"]` et `toBeHidden()` sur `#card-fields`. Étendre la lecture SQL de `orders` aux colonnes `payment_method`, `payment_status`, `delivery_fee` et `total`; lire aussi `order_id,method,status,amount` dans `payments`. Ajouter les attentes Cash/pending, `delivery_fee: 0` et égalité entre `payments.amount` et `orders.total`. Conserver les assertions Pickup, adresse `null`, HTTP 201 et détail de retrait. Aucun fichier n’a été modifié pour cette proposition.

## Conclusion

**NOT READY**

Les gardes d’isolation et la sélection de TEST-14 sont statiquement cohérentes. Des assertions demandées manquent toutefois : état Cash/champs carte, persistance du paiement et de son montant, et absence de frais de livraison. L’implémentation serveur indique comment Cash est persisté, mais cette revue ne remplace pas les assertions du scénario.

Confirmation : aucun test, serveur, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte; aucun fichier source ni résultat Jira/Xray n’a été modifié.
