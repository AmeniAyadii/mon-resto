# Phase 4C — Audit Git et préflight de validation technique

Projet : Mon-Resto  
Périmètre : audit en lecture seule avant validation isolée  
Verdict : **NOT READY**

## Portée et actions

L’audit a consulté l’état Git, les différences versionnées, la liste des fichiers non suivis, les trois fichiers du runner et le code d’initialisation SQLite nécessaire pour préparer le préflight.

Aucun test, serveur, seed, migration, scénario, commande npm ou connexion Jira/Xray n’a été lancé. Aucun fichier source, résultat historique ou base n’a été modifié par l’audit. Le seul fichier créé après l’audit est le présent rapport.

Aucun secret de `.env` n’a été lu. Les deux bases SQLite interdites n’ont pas été ouvertes ni consultées.

## 1. État Git

- Racine : `D:/Projet_restaurant/Projet-resto-version3/mon-resto`
- Branche : `feature/mon-resto-v2`
- HEAD : `6c510242bda43c004dfc6943420993ee97db5662`, identique à `main` et `origin/main` (`MONRESTO-INIT`).
- Aucun changement n’est staged.
- `git status --short` signale 19 fichiers suivis modifiés et 261 fichiers non suivis.

Fichiers suivis modifiés :

- Racine : `.env.example`, `.gitignore`, `README.md`, `package.json`, `package-lock.json`.
- Interface : `public/css/premium.css`, `public/css/style.css`, `public/index.html`, `public/js/app.js`.
- Serveur : `server/index.js`, `server/lib/auth.js`, `server/lib/cart.js`, `server/lib/db.js`, `server/lib/seed.js`, `server/lib/util.js`, `server/routes/admin.js`, `server/routes/customer.js`, `server/routes/public.js`.
- Tests : `test/api.test.js`.

Résumé des différences suivies :

- `package.json` ajoute les commandes de simulation et E2E, Playwright et des dépendances associées.
- `server/` ajoute notamment les migrations de schéma, la gestion de stock/réservation, l’historique et les transitions de commande, des contrôles d’accès et de nouvelles routes.
- `package-lock.json` est aussi modifié.
- Ces changements sont hors du périmètre de l’implémentation Phase 4B.

Fichiers non suivis (261 au total), regroupés par chemin :

- `ai-service/` : 3 fichiers.
- `ml/` : 6 fichiers.
- `playwright.config.js` : 1 fichier.
- `public/css/` : 1; `public/images/` : 10; `public/js/` : 2.
- `scripts/` : 1.
- `server/lib/` : 10; `server/routes/` : 2.
- `test/e2e/` : 10; tests à la racine de `test/` : 9.
- `test-results/xray-evidence/` : 206 fichiers, dont les preuves historiques et les rapports de phases antérieures.

Les trois fichiers du runner examinés sont non suivis par la branche : `playwright.config.js`, `test/e2e/run-isolated.js` et `test/e2e/fixtures/isolated-app.js`. Par conséquent, `git diff` contre HEAD ne donne pas leur diff de contenu. Leur contenu actuel a été relu et comparé par empreinte au checkpoint local décrit ci-dessous.

### Provenance déterminable

Un commit local non référencé, `9229eaa` (« baseline checkpoint », créé le 14 décembre 2026 à 00:02:37 +01:00), contient un instantané du projet. Ce checkpoint n’est pas dans l’historique de branche courant; l’historique suivi de `main` et `feature/mon-resto-v2` ne contient que le commit initial.

Comparaison en lecture seule des empreintes de fichiers avec cet instantané :

- `package.json`, `package-lock.json` et tous les fichiers suivis de `server/` actuellement modifiés correspondent exactement au checkpoint.
- Les fichiers non suivis appartiennent pour la plupart à cet instantané; 252 correspondent byte pour byte.
- Les trois fichiers du runner diffèrent de l’instantané, conformément à l’implémentation Phase 4B locale.
- Six rapports locaux n’étaient pas présents dans l’instantané : `PHASE-3E/recheck-2026-12-14.md`, `PHASE-3G/phase-3g-finalization-report.md`, `PHASE-4A/sqlite-isolation-audit.md`, les deux rapports Phase 4B et `phase-3f-finalization-report.md`.

Cela établit que les changements de `package.json` et `server/` existaient déjà dans le checkpoint, donc précèdent cette revue. Le checkpoint n’étant pas un commit de branche attribué à un auteur de développement et les changements n’ayant pas été intégrés dans l’historique suivi, leur auteur d’origine ne peut pas être établi. Aucun fichier suivi ni non suivi n’a été restauré ou altéré pendant l’audit.

## 2. Vérification statique du runner

### Mapping et seed

Le mapping dans `run-isolated.js` correspond aux titres présents dans `test/e2e/phase-2c.spec.js` :

| Identifiant Xray | Filtre de spécification | Spécification |
|---|---|---|
| TEST-11 | PHASE2C-AC-11.3 | `phase-2c.spec.js` |
| TEST-12 | PHASE2C-AC-14.2 | `phase-2c.spec.js` |
| TEST-13 | PHASE2C-AC-14.3 | `phase-2c.spec.js` |
| TEST-14 | PHASE2C-AC-14.4 | `phase-2c.spec.js` |
| TEST-15 | PHASE2C-AC-09.1-09.2 | `phase-2c.spec.js` |
| TEST-16 | PHASE2C-AC-13.2 | `phase-2c.spec.js` |

