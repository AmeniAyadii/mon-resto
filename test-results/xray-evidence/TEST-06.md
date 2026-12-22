# TEST-06 — Refuser un paiement par carte

- **Xray :** SCRUM-30
- **Campagne :** 2026-12-13, **PASS**, 9 095 ms
- **Résumé archivé :** carte refusée, message de reprise, panier conservé et absence de consommation.
- **Spec :** `test/e2e/catalog-cart.spec.js`.

## Preuves disponibles

- Parcours UI : client ajoute le produit, choisit la carte de test refusée et confirme ; l'interface présente le refus bancaire et une consigne de réessai, reste sur la caisse, conserve le bouton de paiement activé et les informations saisies ; panier conservé.
- HTTP : `POST /api/orders` attendu HTTP 402. Le statut 402 apparaît aussi dans les diagnostics console du rapport. Le corps HTTP brut n'est pas conservé.
- Lecture SQLite avant/après : assertion attend zéro commande et paiement, stock inchangé (2, réservation 0), aucune réservation/mouvement/consommation. La spec distingue donc explicitement commande inexistante d'une commande créée non payée pour ce scénario.
- Le rapport indique PASS ; aucun snapshot SQLite, capture ou trace n'est archivé.

## Limites

Le scénario prouve par ses assertions la règle appliquée à cette carte de test et à cette fixture. Il ne fournit pas de preuve visuelle réutilisable après exécution.
