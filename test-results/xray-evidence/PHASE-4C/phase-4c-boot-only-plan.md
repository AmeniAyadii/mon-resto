# Phase 4C — Plan du mode boot-only

Projet : Mon-Resto  
Objet : préflight de démarrage/arrêt de l’application sans Playwright ni scénario métier  
Statut : conception uniquement; aucun code n’a été modifié ou exécuté

## Architecture proposée

Ajouter au runner `test/e2e/run-isolated.js` un mode exclusif `--boot-only`. Son seul démarrage valide les gardes, crée une DB neuve, démarre l’application réelle, attend READY, l’arrête et vérifie le nettoyage. Il ne sélectionne aucun Test, ne lance pas Playwright et n’écrit pas de preuve d’exécution.

Une commande explicite future serait :

```powershell
node test/e2e/run-isolated.js --boot-only --allow-temp-migrations
```

L’absence de l’un des deux drapeaux, leur combinaison avec `--grep` ou tout argument supplémentaire entraîne un refus avant création du dossier temporaire. Cette commande est proposée uniquement; elle n’a pas été lancée.

## Fichiers à modifier lors d’une implémentation autorisée

1. `test/e2e/run-isolated.js`
   - Parser le mode et le consentement explicite aux migrations.
   - Ajouter une branche boot-only séparée de `main()` fonctionnel et de `runPlaywright()`.
   - Construire l’environnement enfant sur liste blanche et ne jamais transmettre des variables héritées de DB ou des secrets.
   - Valider le dossier temporaire et la DB dans le parent et à nouveau dans le script enfant avant tout import SQLite.
   - En mode boot-only, omettre l’appel à `seedTestDatabase`.
   - Démarrer l’enfant, observer READY, envoyer STOP, vérifier STOPPED et le code de sortie, puis nettoyer uniquement le dossier de ce run.

2. `server/index.js`
   - Permettre à `createApp` de recevoir une option explicite de non-seed, par exemple `createApp({ seedDatabase: false })`.
   - Conserver le comportement par défaut actuel (`seed()`) pour les démarrages ordinaires.
   - Appeler cette option uniquement depuis le boot-only après les gardes.
   
   Ce changement est nécessaire parce que le code actuel appelle `seed()` à l’intérieur de `createApp()`. Sauter seulement `seedTestDatabase` dans le runner ne suffirait donc pas à garantir l’absence de seed.

3. `server/lib/db.js`
   - Ajouter, avant `new DatabaseSync(file)` et avant toute instruction de schéma, un garde lorsqu’il est chargé en mode boot-only.
   - Refuser le chargement tant que le mode boot-only et l’option `E2E_ALLOW_TEMP_MIGRATIONS=1` ne sont pas présents et valides.
   - Revalider que `DB_FILE` est absolu et identique à `E2E_EXPECTED_DB_FILE`, que son parent canonique est exactement le dossier temporaire du run, que ce dossier est un enfant direct du répertoire temp système, que le fichier n’existe pas encore, et que le chemin est hors du répertoire `data` du projet.
   - Rejeter explicitement `data/mon-resto.db` et `data/mon-resto-test.db` ainsi que tout chemin dans `data`.

Aucun changement n’est prévu à `package.json`, aux spécifications Playwright, aux fixtures de seed ou aux preuves Xray. Le boot-only ne doit pas importer la configuration Playwright ni le CLI Playwright.

## Désactivation complète du seed

Le runner boot-only ne doit appeler ni `seedTestDatabase` ni aucun autre seed.

Avant d’ouvrir la DB, le script enfant valide le mode, l’autorisation et les chemins. Il importe ensuite les modules nécessaires au vrai serveur. Le runner appelle `createApp({ seedDatabase: false })`; `server/index.js` saute alors son appel à `seed()`. L’option par défaut de `createApp()` reste le seed existant, afin que ce nouveau mode ne change pas les démarrages ordinaires.

Le mode doit échouer fermé si l’option de désactivation du seed manque ou si le code signale qu’un seed a été appelé. Aucune route fonctionnelle ne sera appelée pendant le préflight.

## Autorisation des migrations limitée à la DB temporaire

Le module `server/lib/db.js` exécute actuellement les migrations pendant son initialisation. Le seul moyen sûr d’autoriser ce comportement dans le préflight est de le garder derrière un opt-in explicite et des validations exécutées **avant** l’ouverture SQLite.

