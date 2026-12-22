# Phase 4B — Plan du runner E2E isolé

Projet : Mon-Resto  
Périmètre : préparation de TEST-11 à TEST-16  
Type d’analyse : revue statique en lecture seule

## État de cette phase

Aucun code source n’a été modifié. Aucun scénario fonctionnel, test automatisé, serveur ou migration n’a été lancé. Aucune base SQLite n’a été ouverte ni modifiée. Aucun résultat Xray n’a été envoyé.

Ce document décrit les changements nécessaires avant toute exécution. Il ne certifie pas que le runner actuel prend déjà en charge TEST-11 à TEST-16 : à l’état examiné, il les refuse.

## Fichiers examinés

- `test/e2e/run-isolated.js` — sélection du scénario, préparation de la base et de l’environnement, démarrage du serveur E2E, Playwright, collecte des preuves et nettoyage.
- `test/e2e/fixtures/isolated-app.js` — fixture Playwright, validation de la DB et collecte de diagnostics/preuves.
- `playwright.config.js` — configuration Playwright et URL de base.
- `test/e2e/phase-2c.spec.js` — spécifications fonctionnelles correspondant aux six scénarios.
- `test/e2e/fixtures/test-data.js` — données synthétiques de seed utilisées par le runner et les scénarios.
- `package.json` — commandes de test E2E.
- `test/e2e/run-campaign.js` — campagne existante, examinée pour déterminer son périmètre.
- Spécifications et traçabilité Phase 3E : `test-results/xray-evidence/PHASE-3E/xray-missing-tests-specifications.md`, `scrum-38-structured-steps.md` et `traceability-matrix-phase-3e.md`.
- Éléments locaux Phase 2C consultés pour comprendre la forme des preuves antérieures. Ces preuves historiques ne constituent pas un résultat de la Phase 4.

Aucun contenu de secrets de `.env` n’est inclus dans ce rapport.

## Couverture des six Tests

Le runner doit accepter un seul identifiant Xray par invocation et l’associer au titre déjà présent dans `phase-2c.spec.js`.

| Test Xray | Scénario/spec existant | Story | Résumé |
|---|---|---|---|
| TEST-11 | PHASE2C-AC-11.3 | SCRUM-38 | Refus atomique d’une commande multi-articles si un article est insuffisant |
| TEST-12 | PHASE2C-AC-14.2 | SCRUM-40 | Paiement Cash choisi et persisté |
| TEST-13 | PHASE2C-AC-14.3 | SCRUM-41 | Livraison persistée, frais calculés et adresse requise |
| TEST-14 | PHASE2C-AC-14.4 | SCRUM-42 | Pickup persisté et affiché sans adresse de livraison |
| TEST-15 | PHASE2C-AC-09.1-09.2 | SCRUM-43 | Colonnes de stock administrateur et ajustement vérifiés |
| TEST-16 | PHASE2C-AC-13.2 | SCRUM-44 | Checkout refusé lorsque le panier est devenu vide |

Les cinq scénarios Phase 3E sont TEST-12 à TEST-16. TEST-11 est le scénario SCRUM-38 déjà spécifié et réutilisé; il ne faut pas le dupliquer. Les titres/tests fonctionnels sont déjà présents dans la spécification Phase 2C. Le travail nécessaire est leur sélection fiable par identifiant Xray et leur exécution via le processus isolé.

Pour TEST-15, le seed existant de la suite PHASE-2C prépare l’administrateur synthétique requis. Le runner doit donc séparer l’étiquette du rapport (`TEST-15`) de l’étiquette de seed (`PHASE-2C`), sans changer les scénarios métier.

## Adaptations à apporter avant exécution

### 1. `test/e2e/run-isolated.js`

- Ajouter TEST-11 à TEST-16 à la liste d’identifiants acceptés et les mapper chacun vers `phase-2c.spec.js` et son titre `PHASE2C-...` exact.
- Conserver distincts l’identifiant Xray affiché dans les preuves et le sélecteur de test Playwright; l’étiquette de seed doit rester PHASE-2C.
- Continuer à refuser zéro ou plusieurs identifiants de scénario dans un lancement.
- Créer un dossier temporaire unique par scénario et une nouvelle base absente, par exemple `<runDir>/mon-resto-e2e.sqlite`.
- Construire l’environnement du serveur à partir d’une liste blanche. Définir `DB_FILE` et `E2E_EXPECTED_DB_FILE` à la même base temporaire; ne pas hériter de `.env`, des variables DB héritées, de secrets ou de `NODE_OPTIONS`.
- Démarrer uniquement le serveur enfant possédé par le runner, sur `127.0.0.1` et port 0, puis transmettre à Playwright l’adresse effective retournée par ce serveur.
- Produire des dossiers de preuves uniques pour TEST-11 à TEST-16, sans écraser les preuves Phase 2C/Phase 3E.
- Vérifier le dossier temporaire canonique immédiatement avant tout nettoyage récursif, n’effacer que le dossier créé par cette invocation et inscrire le résultat réel du nettoyage dans les métadonnées après vérification.

### 2. `test/e2e/fixtures/isolated-app.js`

- Exécuter un précontrôle fail-closed avant la première navigation Playwright (`page.goto`).
- Vérifier que `DB_FILE` est absolu, identique à `E2E_EXPECTED_DB_FILE`, situé sous le `E2E_RUN_DIR` canonique créé par le runner et hors du dossier `data` du projet.
- Vérifier les chemins canoniques et les liens symboliques, et exclure explicitement les fichiers protégés `data/mon-resto.db` et `data/mon-resto-test.db`.
- Vérifier que l’URL reçue est exactement l’URL loopback du serveur E2E dédié, sur port dynamique, et qu’elle n’est pas `localhost:3000`.
- Conserver les contrôles existants d’ouverture SQLite en lecture seule et de filtrage des données sensibles dans les preuves.

