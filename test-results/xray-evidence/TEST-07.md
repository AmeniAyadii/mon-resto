# TEST-07 — Consulter et sécuriser l'historique des commandes

- **Xray :** SCRUM-31
- **Campagne :** 2026-12-13, **PASS**, 8 485 ms
- **Résumé archivé :** historique client, statuts/acteurs/horodatages, état vide et isolation inter-clients.
- **Spec :** `test/e2e/orders.spec.js` ; scénario et données déterministes dans `test/e2e/fixtures/test-data.js`.

## Preuves disponibles

- UI : liste des commandes du client avec identifiant, date, total et statut ; détail de la commande avec statut courant et événements présentés dans l'ordre, titres et horodatages ; état vide pour un client sans commande.
- API : liste et historique propres attendus HTTP 200 ; commande et historique d'un autre client attendus HTTP 404 ; second client limité à sa propre commande ; compte sans commande reçoit une liste vide (200).
- SQLite en lecture seule via snapshots dans la spec : état des clients de fixture, commandes, lignes, paiements, historique de statuts/acteurs, stock, réservations et mouvements comparés avant/après le parcours. L'assertion exige l'égalité ; aucune ligne n'est exportée dans les rapports.
- Résultat campagne PASS ; aucune capture/trace et aucun corps HTTP brut conservés.

## Limites

Les détails et données d'identité de la fixture sont volontairement omis de ce dossier. Le rapport global donne le résumé d'assertions, pas un export autonome de la base ni une preuve visuelle.
