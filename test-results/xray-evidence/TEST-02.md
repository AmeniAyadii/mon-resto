# TEST-02 — Vérifier l'affichage des produits indisponibles

- **Xray :** SCRUM-26
- **Campagne :** 2026-12-13, **PASS**, 7 695 ms
- **Résumé archivé :** produit épuisé visible, ajout désactivé, refus API et panier inchangé.
- **Spec :** `test/e2e/catalog-cart.spec.js` ; fixture de stock nul définie pour TEST-02.

## Preuves disponibles

- Assertions UI : produit visible ; badge « Épuisé » ; bouton de rupture visible et désactivé.
- Assertions API : catalogue HTTP 200 et produit `available: false`, statut `out`, quantité et réservation à zéro ; ajout direct `POST /api/cart/lines` attendu en HTTP 409 ; lecture du panier HTTP 200 avec zéro ligne.
- Le résumé de campagne marque le scénario PASS, ce qui indique que ces assertions ont réussi. Le JSON ne conserve pas les réponses HTTP ni leurs corps.
- Aucune inspection SQLite explicite n'est faite dans ce cas ; aucune capture/trace n'est conservée.

## Limites

La preuve confirme le comportement sur la fixture déterministe et les assertions API codées. Il n'existe pas de capture visuelle réutilisable ni d'export de réponse serveur dans les artefacts récupérés.
