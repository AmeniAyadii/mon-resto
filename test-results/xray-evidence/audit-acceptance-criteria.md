# Audit final de couverture des critères — Mon-Resto

**Date :** 13 décembre 2026. **Mode :** lecture seule. **Verdict : COUVERTURE PARTIELLEMENT DÉMONTRÉE.** Huit Stories prioritaires High, 27 critères : 14 couverts, 4 partiels, 9 non couverts. Aucun run n’a été relancé; aucun statut Jira/Xray modifié.

## Sources

Fiches Jira des Stories et associations; SCRUM-35/36/37 tels que consignés dans les vérifications Jira de cette mission; dossiers locaux TEST-01..10, evidence.md, HTTP filtré, snapshots SQLite, captures UI, backend-campaign.md, ui-campaign.md et rapports historiques. Les rapports historiques sont conservés.

## Analyse par Story et critère

### SCRUM-9 — Consulter et gérer les quantités en stock (SCRUM-5 — Gestion du catalogue et des stocks, High)

- **AC-09.1 — NON COUVERT** Étant donné que l'administrateur est connecté, quand il ouvre la page de gestion du stock, alors il consulte les quantités physiques, réservées et disponibles de chaque article. Test TEST-01, SCRUM-36, Jira PASSED. Preuve TEST-01/evidence.md; TEST-02/evidence.md. Catalogue et produit épuisé seulement; aucune vue admin des trois quantités.
- **AC-09.2 — NON COUVERT** Étant donné que l'administrateur est connecté, quand il modifie la quantité physique d'un article avec une valeur valide, alors le système enregistre la nouvelle quantité et actualise le stock disponible. Test TEST-01, SCRUM-36, Jira PASSED. Preuve —. Aucune modification de stock admin exercée.
- **AC-09.3 — PARTIEL** Étant donné qu'un article ne possède pas suffisamment de stock disponible, quand un client tente de commander une quantité supérieure au stock disponible, alors le système refuse la commande et affiche un message de stock insuffisant. Test TEST-02, SCRUM-36, Jira PASSED. Preuve TEST-02/evidence.md; http-responses.json; sqlite-checks.json. Stock zéro, ajout désactivé et POST panier 409 prouvés; pas validation commande/message.

### SCRUM-13 — Passer une commande à partir du panier (SCRUM-6 — Gestion des commandes et suivi, High)

- **AC-13.1 — PARTIEL** Étant donné que le client est connecté et que son panier contient des articles disponibles, quand il valide sa commande, alors le système enregistre la commande et lui attribue un numéro unique. Test TEST-05, SCRUM-36, Jira PASSED. Preuve TEST-05/evidence.md; sqlite-checks.json. Commande créée HTTP 201, id 1; unicité/exposition du numéro non démontrée.
- **AC-13.2 — NON COUVERT** Étant donné que le panier du client est vide, quand il tente de valider une commande, alors le système refuse la validation et affiche un message explicatif. Test TEST-03, SCRUM-36, Jira PASSED. Preuve TEST-03/evidence.md. Le panier est vidé, mais aucun envoi de commande vide ni message observé.
- **AC-13.3 — COUVERT** Étant donné que le client possède un panier contenant des articles, quand il consulte le récapitulatif avant validation, alors le système affiche les articles, les quantités et le montant total à payer. Test TEST-03, SCRUM-36, Jira PASSED. Preuve TEST-03/evidence.md; screenshots/xray-screenshot-panier-quantite-prix-frais-total.png. UI montre articles, quantités et calcul du total.

### SCRUM-11 — Empêcher les commandes lorsque le stock est insuffisant (SCRUM-5 — Gestion du catalogue et des stocks, High)

- **AC-11.1 — NON COUVERT** Étant donné qu'un article possède une quantité disponible suffisante, quand le client commande une quantité inférieure ou égale au stock disponible, alors le système accepte la commande. Test TEST-04, SCRUM-36, Jira PASSED. Preuve TEST-04/evidence.md. Le test associé est négatif; aucune commande positive démontrée pour cette Story.
- **AC-11.2 — COUVERT** Étant donné qu'un article possède une quantité disponible insuffisante, quand le client tente de commander une quantité supérieure au stock disponible, alors le système refuse la commande et affiche un message explicatif. Test TEST-04, SCRUM-36, Jira PASSED. Preuve TEST-04/evidence.md; http-responses.json; sqlite-checks.json; screenshot refus. HTTP 409, état commandes/paiements/stock inchangé, UI du refus.
- **AC-11.3 — NON COUVERT** Étant donné que le panier contient plusieurs articles, quand au moins un article possède un stock insuffisant, alors le système refuse la validation de toute la commande. Test TEST-04, SCRUM-36, Jira PASSED. Preuve TEST-04/evidence.md. Pas de preuve d'atomicité multi-articles.

### SCRUM-14 — Choisir le mode de paiement et de livraison (SCRUM-6 — Gestion des commandes et suivi, High)

