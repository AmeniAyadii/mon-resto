# TEST-03 — Ajouter un produit disponible au panier et gérer ses quantités

- **Xray :** SCRUM-27
- **Campagne :** 2026-12-13, **PASS**, 7 359 ms
- **Résumé archivé :** ajout, quantités, sous-total, frais, total et suppression du panier.
- **Spec :** `test/e2e/catalog-cart.spec.js`.

## Preuves disponibles

- Parcours Chromium : inscription fixture, ajout au panier, ouverture du panier, augmentation puis diminution de quantité et suppression en diminuant jusqu'à zéro.
- Assertions UI : nom et prix du produit, compteur et quantité, sous-total, frais de livraison calculés selon la configuration API (`delivery_fee`, `free_delivery_from`), total et état panier vide.
- Les requêtes de configuration et catalogue sont attendues HTTP 200. Aucun statut de mutation HTTP n'est explicitement vérifié dans ce cas.
- Aucune inspection SQLite spécifique n'est faite ; aucune réponse brute, capture ou trace n'est archivée.

## Limites

Le rapport confirme le résumé fonctionnel, mais n'archive pas les valeurs des réponses API ni une capture de l'interface. Le calcul utilise les tarifs livrés par la configuration de la fixture, pas des montants inventés dans ce dossier.
