# Phase 8B — assertions TEST-15

Date : 2026-12-15

## Corrections appliquées

Dans le seul bloc `PHASE2C-AC-09.1-09.2 — colonnes admin et ajustement stock vérifiés` de `test/e2e/phase-2c.spec.js` :

- La lecture GET `/api/admin/stock` conserve sa réponse, exige HTTP 200 et vérifie que l’entrée `Pizza Soleil E2E` existe.
- Les assertions existantes comparent toujours la quantité physique, le réservé et le disponible affichés avec les valeurs API initiales.
- L’inspection SQLite en lecture seule conserve la vérification du mouvement `adjustment` de `-2` et récupère maintenant aussi `stock.item_id` et `stock.quantity` pour l’ID dynamique retourné par la fixture/API.
- La quantité persistée est comparée à `apiAfter.quantity` et à `apiBefore.quantity - 2`.
- Les assertions PATCH HTTP 200, contenu de réponse, rafraîchissement UI et mouvement de stock restent présentes.

## Blocage du contrôle non-administrateur

La fixture du scénario `PHASE-2C` ne fournit pas de compte client avec identifiants utilisables : le compte sentinel du catalogue a un hash de mot de passe explicitement inutilisable, et le seed PHASE-2C ajoute le compte administrateur, pas un compte client de test. Le helper `register()` pourrait créer un nouveau client, mais cela reviendrait à inventer/ajouter un compte dans le scénario, ce que les contraintes interdisent. Aucune tentative PATCH non-admin n’a donc été ajoutée. Les middlewares backend et les fixtures n’ont pas été modifiés.

Le bloc demandé ne peut pas être considéré complet tant qu’une session client synthétique préexistante autorisée n’est pas disponible. Conclusion : **NOT READY** pour la correction complète et la couverture non-admin.

## Fichiers et vérifications

| Élément | Résultat | Détail |
|---|---|---|
| Fichier source | Modifié | `test/e2e/phase-2c.spec.js`, uniquement le bloc TEST-15 / AC-09.1-09.2 via le patch ciblé. |
| Rapport | Créé | `test-results/xray-evidence/PHASE-8B/phase-8b-test15-assertions-fix.md`. |
| Syntaxe | PASS | `node --check test/e2e/phase-2c.spec.js` terminé avec le code 0. |
| Diff Git | Limite signalée | `phase-2c.spec.js` est non suivi par Git dans l’état local; `git diff` ne fournit donc pas de diff de base. Le patch appliqué dans cette intervention ciblait uniquement le bloc TEST-15. |
| Autres scénarios | Préservés | Aucune modification n’a été appliquée hors du bloc ciblé. |
| Exécution fonctionnelle | Non effectuée | Aucun test Playwright, serveur, seed ou migration n’a été lancé. |
| SQLite | Aucun accès | Aucune base, temporaire ou existante, n’a été ouverte; aucune donnée SQLite n’a été lue ou modifiée. |
| Jira/Xray et preuves | Inchangés | Aucun résultat Jira/Xray ni aucune preuve existante n’a été modifié ou supprimé. |

## Conclusion

**NOT READY** — les assertions GET et de persistance sont ajoutées et la syntaxe est valide, mais la vérification de refus HTTP 403 sans privilèges admin n’a pas pu être ajoutée sans créer un compte client interdit par les contraintes. TEST-15 n’a pas été exécuté; une autorisation ultérieure reste nécessaire après résolution du blocage de fixture.
