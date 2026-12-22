# Phase 7B — assertions Pickup de TEST-14

Date : 2026-12-15

## Modifications appliquées

Fichier source modifié : `test/e2e/phase-2c.spec.js`, uniquement dans le bloc `PHASE2C-AC-14.4 — Pickup choisi, persisté et affiché au détail`.

- Ajout de `toBeChecked()` pour le radio Pickup, en conservant le clic et les contrôles existants.
- Après le clic Cash, ajout de `toBeChecked()` sur `input[name="payment_method"][value="cash"]` et de `toBeHidden()` sur `#card-fields`.
- Extension de la requête read-only `orders` aux colonnes `order_type`, `address`, `payment_method`, `payment_status`, `delivery_fee` et `total`.
- Ajout des attentes Pickup, adresse `null`, Cash, statut `pending` et frais de livraison à zéro.
- Ajout d’une lecture read-only de `payments` (`order_id`, `method`, `status`, `amount`), avec vérification de l’identifiant, Cash/pending et de l’égalité entre le montant du paiement et le total de la commande.

Les assertions existantes restent en place : HTTP 201, type Pickup, adresse masquée et `null`, titre « Retrait au restaurant », message de présentation du numéro au comptoir et capture `commande-pickup-detail`.

## Vérifications

| Vérification | Résultat | Détail |
|---|---|---|
| Syntaxe | PASS | `node --check test/e2e/phase-2c.spec.js` s’est terminé avec le code 0. |
| Diff limité à AC-14.4 | PASS | Comparaison statique avec l’état pré-édition : le bloc AC-14.4 est le seul bloc modifié; le préfixe et le suffixe du fichier sont identiques. Le fichier source était déjà non suivi par Git, donc Git ne fournit pas de diff de base; comparaison faite contre une capture en mémoire avant édition. |
| Assertions existantes préservées | PASS | Vérifications statiques des assertions HTTP 201, `order_type: 'pickup'`, `address: null`, champ adresse masqué, titre du détail et message du comptoir. |
| Test non exécuté | PASS | Aucun test Playwright ou scénario n’a été lancé. |
| Aucune opération serveur/SQLite | PASS | Aucun serveur, seed ou migration n’a été lancé et aucune base SQLite, réelle ou temporaire, n’a été ouverte. |

Fichiers touchés : `test/e2e/phase-2c.spec.js` et ce rapport. Aucun backend, fixture, runner, résultat Jira/Xray ou ancienne preuve n’a été modifié.

## Conclusion

**FIX APPLIED — STATIC CHECKS PASSED**

TEST-14 n’a pas été exécuté. Toute validation fonctionnelle attend une autorisation ultérieure.
