# mon-resto — plateforme de commande en ligne pour restaurant

Application complète (back-end + front-end) : le client parcourt la carte, remplit son panier, passe commande et paie ;
l'équipe du restaurant gère le catalogue, les menus, les promotions et suit les commandes.

## Démarrage rapide

Prérequis : **Node.js ≥ 22.13** (la base SQLite est intégrée à Node, aucune base à installer).

```bash
npm install        # installe Express, OpenAI et node-sql-parser ; Playwright pour les tests E2E
npm start          # http://localhost:3000
npm test           # tests d'intégration API, IA, migrations et interface
```

Playwright est une dépendance de développement. Installez son navigateur Chromium avec `npx playwright install chromium` avant les tests E2E.

Au premier lancement, la base `data/mon-resto.db` est créée et remplie avec des données de démonstration
(6 catégories, 22 articles, 3 menus, 2 codes promo). Node affiche un avertissement « SQLite is an experimental feature » : c'est normal.

| Rôle    | Email                     | Mot de passe |
|---------|---------------------------|--------------|
| Admin   | admin@mon-resto.local     | Admin123! (démo, à remplacer en production) |
| Client  | client@mon-resto.local    | Client123!   |

Codes promo de démo : `BIENVENUE10` (−10 %) et `MERCI5` (−5,00, dès 30,00 d'achats).
Cartes de test : `4242 4242 4242 4242` (acceptée), `4000 0000 0000 0002` (refusée) — date future et 3 chiffres au choix.

Configuration (variables d'environnement, voir `.env.example`) : `PORT`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
`CURRENCY`, `TAX_RATE`, `DELIVERY_FEE`, `FREE_DELIVERY_FROM`. **Changez le mot de passe admin et `JWT_SECRET` en production.**

Les dépendances applicatives sont Express, OpenAI et `node-sql-parser`. Playwright est installé comme dépendance de développement pour les tests E2E. La valeur `ADMIN_PASSWORD=Admin123!` est un mot de passe de démonstration connu : remplacez-la avant toute mise en production.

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
  lib/stockRisk.js    préparation des données du modèle et raisons d'exclusion
  routes/public.js    config, inscription/connexion, catalogue, avis
  routes/customer.js  profil, favoris, panier, commandes, paiement
  routes/admin.js     CRUD catalogue/menus/promos, commandes, statistiques
  routes/ai.js        proxy backend vers FastAPI (jamais appelé directement du navigateur)
ai-service/main.py   service FastAPI et prédictions simples/batch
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
| `POST /orders/:id/cancel`, `/review`, `/reorder`, `/complaints` | client | annuler, noter, recommander, réclamer sur une commande livrée |
| `/admin/categories`, `/admin/items`, `/admin/menus`, `/admin/promos` (CRUD) | admin | catalogue |
| `GET /admin/orders`, `PATCH /admin/orders/:id/status` | admin | traitement des commandes |
| `GET /admin/supply`, `GET /admin/supply/items/:id`, `PUT /admin/supply/items/:id` | admin | délai habituel et état promotionnel par article |
| `GET/POST /admin/supplier-orders`, `PATCH /admin/supplier-orders/:id`, `PATCH /admin/supplier-orders/:id/status` | admin | commandes fournisseur et réception effective |
| `GET /admin/stats`, `GET /admin/users` | admin | pilotage |
| `GET /admin/ai/predictions` | admin | analyse batch du risque de rupture à 7 jours |
| `POST /admin/ai/text-to-sql` | admin | génère, valide et exécute une requête SQL en lecture seule |

Le dashboard **Administration > Prévision IA** lance une nouvelle analyse à chaque ouverture. Les ventes moyennes reposent sur les 30 derniers jours et uniquement sur les commandes livrées et payées. Les lignes d'articles vendus dans un menu sont attribuées via un instantané des composants conservé à la commande (migration 7). Les anciennes lignes de menu sans instantané rendent l'analyse non évaluable lorsqu'elles se trouvent dans la période observée. Les articles sans ventes, délai fournisseur, état de promotion connu ou correspondance de catégorie sont exclus avec une raison explicite. Aucune valeur de vente ou de stock n'est créée par l'analyse.

Le modèle ne représente qu'une seule arrivée fournisseur par article : les commandes avec la même date prévue sont agrégées ; une date explicite détermine les jours restants avant réception, tandis qu'en l'absence de date le délai habituel renseigné est utilisé. Plusieurs dates d'arrivée distinctes ou une date passée rendent l'article non évaluable. Le stock disponible reste le stock physique moins les réservations ; les quantités attendues ne sont jamais ajoutées au stock par l'analyse.

Le service IA se lance séparément. Si l'environnement virtuel `.venv-ml` n'existe pas encore, créez-le avec `py -3 -m venv .venv-ml`, puis installez ses dépendances avec `\.venv-ml\Scripts\python.exe -m pip install -r ai-service\requirements.txt`. Démarrez ensuite depuis la racine du projet :

```powershell
.venv-ml\Scripts\python.exe -m uvicorn main:app --app-dir ai-service --host 127.0.0.1 --port 8001
```

Dans un second terminal, lancer Express avec `npm start` (Windows PowerShell : `npm.cmd start`). L'URL du service est configurable avec `AI_SERVICE_URL` (défaut `http://127.0.0.1:8001`). L'endpoint batch `/predict/batch` complète `/predict` sans le remplacer. Pour tester séparément le service Python : `.venv-ml\Scripts\python.exe -m unittest discover -s ai-service -p "test_*.py"`.

### Approvisionnement et saison du modèle

L'onglet **Administration > Approvisionnement** conserve le délai habituel et l'état promotionnel par article. Une commande fournisseur attendue est enregistrée séparément du stock physique, avec une quantité et une date de réception facultative. Les commandes identiques encore en attente sont refusées pour éviter les doublons. Seule l'action explicite **Réceptionner** ajoute la quantité au stock, dans la même transaction que la clôture de la commande, et crée un mouvement d'inventaire.

Les paramètres de délai et de promotion historiques restent non renseignés après migration : ils ne sont pas déduits. Une promotion `null` signifie inconnue/non renseignée, `0` signifie inactive et `1` active.

Pour la variable `season` du modèle, l'application documente la convention météorologique de l'hémisphère Nord : hiver de décembre à février, printemps de mars à mai, été de juin à août, automne de septembre à novembre. La valeur se déduit du calendrier au moment de la prédiction ; elle n'est pas stockée par article. Adapter cette règle si le restaurant est exploité dans l'hémisphère Sud.

Statuts : `pending → confirmed → preparing → ready → (out_for_delivery →) delivered`, ou `cancelled` depuis « en attente » / « confirmée ».

### Règles métier

- Les montants sont des **entiers en centimes** (pas d'erreurs d'arrondi) ; les prix affichés sont **TTC**, la TVA est indiquée « dont TVA ».
- La commande, ses lignes, le paiement et le vidage du panier sont écrits dans **une seule transaction** : un paiement refusé ne laisse rien derrière lui.
- Les lignes de commande conservent le libellé et le prix au moment de l'achat (modifier la carte ne change pas l'historique).
- Les points de fidélité sont crédités à la fin de la commande ; un paiement en espèces est marqué « payé » à ce moment.

### Questions Text-to-SQL (administrateur)

L'onglet **Administration > Questions SQL** transmet la question et une description limitée du schéma au fournisseur configuré. OpenAI est utilisé par défaut (`gpt-4.1-mini`), et `TEXT_TO_SQL_MODEL` permet de sélectionner un modèle compatible. Le modèle génère une vraie instruction SQLite `SELECT` et ses paramètres nommés; le backend inspecte l'AST, applique la liste blanche, puis exécute la requête dans un Worker avec `node:sqlite` en `readOnly` et `PRAGMA query_only`. Les résultats sont limités à 100 lignes et le Worker est arrêté après 2 secondes. Le LLM ne reçoit ni accès DB ni lignes de données.

**Configuration OpenAI :** copiez `.env.example` vers `.env` à la racine, puis inscrivez votre vraie clé dans `OPENAI_API_KEY=...` et vérifiez `TEXT_TO_SQL_PROVIDER=openai`. `.env` est ignoré par Git. Le serveur lit ce fichier au démarrage; redémarrez `npm.cmd start` après l'avoir configuré. Ne partagez pas la clé et ne la placez jamais dans le code ou le navigateur.

Pour lancer l'interface sans clé, définissez `TEXT_TO_SQL_PROVIDER=mock` dans `.env` puis redémarrez. Le Mock retourne une requête de démonstration paramétrée pour vérifier le parcours et l'accès en lecture seule; il ne génère pas de SQL à partir du sens de la question et **ne valide pas la qualité réelle du LLM**. Les tests automatisés injectent des SQL témoins et utilisent des fichiers SQLite temporaires distincts de `data/mon-resto.db` et de la base de test persistante.

L'accès est réservé aux administrateurs; les requêtes sont limitées à 10 par minute par administrateur. Seuls `orders`, `order_lines`, `order_line_components`, `items` et `categories`, avec leurs colonnes explicitement autorisées, sont visibles. Les utilisateurs, paiements, coordonnées, notes et réclamations sont exclus. Les ventes d'articles incluent les composants de menus via leurs instantanés; le chiffre d'affaires du dashboard conserve sa règle existante (commandes non annulées), tandis que les questions sur les ventes réglées filtrent les commandes livrées et payées. Le prix des menus n'est pas réparti par catégorie.

### Sécurité

Mots de passe hachés (scrypt + sel), jetons signés avec expiration (7 jours), requêtes SQL paramétrées, échappement systématique côté interface,
en-têtes CSP / nosniff / frame-deny, validation des entrées, limitation des tentatives de connexion, accès administrateur vérifié à chaque requête.
Le paiement par carte est **simulé** : aucune donnée de carte n'est stockée hormis les 4 derniers chiffres.

## Pistes pour aller plus loin

Brancher un vrai prestataire de paiement (Stripe, Paymee, Konnect…), notifications e-mail / SMS, impression des tickets en cuisine,
images de plats (téléversement), horaires d'ouverture et créneaux de retrait, zones de livraison, tests de bout en bout (Playwright), déploiement Docker.
