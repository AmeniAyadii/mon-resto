# mon-resto — plateforme de commande en ligne pour restaurant

Application complète (back-end + front-end) : le client parcourt la carte, remplit son panier, passe commande et paie ;
l'équipe du restaurant gère le catalogue, les menus, les promotions et suit les commandes.

## Démarrage rapide

Prérequis : **Node.js ≥ 22.13** (la base SQLite est intégrée à Node, aucune base à installer).

```bash
npm install        # installe Express (seule dépendance)
npm start          # http://localhost:3000
npm test           # 8 tests d'intégration de l'API
```

Au premier lancement, la base `data/mon-resto.db` est créée et remplie avec des données de démonstration
(6 catégories, 22 articles, 3 menus, 2 codes promo). Node affiche un avertissement « SQLite is an experimental feature » : c'est normal.

| Rôle    | Email                     | Mot de passe |
|---------|---------------------------|--------------|
| Admin   | admin@mon-resto.local     | Admin123!    |
| Client  | client@mon-resto.local    | Client123!   |

Codes promo de démo : `BIENVENUE10` (−10 %) et `MERCI5` (−5,00, dès 30,00 d'achats).
Cartes de test : `4242 4242 4242 4242` (acceptée), `4000 0000 0000 0002` (refusée) — date future et 3 chiffres au choix.

Configuration (variables d'environnement, voir `.env.example`) : `PORT`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
`CURRENCY`, `TAX_RATE`, `DELIVERY_FEE`, `FREE_DELIVERY_FROM`. **Changez le mot de passe admin et `JWT_SECRET` en production.**

## Fonctionnalités demandées

| Besoin | Où le trouver |
|---|---|
| Gérer les articles et catégories | Administration › Articles / Catégories (création, modification, suppression, marquage « épuisé ») |
| Gérer le menu du restaurant | Administration › Menus (formules composées d'articles, prix propre, activation) ; affichés en tête de la carte |
| Gérer un panier | Panier enregistré côté serveur par client : ajout, quantités, suppression, vidage, code promo |
| Gérer les commandes avec le détail du prix | Ticket de caisse : sous-total, remise, livraison, total, dont TVA |
| Passer la commande et gérer le paiement | Page « Caisse » : retrait ou livraison, paiement par carte (simulé) ou à la réception, remboursement automatique à l'annulation |
| Profil client et historique | Profil (coordonnées, mot de passe, points) et « Mes commandes » (suivi, détail, recommander) |

## Améliorations ajoutées

- **Codes promo** (pourcentage ou montant fixe, minimum de commande, expiration) gérés par l'administrateur.
- **Livraison ou retrait**, frais de livraison configurables et **offerts au-delà d'un seuil**.
- **Suivi de commande** en temps quasi réel (la page se rafraîchit seule) et **workflow de statuts** contrôlé côté serveur.
- **Annulation** par le client tant que la commande est « en attente », avec remboursement si elle était payée.
- **Commander à nouveau** depuis l'historique (les articles devenus indisponibles sont ignorés et signalés).
- **Favoris**, **avis et notes** après livraison, note moyenne affichée sur la carte.
- **Programme de fidélité** : 1 point par unité dépensée, niveaux Bronze / Argent / Or.
- **Tableau de bord administrateur** : chiffre d'affaires, panier moyen, ventes sur 7 jours, plats les plus commandés, clients.
- Recherche, filtre végétarien, étiquettes épicé / végétarien, gestion des ruptures de stock.
- **Thème clair / sombre**, interface responsive, navigation clavier et libellés accessibles.

## Architecture

```
server/
  index.js            application Express (en-têtes de sécurité, erreurs, fichiers statiques)
  lib/db.js           schéma SQLite (node:sqlite) + transactions
  lib/auth.js         scrypt, jetons signés HMAC, middlewares, limitation des tentatives
  lib/cart.js         panier, codes promo, calcul du prix à payer
  lib/seed.js         données de démonstration
  routes/public.js    config, inscription/connexion, catalogue, avis
  routes/customer.js  profil, favoris, panier, commandes, paiement
  routes/admin.js     CRUD catalogue/menus/promos, commandes, statistiques
public/               front-end monopage (HTML, CSS, JS sans dépendance, routage par #)
test/api.test.js      tests d'intégration (node:test)
```

### API REST (JSON, préfixe `/api`, jeton `Authorization: Bearer …`)

| Méthode & route | Accès | Rôle |
|---|---|---|
| `POST /auth/register`, `POST /auth/login` | public | inscription, connexion |
| `GET /categories`, `GET /items?category=&q=&vegetarian=1`, `GET /items/:id`, `GET /menus` | public | catalogue |
| `GET /reviews/summary`, `GET /config` | public | avis, paramètres (devise, TVA…) |
| `GET/PUT /me`, `PUT /me/password` | client | profil |
| `GET /favorites`, `PUT/DELETE /favorites/:itemId` | client | favoris |
| `GET /cart?type=pickup\|delivery`, `POST /cart/lines`, `PATCH/DELETE /cart/lines/:id`, `DELETE /cart` | client | panier |
| `PUT/DELETE /cart/promo` | client | code promo |
| `POST /orders`, `GET /orders`, `GET /orders/:id` | client | passer / consulter une commande |
| `POST /orders/:id/cancel`, `/review`, `/reorder` | client | annuler, noter, recommander |
| `/admin/categories`, `/admin/items`, `/admin/menus`, `/admin/promos` (CRUD) | admin | catalogue |
| `GET /admin/orders`, `PATCH /admin/orders/:id/status` | admin | traitement des commandes |
| `GET /admin/stats`, `GET /admin/users` | admin | pilotage |

Statuts : `pending → confirmed → preparing → ready → (out_for_delivery →) delivered`, ou `cancelled` depuis « en attente » / « confirmée ».

### Règles métier

- Les montants sont des **entiers en centimes** (pas d'erreurs d'arrondi) ; les prix affichés sont **TTC**, la TVA est indiquée « dont TVA ».
- La commande, ses lignes, le paiement et le vidage du panier sont écrits dans **une seule transaction** : un paiement refusé ne laisse rien derrière lui.
- Les lignes de commande conservent le libellé et le prix au moment de l'achat (modifier la carte ne change pas l'historique).
- Les points de fidélité sont crédités à la fin de la commande ; un paiement en espèces est marqué « payé » à ce moment.

### Sécurité

Mots de passe hachés (scrypt + sel), jetons signés avec expiration (7 jours), requêtes SQL paramétrées, échappement systématique côté interface,
en-têtes CSP / nosniff / frame-deny, validation des entrées, limitation des tentatives de connexion, accès administrateur vérifié à chaque requête.
Le paiement par carte est **simulé** : aucune donnée de carte n'est stockée hormis les 4 derniers chiffres.

## Pistes pour aller plus loin

Brancher un vrai prestataire de paiement (Stripe, Paymee, Konnect…), notifications e-mail / SMS, impression des tickets en cuisine,
images de plats (téléversement), horaires d'ouverture et créneaux de retrait, zones de livraison, tests de bout en bout (Playwright), déploiement Docker.