### 3. `playwright.config.js`

- Exiger un marqueur d’exécution posé uniquement par le runner et une URL E2E valide.
- Valider une adresse loopback explicite (`127.0.0.1`) avec port attribué dynamiquement; refuser URL externe, port 3000 et configuration directe qui contournerait le runner.
- Garder le `baseURL` Playwright exclusivement égal à l’URL annoncée par le serveur isolé.

### Fichiers sans changement prévu

Aucun changement n’est identifié à ce stade pour `package.json`, `test/e2e/run-campaign.js`, `test/e2e/fixtures/test-data.js` ou `test/e2e/phase-2c.spec.js`. Le runner dédié est invoqué par la commande existante; le seed PHASE-2C peut être conservé en séparant son étiquette de celle des preuves.

## Mécanisme d’isolation attendu

1. Le runner crée avec `mkdtemp` un répertoire aléatoire neuf sous le répertoire temporaire système. Il vérifie son chemin canonique et confirme que le fichier DB cible n’existe pas.
2. Le serveur E2E enfant reçoit exclusivement les variables requises et non secrètes. Avant tout chargement de données, il confirme que `DB_FILE` égale `E2E_EXPECTED_DB_FILE`, que le chemin est dans le répertoire du run et que le fichier ne correspond à aucune base interdite.
3. Le serveur enfant écoute sur `127.0.0.1` avec port 0. Le runner attend son événement READY et ne donne à Playwright que l’URL obtenue de ce serveur.
4. La configuration et la fixture répètent les contrôles d’URL et de DB; un échec de précontrôle interrompt le run avant la première navigation.
5. Chaque scénario tourne dans sa propre invocation et sa propre DB. Aucun état entre TEST-11 et TEST-16 n’est partagé.
6. Les vérifications SQLite de preuve ouvrent la DB en lecture seule. Les captures et diagnostics restent filtrés. Aucune étape n’envoie de résultat à Jira/Xray.
7. Au terme du run, le runner arrête uniquement son serveur enfant, valide le chemin canonique du dossier temporaire qu’il a créé, supprime ce dossier seul et confirme sa disparition. Les dossiers persistants de preuves ne sont jamais inclus dans le nettoyage.

## Risques identifiés

- Le runner actuel ne reconnaît pas TEST-11 à TEST-16; toute tentative actuelle échouerait avant leur sélection.
- La fixture actuelle ne garantit pas que ses contrôles d’isolation précèdent la première navigation.
- La configuration Playwright actuelle ne démontre pas qu’une invocation directe utilise le serveur isolé plutôt qu’une autre URL.
- Les preuves doivent utiliser des répertoires uniques afin d’éviter l’écrasement des preuves déjà conservées.
- Le code actuel annonce le nettoyage temporaire dans les preuves avant que la suppression soit confirmée; cette métadonnée doit être corrigée.
- L’environnement du serveur standard ne doit pas être réutilisé : son chemin DB par défaut ou configuré peut désigner une base interdite. Le serveur existant sur le port 3000 est explicitement hors périmètre.
- Le seed de l’administrateur synthétique nécessaire à TEST-15 dépend de l’étiquette PHASE-2C; confondre étiquette de scénario, d’exécution et de seed peut rendre le scénario non préparé ou les preuves mal identifiées.

## Vérifications et commandes prévues

Aucune commande de test n’a été lancée dans cette phase. La revue a été statique.

Après une implémentation distinctement autorisée, contrôle syntaxique uniquement :

```powershell
node --check test/e2e/run-isolated.js
node --check test/e2e/fixtures/isolated-app.js
node --check playwright.config.js
```

Les exécutions fonctionnelles restent à faire dans une phase autorisée séparément, une invocation par scénario, par exemple :

```powershell
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
npm run test:e2e -- --grep TEST-11
# Répéter dans des invocations distinctes pour TEST-12, TEST-13,
# TEST-14, TEST-15 et TEST-16.
```

Ces commandes d’exécution ne sont pas lancées ni autorisées par le présent plan.

## Contrôles de sécurité à valider à l’implémentation

- Aucun accès, lecture, seed, migration ou modification des deux DB interdites.
- Aucun accès aux secrets `.env`; l’environnement enfant n’hérite pas de variables non explicitement autorisées.
- Pas de réutilisation ni de redémarrage du serveur standard.
- Refus avant navigation si une variable manque, si les chemins ne concordent pas, si le DB est préexistante/hors run ou si l’URL n’est pas le serveur loopback isolé.
- Port dynamique, processus enfant détenu par le runner et arrêt limité à ce processus.
- SQLite de preuve en lecture seule; aucune assertion Xray PASS ne découle des seules preuves locales.
- Preuves persistantes uniques, filtrées et jamais supprimées par le nettoyage du dossier temporaire.
- Nettoyage limité au répertoire temporaire créé par le run, après contrôle canonique; échec de nettoyage visible comme tel.

## Conclusion

**SAFE DESIGN**

Cette conclusion concerne le plan d’architecture proposé. Le runner actuel n’est pas encore prêt pour TEST-11 à TEST-16; aucune adaptation de code ni exécution Phase 4 n’a été réalisée dans cette phase.