- **AC-14.1 — PARTIEL** Étant donné que le client souhaite passer une commande, quand il sélectionne le paiement par carte, alors le système lui permet de saisir les informations de sa carte et de procéder au paiement. Test TEST-06, SCRUM-36, Jira PASSED. Preuve TEST-06/evidence.md; http-responses.json; sqlite-checks.json. Refus 402 et panier préservé prouvés; pas paiement accepté.
- **AC-14.2 — NON COUVERT** Étant donné que le client souhaite passer une commande, quand il sélectionne le paiement en espèces, alors le système enregistre le mode de paiement choisi. Test TEST-06, SCRUM-36, Jira PASSED. Preuve —. Aucune sélection espèces testée; données fixture cash n'est pas une action.
- **AC-14.3 — NON COUVERT** Étant donné que le client souhaite recevoir sa commande, quand il sélectionne la livraison, alors le système enregistre ce mode de réception. Test TEST-06, SCRUM-36, Jira PASSED. Preuve —. Aucune preuve de livraison sélectionnée.
- **AC-14.4 — NON COUVERT** Étant donné que le client préfère récupérer sa commande au restaurant, quand il sélectionne le retrait sur place, alors le système enregistre ce mode de réception. Test TEST-06, SCRUM-36, Jira PASSED. Preuve —. Aucune preuve de retrait sélectionné.

### SCRUM-15 — Consulter l'historique et suivre le statut des commandes (SCRUM-6 — Gestion des commandes et suivi, High)

- **AC-15.1 — COUVERT** Étant donné que le client connecté possède des commandes précédentes, quand il ouvre la section « Mes commandes », alors le système affiche la date, le numéro et le montant de chaque commande. Test TEST-07, SCRUM-36, Jira PASSED. Preuve TEST-07/evidence.md; sqlite-checks.json; screenshot historique. UI affiche dates, ID/numéros et montants.
- **AC-15.2 — COUVERT** Étant donné qu'une commande est enregistrée, quand le client consulte ses détails, alors le système affiche son statut actuel (En attente, Confirmée, En préparation, Prête, Livrée). Test TEST-07, SCRUM-36, Jira PASSED. Preuve TEST-07/evidence.md; http-responses.json; sqlite-checks.json. Statuts courants et transitions prouvés; pending, confirmed, preparing observés, pas toutes les valeurs listées.
- **AC-15.3 — COUVERT** Étant donné que le client n'a aucune commande, quand il ouvre « Mes commandes », alors le système affiche un message indiquant qu'aucune commande n'est disponible. Test TEST-07, SCRUM-36, Jira PASSED. Preuve TEST-07/evidence.md; screenshot historique. État vide UI vérifié.
- **AC-15.4 — COUVERT** Étant donné qu'il existe plusieurs clients, quand chacun consulte ses commandes, alors chaque client ne voit que ses propres commandes. Test TEST-07, SCRUM-36, Jira PASSED. Preuve TEST-07/evidence.md; http-responses.json. Deux sessions isolées et HTTP 404 accès tiers.

### SCRUM-18 — Permettre au client de créer une réclamation (SCRUM-7 — Gestion des clients et des réclamations, High)

- **AC-18.1 — COUVERT** Étant donné qu'une commande du client est livrée, quand le client soumet une réclamation avec catégorie et description, alors le système enregistre la réclamation avec le statut « Ouverte ». Test TEST-08, SCRUM-37, Jira PASSED. Preuve TEST-08/evidence.md; ui-20261213T150737710Z-15312. UI depuis commande livrée; API 201, liaison, champs et statut Ouverte vérifiés.
- **AC-18.2 — COUVERT** Étant donné que la commande du client n'est pas livrée, quand il tente de créer une réclamation, alors le système refuse la demande. Test TEST-08, SCRUM-37, Jira PASSED. Preuve TEST-08/evidence.md. Backend 409, aucune réclamation créée.
- **AC-18.3 — COUVERT** Étant donné que la catégorie ou la description est manquante, quand le client soumet le formulaire, alors le système affiche un message d'erreur. Test TEST-08, SCRUM-37, Jira PASSED. Preuve TEST-08/evidence.md; ui-20261213T150737710Z-15312. HTML bloque formulaire vide sans POST; backend 400 pour champs manquants/blancs/limites.

### SCRUM-17 — Protéger les informations personnelles du profil client (SCRUM-7 — Gestion des clients et des réclamations, High)

