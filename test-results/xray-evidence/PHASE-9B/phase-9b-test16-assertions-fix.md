# Phase 9B — assertions avant/après de TEST-16

Date : 2026-12-15

## Modification appliquée

Fichier source : `test/e2e/phase-2c.spec.js`, uniquement dans le bloc `PHASE2C-AC-13.2 — soumission checkout avec panier devenu vide`.

- Ajout de `countsBefore` immédiatement avant la soumission, via `inspectTestDatabase()` pour compter les lignes de `orders` et `payments`.
- Remplacement du snapshot final inline par `countsAfter`, avec les mêmes deux comptages après le refus HTTP 400.
- Conservation des assertions finales `{ orders: 0, payments: 0 }` et ajout de l’égalité `countsAfter` / `countsBefore`.
- Les assertions existantes du panier vidé (DELETE HTTP 200), du POST `/api/orders` HTTP 400, du message dans la réponse et dans l’interface, ainsi que de la capture sont préservées.

Les deux lectures sont des appels au helper existant `inspectTestDatabase()`, conçu pour une ouverture SQLite en lecture seule après validation du chemin DB temporaire par le runner. Ce helper n’a pas été appelé pendant cette phase.

## Vérifications

| Vérification | Résultat | Détail |
|---|---|---|
| Syntaxe | PASS | `node --check test/e2e/phase-2c.spec.js` terminé avec le code 0. |
| Périmètre source | PASS | Le patch a ciblé uniquement le bloc AC-13.2; le bloc affiché après édition conserve ses assertions existantes et contient les deux snapshots/comparaisons. Aucun autre fichier source n’a été modifié. |
| Diff Git | Limite signalée | `phase-2c.spec.js` est non suivi par Git (`??`); Git ne fournit donc pas de diff de base. L’édition de cette intervention a été appliquée au seul bloc AC-13.2. |
| Test fonctionnel | Non exécuté | Aucun test Playwright ou scénario n’a été lancé. |
| Serveur, seed et migration | Aucun | Aucun serveur, seed ou migration n’a été lancé. |
| SQLite | Aucun accès | Aucune base SQLite, réelle ou temporaire, n’a été ouverte. Les requêtes ajoutées sont du code non exécuté et restent dans le helper read-only existant. |
| Jira/Xray et preuves historiques | Inchangés | Aucun résultat Jira/Xray ni aucune preuve existante n’a été modifié ou supprimé. |

## Conclusion

**FIX APPLIED — STATIC CHECKS PASSED**

TEST-16 n’a pas été exécuté et attend une autorisation ultérieure.
