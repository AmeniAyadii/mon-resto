# TEST-05 — Paiement accepté, consommation unique du stock et panier vidé

- **Xray :** SCRUM-29
- **Campagne :** 2026-12-13, **PASS**, 8 238 ms
- **Résumé archivé :** paiement accepté, commande, paiement, réservation, consommation stock et rejeu idempotent.
- **Spec :** `test/e2e/catalog-cart.spec.js` ; l'inspection et le rejeu passent par les helpers de `test/e2e/fixtures/isolated-app.js`.

## Preuves disponibles

- Parcours UI : ajout d'une unité, paiement par carte accepté, commande/confirmation visibles avec statut payé, puis panier vide.
- HTTP : les réponses catalogue/configuration sont attendues 200 et la création de commande 201. Ces codes sont assertions de spec ; le rapport n'archive pas les réponses brutes.
- Lecture SQLite attendue par assertions : une commande, un paiement payé par carte, ligne de commande cohérente, stock de 2 à 1, réservation consommée, reçu de stock consommé et mouvements de réservation/consommation attendus. La spec vérifie ensuite que le panier est vide. Aucun snapshot SQLite n'est conservé dans le dossier de campagne.
- Idempotence : le test rejoue **`stock.consume`** et attend `false`, puis compare notamment le nombre de commandes/paiements, le stock et le mouvement de consommation avant/après.
- Aucun détail de carte n'est copié dans ce dossier. Aucune capture/trace n'est disponible.

## Limite importante

L'idempotence testée concerne **`stock.consume`**, pas le rejeu complet de l'API de paiement. Le test ne démontre donc pas à lui seul qu'une répétition HTTP de la requête de paiement est idempotente.
