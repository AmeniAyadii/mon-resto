# TEST-04 — Refuser la commande quand la quantité dépasse le stock disponible

- **Xray :** SCRUM-28
- **Campagne :** 2026-12-13, **PASS**, 7 794 ms
- **Résumé archivé :** stock dépassé refusé, aucune commande/paiement, stock et panier cohérents.
- **Spec :** `test/e2e/catalog-cart.spec.js`.

## Preuves disponibles

- Chromium : produit disponible avec stock initial 2 ; le client place 3 unités dans le panier et tente d'accéder à la caisse puis de confirmer.
- UI/API : le lien de caisse est marqué désactivé ; la soumission directe est quand même tentée et `POST /api/orders` doit répondre HTTP 409 ; message « Stock indisponible » et nom du produit affichés ; le panier garde quantité 3 et signale stock insuffisant (3 demandées, 2 disponibles).
- Lecture SQLite avant/après dans la spec : comparaison du nombre de commandes, paiements, quantité et réservation ; l'assertion exige l'absence de changement. Ces valeurs ne sont pas exportées dans le rapport.
- Le rapport contient un diagnostic de console HTTP 409, cohérent avec le refus attendu ; il n'archive pas le corps de réponse. Pas de capture/trace.

## Limites

La vérification SQLite est attestée par le scénario PASS et le code d'assertion, mais aucun snapshot de lignes n'a été conservé. Le test ne documente pas séparément tous les types possibles de mouvement de stock ; ses snapshots portent sur commandes, paiements et stock quantity/reserved.
