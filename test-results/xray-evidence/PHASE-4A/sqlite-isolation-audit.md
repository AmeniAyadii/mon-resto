# Phase 4A — Audit de l’isolation SQLite

**Projet :** Mon-Resto  
**Date :** 14 décembre 2026  
**Résultat :** **NOT SAFE**  
**Méthode :** examen statique des configurations et scripts; vérifications de processus en lecture seule. Aucun test ni scénario fonctionnel lancé.

## Conclusion

Le dépôt contient un runner Playwright qui crée une base SQLite temporaire distincte et la protège par des contrôles de chemin. Toutefois, le démarrage normal de l’application charge une configuration qui désigne une base interdite, et le chemin de repli du code désigne l’autre base interdite. Le processus du serveur indiqué sur localhost:3000 n’a pas pu être rattaché à un PID ou à une valeur DB_FILE depuis le contexte d’audit. L’utilisation effective d’une base sûre par ce serveur n’est donc pas établie.

En conséquence, l’application actuellement configurée ne peut pas être déclarée isolée et sûre. Aucun scénario Phase 4 ne doit être dirigé vers localhost:3000 avant une vérification indépendante de la configuration runtime et la disponibilité d’un runner couvrant TEST-11 à TEST-16.

## Fichiers examinés

- package.json — scripts start, dev, test, test:e2e et test:e2e:all.
- server/index.js — chargement de .env en lancement direct, initialisation de l’application.
- server/lib/db.js — sélection et ouverture du fichier, activation des migrations.
- server/lib/config.js — sélection du port.
- server/lib/seed.js — écriture des données de démonstration quand createApp démarre.
- .env, .env.test et .env.example — extraction limitée à la variable DB_FILE. Aucun autre contenu ni secret n’a été lu ou affiché.
- playwright.config.js.
- test/e2e/run-isolated.js, test/e2e/run-campaign.js.
- test/e2e/fixtures/isolated-app.js et test/e2e/fixtures/test-data.js.
- Les suites test/*.test.js et les spécifications test/e2e/*.spec.js pour leurs imports et choix DB_FILE.

## Sélection de la base et démarrage de l’application

server/lib/db.js utilise le chemin DB_FILE si défini; sinon il prend data/mon-resto.db. La valeur littérale :memory: est acceptée. Pour un fichier, le module crée le répertoire parent si nécessaire, ouvre SQLite avec DatabaseSync, active WAL et les clés étrangères, puis crée ou applique les migrations au chargement du module.

server/index.js charge le fichier .env du projet lorsque server/index.js est démarré comme programme principal. package.json définit npm start comme node server/index.js. La seule valeur extraite de .env est DB_FILE=data/mon-resto-test.db. Depuis la racine du dépôt, ce chemin relatif désigne la base de test interdite. .env.test contient également DB_FILE=./data/mon-resto-test.db; aucun script examiné ne charge .env.test automatiquement.

Si DB_FILE n’est pas fourni, le repli dans server/lib/db.js désigne data/mon-resto.db, également interdite. Après l’ouverture de la base, le démarrage normal appelle createApp(), qui appelle seed(); les migrations et le seed peuvent écrire dans le fichier configuré. Le chemin de base doit donc être sûr avant tout démarrage du serveur.

server/lib/config.js utilise PORT ou 3000 par défaut. Le port ne sélectionne ni ne valide la base.

## Bases utilisées par les suites de test

Ces constats viennent du code; aucun test n’a été exécuté.

| Suite | Configuration SQLite observée | Isolation statique |
|---|---|---|
| accessControl.test.js, adminAiUi.test.js | Tests UI/logique pure; aucune dépendance DB observée | Pas de base partagée |
| api.test.js, complaints.test.js, profileSecurity.test.js, simulation.test.js, stockRisk.test.js | DB_FILE=:memory: avant import de l’application/du module DB | Base mémoire par processus de suite |
| migrations.test.js | Fichiers créés dans des dossiers uniques de os.tmpdir(); enfants lancés avec DB_FILE explicite | Fichiers temporaires propres aux tests |
| seed.test.js | Dossier mkdtemp sous os.tmpdir(); processus enfant avec DB_FILE explicite | Fichier temporaire propre au test |
| textToSql.test.js | Deux fichiers distincts dans un dossier mkdtemp sous os.tmpdir(): api.sqlite et witness.sqlite | Fichiers temporaires de la suite |
| Spécifications E2E existantes | Importent test/e2e/fixtures/isolated-app.js | Dépendent du runner E2E isolé décrit ci-dessous |

Les suites unitaires applicatives qui importent server/lib/db définissent :memory: ou transmettent un fichier temporaire via DB_FILE. Aucune suite test/*.test.js examinée ne dépend du fichier DB_FILE par défaut. Les suites mémoire partagent leur base à l’intérieur de leur fichier de test; cette base n’est pas le fichier du serveur localhost.

## Playwright et environnement E2E

playwright.config.js exige E2E_BASE_URL et E2E_ARTIFACTS_DIR, utilise Chromium, un worker et fullyParallel=false. Il ne démarre pas lui-même un serveur isolé et n’impose pas que E2E_BASE_URL corresponde à un port temporaire. Une invocation directe de Playwright avec une URL choisie peut donc contourner le runner d’isolation.

npm run test:e2e passe par test/e2e/run-isolated.js. Le runner :
- exige un scénario unique et n’accepte actuellement que TEST-01 à TEST-10 (ou les anciens alias Phase 2C);
- crée un dossier unique mon-resto-e2e-* dans os.tmpdir(), puis prévoit un nouveau fichier mon-resto-e2e.sqlite;
- vérifie que le fichier n’existe pas, qu’il est dans le dossier temporaire dédié, hors du répertoire data du projet, et différent du chemin principal;
- construit un environnement enfant en liste blanche, sans hériter DB_FILE, NODE_OPTIONS, secrets applicatifs ni valeurs de .env;
- fixe DB_FILE et E2E_EXPECTED_DB_FILE à ce fichier temporaire, démarre un serveur dédié sur un port libre lié à 127.0.0.1, puis utilise ce port pour Playwright;
- arrête son propre serveur temporaire et supprime son dossier temporaire dans son bloc de nettoyage.

Le runner prépare le schéma et les fixtures uniquement après le garde-fou de chemin. Ces actions n’ont pas été lancées pendant l’audit. test/e2e/run-campaign.js lance séquentiellement TEST-01 à TEST-07, avec une invocation isolée par scénario. La configuration actuelle ne permet pas de lancer TEST-11 à TEST-16 via ce runner.

La fixture verifiedTestDatabasePath() refuse explicitement les deux chemins SQLite interdits, exige une correspondance DB_FILE/E2E_EXPECTED_DB_FILE et un fichier dans E2E_RUN_DIR. Les inspections SQLite de cette fixture sont en lecture seule. Toutefois, le garde-fou n’est pas appelé au début de la fixture appPage avant page.goto(); les spécifications E2E interagissent d’abord avec l’URL E2E_BASE_URL. Une invocation Playwright directe qui contournerait run-isolated.js pourrait donc adresser un serveur externe avant qu’une éventuelle inspection SQLite échoue.

## Serveur localhost:3000

Le contexte d’audit n’a pas fourni de PID Node ni d’entrée de listener confirmable pour le port 3000; l’interrogation CIM n’était pas disponible. Le code de démarrage et le processus runtime ne peuvent donc pas être reliés à une valeur DB_FILE effective.

La configuration du dépôt indique qu’un démarrage standard depuis la racine chargerait .env et demanderait data/mon-resto-test.db. Une surcharge DB_FILE dans l’environnement du processus pourrait changer cette valeur, mais elle n’a pas pu être établie. Aucun appel HTTP à localhost:3000 n’a été effectué et aucun fichier SQLite n’a été ouvert, lu, écrit, migré, seedé ou supprimé.

## Protections existantes

- Les suites unitaires utilisent majoritairement :memory: ou des fichiers uniques dans os.tmpdir().
- Le runner E2E isole la base, le serveur, le port et l’environnement d’exécution.
- Les gardes empêchent le runner et ses vérifications SQLite de viser les deux chemins interdits.
- Les preuves E2E filtrent plusieurs catégories de données sensibles.
- Playwright est configuré avec un seul worker et sans exécution parallèle des tests.

## Risques identifiés et changements nécessaires

1. **Risque immédiat au démarrage standard :** .env désigne data/mon-resto-test.db; sans surcharge DB_FILE, le code retombe sur data/mon-resto.db. Les deux sont interdites par le protocole Phase 4A.
2. **Serveur actif non vérifié :** la valeur DB_FILE du processus du port 3000 reste inconnue. Ne pas utiliser ce serveur pour les scénarios tant que cette valeur n’est pas prouvée sûre.
3. **Runner incomplet pour Phase 4 :** run-isolated.js ne permet que TEST-01 à TEST-10 et run-campaign.js ne couvre que TEST-01 à TEST-07. Il faut définir des scénarios et fixtures isolés pour TEST-11 à TEST-16 avant de les exécuter.
4. **Exécution Playwright directe :** playwright.config.js ne garantit pas à elle seule un serveur temporaire; renforcer l’entrée du fixture pour vérifier DB_FILE, E2E_RUN_DIR et la cible serveur avant la première navigation.
5. **Configuration de démarrage :** remplacer le DB_FILE de .env par un fichier de développement qui ne soit aucun des deux chemins interdits, ou exiger un DB_FILE explicite et refuser les deux chemins protégés au démarrage. Ne pas mettre en œuvre ces changements dans le cadre de cet audit.

## Actions réalisées et non réalisées

Seul ce rapport a été créé. Aucun autre fichier du projet, aucune base, aucun script, et aucun résultat Jira/Xray n’a été modifié. Aucun scénario, seed, reset, migration ou nettoyage n’a été exécuté. Le serveur utilisateur n’a pas été arrêté.