Le scénario de rapport reste `TEST-n`; `E2E_SEED_SCENARIO` vaut séparément `PHASE-2C` pour ces six Tests. Le filtre de titre est transmis à Playwright et ses caractères regex sont échappés.

### DB, URL et navigation

- Chaque run crée un nouveau dossier avec `mkdtemp` sous `os.tmpdir()` et cible un fichier DB neuf dans ce dossier.
- Le runner construit l’environnement enfant par liste blanche, puis fixe `DB_FILE` et `E2E_EXPECTED_DB_FILE` à la même valeur.
- Le runner, le serveur enfant, la configuration et la fixture contrôlent les chemins absolus/canoniques et l’appartenance au run temporaire. La zone `data` du projet et les noms des deux bases interdites sont rejetés.
- Le serveur E2E enfant écoute explicitement sur `127.0.0.1` avec le port 0; l’URL issue du port réellement attribué est donnée à Playwright.
- `playwright.config.js` exige un environnement runner, une DB sous le dossier temporaire, le dossier d’artefacts prévu et une URL loopback différente du port 3000.
- La fixture appelle son contrôle d’isolation avant le premier `page.goto`.
- Aucun code inspecté ne cible directement `data/mon-resto.db` ou `data/mon-resto-test.db` pour les E/S d’exécution; les contrôles de ces chemins se font par comparaison de chemin. Les contrôles SQLite de preuve ouvrent la DB temporaire en lecture seule.

### Nettoyage et preuves

- Le runner capture le chemin canonique du dossier retourné par `mkdtemp`.
- Avant suppression récursive, il vérifie que le dossier est un enfant direct de la racine temporaire, porte le préfixe attendu, correspond au chemin capturé et n’est pas un lien symbolique.
- La suppression ne vise que ce dossier temporaire. Le résultat n’est confirmé qu’après vérification de sa disparition.
- Pour TEST-11 à TEST-16, les preuves sont écrites dans un dossier de run horodaté et suffixé par un aléa sous `test-results/xray-evidence/TEST-n/`; le nettoyage temporaire ne les inclut pas.

## 3. Risques restants et procédure proposée

### Risques

1. **Pas de mode de démarrage sans seed.** Le script de boot appelle toujours `seedTestDatabase` avant d’émettre `E2E_READY`.
2. **Le chargement SQLite migre.** `server/lib/db.js` exécute les migrations lors de son import; `server/index.js` charge l’application qui dépend de ce module. Un démarrage réel de l’application, même sans navigateur ni scénario, déclenche donc les migrations sur la DB configurée.
3. **Aucune preuve dynamique de vie/arrêt.** Le démarrage, le signal READY/STOPPED, le port, le code de sortie et le nettoyage n’ont pas été exercés.
4. **Le marqueur runner n’est pas une authentification cryptographique.** La configuration vérifie seulement la forme du jeton hexadécimal et la concordance des variables. Elle n’atteste pas à elle seule que le port est détenu par le processus enfant attendu. L’entrée normale via `run-isolated.js` restreint les arguments, mais une configuration manuelle construite peut imiter ces variables.
5. **Les répertoires de preuve ne sont pas testés en présence de liens symboliques préexistants.** Les noms aléatoires préviennent les collisions ordinaires; la destination finale mériterait un contrôle canonique avant écriture.

### Procédure la plus sûre pour un futur contrôle technique

Ne pas lancer le runner actuel pour un simple contrôle de disponibilité : son démarrage exécute un seed et les migrations surviennent au chargement de la DB.

Après une autorisation séparée, ajouter un mode explicite `boot-only` au runner, qui conserve les gardes d’environnement, DB neuve, chemin canonique et serveur enfant sur `127.0.0.1:0`, mais saute Playwright et le seed. Le runner attendrait `E2E_READY`, enverrait `E2E_STOP`, vérifierait `E2E_STOPPED` et le code de sortie 0, puis confirmerait la suppression de son seul dossier temporaire. Il n’effectuerait aucune navigation ni scénario métier.

Même dans ce mode, l’import du serveur déclenche les migrations sur la DB temporaire neuve. Cette étape ne doit avoir lieu qu’après autorisation explicite d’une migration sur cette DB temporaire. Si aucune migration n’est permise, un serveur HTTP factice sans import de l’application peut vérifier uniquement le mécanisme générique READY/STOP et le port; il ne validera pas le démarrage du serveur Mon-Resto.

Aucune partie de cette procédure n’a été lancée pendant cet audit.

## Verdict

**NOT READY**

Le contrôle statique des gardes est favorable, mais aucun chemin existant ne permet de vérifier le vrai serveur E2E sans exécuter automatiquement le seed et les migrations. Une validation technique isolée nécessite d’abord un mode `boot-only` et une décision séparée concernant les migrations limitées à la nouvelle DB temporaire.
