# Phase 6B — assertions paiement Cash de TEST-13

Date : 2026-12-15

## Inspection préalable

- Le scénario complet `PHASE2C-AC-14.3 — livraison persistée, frais et adresse obligatoire` a été lu avant modification, avec AC-14.2 et ses assertions Cash.
- `orders` contient bien `payment_method`, `payment_status` et `total`; `payments` contient `order_id`, `method`, `status` et `amount` (`server/lib/db.js`).
- `orderView()` renvoie la ligne de commande avec le paiement imbriqué (`payment`) (`server/routes/customer.js`). AC-14.2 confirme déjà les noms de propriétés et états attendus.
- Les sélecteurs réels sont `input[name="payment_method"][value="cash"]` et `#card-fields`; l’interface utilise ces valeurs et masque ce bloc après choix Cash (`public/js/app.js`).

## Modification appliquée

Fichier modifié : `test/e2e/phase-2c.spec.js`, uniquement le corps du scénario AC-14.3.

- Après clic sur Cash, le test attend que le radio exact soit coché et que `#card-fields` soit masqué.
- La réponse HTTP de création est vérifiée pour `payment_method: 'cash'`, `payment_status: 'pending'`, ainsi que les mêmes valeurs sur l’objet `payment` imbriqué.
- Le montant du paiement HTTP est comparé au total de la commande.
- La lecture SQLite existante (via le helper read-only des fixtures) sélectionne maintenant les colonnes de paiement et `total` de `orders`, ainsi que `order_id`, `method`, `status` et `amount` de `payments`.
- Les assertions exigent la persistance Cash/pending sur les deux lignes et l’égalité montant paiement/total commande.

## Assertions existantes conservées

Les contrôles préexistants sont toujours présents dans AC-14.3 :

- `order_type: 'delivery'`;
- adresse synthétique exacte;
- frais `delivery_fee: expectedFee` et affichage de la ligne/frais sur le reçu;
- refus HTTP 400 et message `Une adresse de livraison est requise` pour le second client sans adresse;
- totaux inchangés à une commande et un paiement après ce refus.

La comparaison statique du contenu avant/après confirme que le texte hors du bloc AC-14.3 est inchangé. `test/e2e/phase-2c.spec.js` était déjà non suivi par Git; il n’existe donc pas de diff Git de base. Le diff ciblé a été vérifié par comparaison avec une capture en mémoire du fichier avant édition, puis par relecture du bloc modifié.

## Vérifications effectuées

| Vérification | Résultat | Détail |
|---|---|---|
| Syntaxe JavaScript | PASS | `node --check test/e2e/phase-2c.spec.js` s’est terminé avec le code 0. |
| Diff ciblé du scénario | PASS | Seul le bloc AC-14.3 diffère de la version lue avant édition; les préfixe et suffixe du fichier sont identiques. |
| Conservation des assertions existantes | PASS | Livraison, adresse, frais, HTTP 400/message et comptes finaux commandes/paiements sont toujours vérifiés. |
| Aucune exécution de test | PASS | Aucun test Playwright, scénario ou autre vérification fonctionnelle n’a été lancé. |
| Aucune opération serveur/DB | PASS | Aucun serveur, seed ou migration lancé; aucune base SQLite ouverte. |

## Conclusion

**FIX APPLIED — STATIC CHECKS PASSED**

Le scénario AC-14.3 vérifie désormais le choix Cash, le masquage des champs carte, les valeurs Cash/pending dans la réponse et les deux tables persistées, ainsi que l’égalité du montant payé et du total. Aucun résultat fonctionnel n’est revendiqué, car le scénario n’a pas été exécuté.
