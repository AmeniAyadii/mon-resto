# TEST-01 — Consulter le catalogue des produits

- **Xray :** SCRUM-25
- **Campagne :** 2026-12-13, **PASS**, 9 527 ms
- **Résumé archivé :** catalogue, catégories, images/fallback, recherche, filtres et composition des menus.
- **Spec :** `test/e2e/catalog-cart.spec.js` (cas TEST-01) ; fixture dans `test/e2e/fixtures/test-data.js`.

## Preuves disponibles

- Assertions Playwright réussies : catalogue visible ; nombre et présence des catégories ; noms de produits et prix ; image chargée pour un produit et fallback affiché pour un autre ; recherche ; filtre par catégorie ; filtre végétarien ; composition du menu consultable.
- Les prix vérifiés dans la fixture sont 12,34 TND, 8,76 TND et 14,20 TND.
- Aucune réponse HTTP de catalogue n'est conservée comme artefact distinct et aucune inspection SQLite n'est faite dans ce scénario.
- **Capture d'écran : indisponible** dans les artefacts de campagne.

## Écart avec le cas Xray

Le produit nommé dans le cas Xray est **Pizza Margherita** ; le test utilise la fixture déterministe **Pizza Soleil E2E**. La couverture porte sur le comportement générique du catalogue et ses filtres, pas sur la preuve du produit Xray par nom ni sur les données de production.

## Limites

Le rapport indique l'absence d'erreur JavaScript et d'erreur serveur. Il signale le blocage CSP de Google Fonts et l'échec réseau d'une image distante ; le scénario couvre par ailleurs le rendu d'un fallback. Aucun screenshot ou trace ne permet une revue visuelle après exécution.