- **AC-17.1 — COUVERT** Étant donné que le client est connecté, quand il ouvre son profil, alors le système affiche ses informations personnelles. Test TEST-09, SCRUM-37, Jira PASSED. Preuve TEST-09/evidence.md; ui-20261213T150904486Z-16688. Profil synthétique vu en UI; GET /me n'expose pas password_hash.
- **AC-17.2 — COUVERT** Étant donné que le client est connecté, quand il modifie ses informations avec des valeurs valides, alors le système enregistre les nouvelles informations. Test TEST-09, SCRUM-37, Jira PASSED. Preuve TEST-09/evidence.md. PUT /me modifie A, B inchangé; backend/API seulement.
- **AC-17.3 — NON COUVERT** Étant donné que le client saisit des informations invalides dans son profil, quand il tente de les enregistrer, alors le système affiche une erreur et refuse la modification. Test TEST-09, SCRUM-37, Jira PASSED. Preuve —. La fiche TEST-09 indique que valeurs invalides ne sont pas testées.

### SCRUM-21 — Générer et exécuter une requête SQL sécurisée à partir d'une question (SCRUM-8 — Analyse intelligente des données avec l'IA, High)

- **AC-21.1 — PARTIEL** Étant donné que l'administrateur a saisi une question valide, quand le système traite cette question, alors l'IA génère une requête SQL SELECT adaptée aux données du restaurant. Test TEST-10, SCRUM-37, Jira PASSED. Preuve TEST-10/evidence.md; ui-20261213T150756332Z-8700. Fournisseur Mock déterministe uniquement, aucun vrai LLM.
- **AC-21.2 — COUVERT** Étant donné qu'une requête SQL SELECT valide a été générée, quand le système l'exécute, alors il retourne les résultats sans modifier la base de données. Test TEST-10, SCRUM-37, Jira PASSED. Preuve TEST-10/evidence.md; ui-20261213T150756332Z-8700. Retour de résultats et compteurs inchangés sur DB temporaire.
- **AC-21.3 — COUVERT** Étant donné que la requête générée contient une instruction INSERT, UPDATE, DELETE ou DROP, quand le système vérifie la requête, alors il bloque son exécution et affiche un message de sécurité. Test TEST-10, SCRUM-37, Jira PASSED. Preuve TEST-10/evidence.md. Politique AST et SQLite read-only rejettent les mutations.
- **AC-21.4 — COUVERT** Étant donné qu'une requête SQL retourne un grand nombre de lignes, quand le système exécute cette requête, alors il limite le nombre de résultats affichés. Test TEST-10, SCRUM-37, Jira PASSED. Preuve TEST-10/evidence.md. Backend applique la limite de résultats; UI grand volume non démontrée.

## Observations transversales

- **TEST-01 :** catalogue/recherche/filtres/menus avec fixture Pizza Soleil E2E, alors que la fiche citait Pizza Margherita; SCRUM-9 concerne le stock admin. Lien existant mais non justifié par le comportement testé. Examiner les Stories catalogue existantes avant décision; aucune Story alternative inventée.
- **TEST-05 :** preuve stock réel de la fixture de test : initial 2, commande qty 1, final 1, réservé 0. L’idempotence concerne stock.consume, pas le rejeu complet de l’API paiement.
- **TEST-08 :** création et validation prouvées, mais absence d’une liste client de réclamations après création.
- **TEST-09 :** UI de consultation/isolation; modifications/sécurité également prouvées backend. Pas de route/parcours UI par identifiant de profil; validations invalides non testées.
- **TEST-10 :** UI fournisseur Mock et backend sécuritaire sur DB temporaire. Aucun vrai LLM n’est validé; critère génération IA partiel.

La traçabilité des tickets relevée est TEST-01/02→SCRUM-9, TEST-03/05→SCRUM-13, TEST-04→SCRUM-11, TEST-06→SCRUM-14, TEST-07→SCRUM-15, TEST-08→SCRUM-18, TEST-09→SCRUM-17, TEST-10→SCRUM-21. Parents Epic : SCRUM-5 pour SCRUM-9/11; SCRUM-6 pour SCRUM-13/14/15; SCRUM-7 pour SCRUM-17/18; SCRUM-8 pour SCRUM-21. Aucun lien de dépendance n’est affirmé faute d’inspection complète des champs concernés. La matrice restitue les règles métier des AC sans en ajouter.

Jira : dix runs PASSED (SCRUM-36 7/7, SCRUM-37 3/3), FAIL 0 observé. Plan SCRUM-35 affiche également un agrégat TO DO 10/10, champ distinct. Local : TEST-01..07 E2E PASS; TEST-08 backend 6/6 + UI PASS; TEST-09 backend 5/5 + UI PASS; TEST-10 backend 4/4 + UI PASS Mock; campagne backend 45/45 archivée. Les suites backend TEST-08..10 n’ont pas de payload HTTP/TAP brut conservé; aucune base réelle n’est utilisée.

**Verdict : COUVERTURE PARTIELLEMENT DÉMONTRÉE.** 13 critères sur 27 ne sont pas complètement démontrés. Ne pas déclarer la partie 3 terminée avant d’adresser les lacunes et de résoudre la pertinence TEST-01→SCRUM-9. Détail : [matrice](traceability-matrix-acceptance-criteria.md).
