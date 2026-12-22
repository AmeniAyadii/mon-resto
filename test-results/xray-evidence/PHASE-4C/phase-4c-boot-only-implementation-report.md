# Phase 4C — Implémentation du mode boot-only

Projet : Mon-Resto  
Statut : **IMPLEMENTED — STATIC CHECKS PASSED**  
Limite : mode non exécuté; fonctionnement opérationnel non confirmé.

## Fichiers modifiés

1. test/e2e/run-isolated.js
2. server/index.js
3. server/lib/db.js

Le présent rapport est le livrable demandé. Aucun autre fichier source, donnée, fixture, spécification ou preuve historique n’a été modifié.

## Changements effectués

### Runner

- Le mode boot-only exige exactement les arguments --boot-only et --allow-temp-migrations. Un --grep, un autre scénario, un doublon ou toute autre option est refusé avant la création du dossier temporaire.
- Le mode emprunte une branche séparée de la voie fonctionnelle. Elle n’appelle ni runPlaywright() ni seedTestDatabase(), ne charge pas la configuration Playwright et n’écrit pas de preuve.
- Un dossier unique mon-resto-e2e-boot-* est créé sous os.tmpdir(); la DB attendue est exactement <runDir>/mon-resto-e2e.sqlite.
- L’environnement enfant utilise la liste blanche existante; les variables de DB, options Node, secrets et valeurs .env du parent ne sont pas hérités. Les marqueurs du mode sont posés par le runner après validation des arguments et du chemin.
- Le parent valide le chemin canonique, le parent direct sous temp, le nom du dossier, les liens symboliques, le chemin DB exact, l’absence du fichier et l’exclusion de data et des deux DB interdites.
- Le script enfant répète ces vérifications avant d’importer server/lib/db.js.
- Le serveur enfant écoute sur 127.0.0.1 avec listen(0), confirme l’adresse et le port, puis envoie E2E_READY <port>.
- Le parent envoie E2E_STOP, attend la fin du processus, vérifie E2E_STOPPED et le code de sortie 0.
- Si la fin du processus n’est pas confirmée après l’arrêt et le délai de secours, le runner conserve le dossier temporaire et indique son chemin. Le nettoyage ne commence qu’après confirmation de fin; le chemin canonique est revérifié et seul le dossier créé par ce run est supprimé.

### Désactivation du seed

- Le boot-only n’appelle pas seedTestDatabase().
- createApp({ seedDatabase: false }) est utilisé en boot-only. Dans server/index.js, l’appel normal à seed() est sauté uniquement si les marqueurs boot-only, migrations temporaires et seed désactivé sont présents.
- Le comportement de createApp() sans option reste le même : le seed normal est exécuté.
- Le script enfant est lancé avec node -e et importe server/index.js; ce module n’est pas le module principal, donc son chargement conditionnel de .env ne s’active pas.

### Garde des migrations dans server/lib/db.js

Avant new DatabaseSync(file), la création de répertoire et toute instruction de schéma, le module vérifie en mode boot-only :

- E2E_BOOT_ONLY=1, E2E_ALLOW_TEMP_MIGRATIONS=1 et E2E_SEED_DISABLED=1;
- DB_FILE, E2E_EXPECTED_DB_FILE et E2E_RUN_DIR absolus;
- l’égalité DB_FILE/expected et le chemin DB exact <runDir>/mon-resto-e2e.sqlite;
- le dossier canonique sans lien symbolique, enfant direct de la racine temp et portant le préfixe réservé au boot-only;
- le parent canonique DB égal au runDir;
- l’absence préalable du fichier DB;
- l’exclusion du répertoire data et des deux noms protégés.

Le drapeau de migration est rejeté en dehors du mode boot-only. La migration n’a pas été exécutée pendant cette implémentation; ces gardes ne sont pas validés en exécution.

## Vérifications syntaxiques

Les trois commandes autorisées ont toutes réussi, code retour 0 :

| Commande | Résultat |
|---|---|
| node --check test/e2e/run-isolated.js | Réussie |
| node --check server/index.js | Réussie |
| node --check server/lib/db.js | Réussie |

Les modifications de server/index.js et server/lib/db.js ont été comparées au checkpoint local antérieur; elles se limitent aux changements décrits ici. Le runner est non suivi par la branche, donc git diff contre HEAD ne produit pas de diff de contenu; ses sections boot-only ont été relues après modification.

## Modifications locales préexistantes préservées

Au début de cette tâche, server/index.js et server/lib/db.js étaient déjà signalés modifiés, et test/e2e/run-isolated.js était non suivi. Les modifications locales hors périmètre signalées par Git — notamment dans package.json, le reste de server/, l’interface, les tests et test-results — ont été préservées. Aucun reset, clean, revert, commit ou push n’a été fait.

Le rapport est le seul nouveau fichier créé en plus des trois fichiers autorisés.

## Risques et actions non exécutées

- Le mode n’a pas été lancé; aucun démarrage/arrêt réel, migration temporaire, READY, STOPPED, code de sortie ou nettoyage n’a été observé.
- Un arrêt forcé après timeout produit un échec et conserve le runDir si la sortie du processus ne peut pas être confirmée.
- Lorsqu’il sera lancé avec les deux options explicites, le mode effectuera les migrations sur une DB neuve temporaire. Cette écriture n’a pas eu lieu dans cette tâche.
- Le mode n’est pas déclaré opérationnel.

Aucun serveur (standard ou E2E), seed, migration, scénario, test fonctionnel, test Playwright ou commande npm n’a été exécuté. Aucune DB existante, preuve historique ou donnée Jira/Xray n’a été touchée.

## Conclusion

**IMPLEMENTED — STATIC CHECKS PASSED**