- L’opérateur fournit `--allow-temp-migrations` avec `--boot-only`; sinon le runner refuse de commencer.
- Après création du dossier temporaire, le parent vérifie son chemin canonique, le nom attendu, l’absence du fichier DB et l’exclusion des chemins protégés.
- Le script enfant répète les vérifications avant d’importer `server/lib/db.js`.
- Seul après ces contrôles, il reçoit `E2E_BOOT_ONLY=1` et `E2E_ALLOW_TEMP_MIGRATIONS=1`.
- `db.js` répète le contrôle avant `DatabaseSync) et avant l’exécution des migrations. Le chemin DB doit désigner exactement `<runDir>/mon-resto-e2e.sqlite`.
- Le runner ne doit jamais réutiliser un fichier existant, même s’il se trouve sous temp.
- Les migrations peuvent modifier uniquement la nouvelle DB du run; celle-ci est supprimée après arrêt confirmé.

L’autorisation indique clairement une écriture de schéma sur une DB neuve temporaire. Elle ne donne aucun droit sur une autre base. Le présent plan n’autorise ni n’exécute ces migrations.

## Contrôles avant démarrage

Avant tout import de `server/lib/db`, de `server/lib/seed` ou de `server/index.js` :

- Vérifier la présence conjointe des deux options, et refuser les options de scénario, grep ou reporter.
- Créer avec `mkdtemp` un unique répertoire sous `os.tmpdir()`; capturer immédiatement son chemin canonique et refuser un lien symbolique.
- Vérifier que le runDir est un enfant direct de la racine temp canonique et porte le préfixe réservé au boot-only.
- Vérifier le chemin absolu de la DB, son parent canonique exact, l’égalité DB_FILE/expected, l’absence du fichier et l’absence de toute cible sous le `data` projet.
- Répéter ces contrôles dans le processus enfant avant l’import SQLite.
- Construire l’environnement enfant sur liste blanche; ne pas charger `.env`. Le serveur est lancé depuis un processus Node enfant qui importe `server/index.js`, sans en faire le module principal; son chargement conditionnel de `.env` ne s’active donc pas.
- Vérifier que le lancement se fait uniquement en mode boot-only et que le seed est désactivé avant l’appel à `createApp`.

## Contrôles pendant et après démarrage

- Démarrer uniquement le processus enfant possédé par le runner, avec `listen(0, '127.0.0.1')`.
- Lire `E2E_READY <port>`; refuser un port invalide ou égal à 3000 et construire une URL exclusivement sous la forme `http://127.0.0.1:<port>`.
- Ne pas lancer Playwright. Aucune URL navigateur, requête de scénario ni commande métier n’est exécutée.
- Envoyer `E2E_STOP` au processus enfant et attendre la confirmation `E2E_STOPPED`, puis vérifier son code de sortie 0.
- En cas de timeout, tuer uniquement le processus enfant créé par ce run et attendre sa fin avant tout nettoyage. Si sa fin n’est pas confirmée, ne pas supprimer sa DB ouverte; déclarer le nettoyage non confirmé.
- Après l’arrêt confirmé, revérifier que le runDir canonique égale le chemin capturé, qu’il est toujours enfant direct du répertoire temp et qu’il n’est pas un lien symbolique.
- Supprimer uniquement ce runDir et confirmer qu’il a disparu.
- Ne créer ni modifier aucun dossier de preuves. N’effectuer aucune écriture dans `test-results/xray-evidence`.

## Risques résiduels

- Une migration reste une écriture SQLite. L’opt-in explicite et le garde dans `db.js` sont nécessaires; le contrôle n’est acceptable que si la DB est nouvelle et temporaire.
- `createApp` a actuellement un seed implicite. L’option `seedDatabase: false` doit être appliquée et le chemin testé statiquement avant toute exécution future.
- Le serveur peut écouter sans seed, mais certaines routes peuvent dépendre de données de catalogue. Ce préflight vérifie le démarrage et l’arrêt, pas le fonctionnement de ces routes.
- Si un processus enfant refuse de s’arrêter, la sécurité impose de garder le dossier temporaire et de signaler le nettoyage comme non confirmé plutôt que d’effacer une DB potentiellement ouverte.
- Les gardes de chemin doivent être dupliqués avant l’import SQLite et revalidés juste avant suppression afin de réduire les risques de changement de chemin entre contrôles.

## Conclusion

**SAFE DESIGN**

Le mode est sûr comme conception si les options explicites, le garde pré-SQLite, le saut des deux chemins de seed, l’absence totale de Playwright et les vérifications de cycle de vie/nettoyage sont implémentés ensemble. Ce document ne confirme aucune implémentation ni validation opérationnelle.
