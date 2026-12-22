# Phase 2B — Audit technique des critères non couverts

**Projet :** Mon-Resto  
**Date de l'audit :** 13 décembre 2026  
**Portée :** examen statique du code et des tests archivés. Aucun test n'a été lancé pendant cet audit. Aucun code métier, fichier `.env`, base de données, ticket Jira/Xray, statut, ou preuve antérieure n'a été modifié.

## Synthèse

Les huit critères correspondent à du code existant; aucun n'est entièrement absent dans les sources examinées. Le niveau de preuve varie : trois critères ont des tests d'API qui exercent le comportement principal, quatre sont implémentés mais ne disposent pas d'une assertion ciblant le critère complet, et les règles de validation du profil ne permettent qu'une validation partielle. Les résultats cités sont historiques : `backend-campaign.md` indique la suite backend à 45/45 PASS; les résultats n'ont pas été réexécutés ici.

| Critère | Conclusion | Priorité de traitement proposée | Résumé |
|---|---|---:|---|
| SCRUM-9 AC-09.1 | **IMPLÉMENTÉ ET TESTÉ** | P2 | API admin expose physique/réservé/disponible; le rendu UI les affiche. Le test vérifie les champs API, pas le tableau UI. |
| SCRUM-9 AC-09.2 | **IMPLÉMENTÉ ET TESTÉ** | P1 | PATCH admin valide et limites existent; les tests couvrent modifications et effets sur disponibilité, sans assert dédié de la valeur numérique disponible dans l'UI admin. |
| SCRUM-13 AC-13.2 | **IMPLÉMENTÉ ET TESTÉ** | P2 | POST commande panier vide renvoie 400; le message est présenté par le client, mais le test existant ne vérifie que le statut HTTP. |
| SCRUM-11 AC-11.3 | **IMPLÉMENTÉ MAIS NON TESTÉ** | P1 | Contrôle agrégé de toutes les lignes avant écriture et transaction avec rollback; aucun test négatif de panier multi-articles dont une ligne est insuffisante. |
| SCRUM-14 AC-14.2 | **IMPLÉMENTÉ MAIS NON TESTÉ** | P1 | Choix `cash` transmis et stocké dans commande/paiement; tests créent des commandes cash mais ne vérifient pas explicitement la persistance de la méthode choisie. |
| SCRUM-14 AC-14.3 | **IMPLÉMENTÉ MAIS NON TESTÉ** | P1 | Choix `delivery`, adresse requise ou reprise du profil, et persistance du type sont codés; le test API ne vérifie pas le type/adresse persistés. |
| SCRUM-14 AC-14.4 | **IMPLÉMENTÉ MAIS NON TESTÉ** | P1 | Choix `pickup` et persistance codés; les tests créent des commandes pickup sans assertion ciblée sur le type persistant ni sur la sélection UI. |
| SCRUM-17 AC-17.3 | **PARTIELLEMENT IMPLÉMENTÉ** | P2 | Nom et chaînes ont des contraintes de type/longueur; téléphone et adresse n'ont pas de validation de format. Aucun test de valeurs invalides n'est présent dans les preuves identifiées. |

Les priorités P1/P2 sont des priorités de vérification proposées pour cette remédiation, pas les champs Priority de Jira.

## Détail par critère

### 1. SCRUM-9 AC-09.1 — afficher stock physique, réservé et disponible

**Conclusion : IMPLÉMENTÉ ET TESTÉ (couche API); le rendu UI n'a pas de test dédié identifié.**

- **Route et calcul :** `server/routes/admin.js:L14-L16` protège les routes admin par authentification et rôle admin. `server/routes/admin.js:L216-L222` expose une route GET `/api/admin/stock` qui lit `s.quantity`, `s.reserved` et calcule `s.quantity-s.reserved AS available` depuis `stock` jointe à `items`.
- **Rendu UI :** `public/js/app.js:L1407-L1418` rend les cellules « Physique », « Réservé » et « Disponible » à partir des propriétés `quantity`, `reserved` et `available`. `public/js/app.js:L1421-L1428` charge la route `/admin/stock` et conserve la liste retournée.
- **Test existant :** `test/api.test.js:L264-L271` récupère une ligne par `/admin/stock` et vérifie quantité, réservé et disponible après réservation cash. Le rapport historique `test-results/xray-evidence/backend-campaign.md:L5-L10` indique 45/45 tests backend PASS pour la suite complète.
- **Limite de preuve :** aucun scénario Playwright identifié n'ouvre l'interface stock admin et n'affirme visuellement ces trois valeurs ensemble. Le test API vérifie la structure et les données, pas le rendu de la page.
- **Test complémentaire recommandé :** un test UI admin en base isolée qui ouvre la page stock et compare les trois cellules à la réponse API; aucun test n'a été créé ou lancé.

### 2. SCRUM-9 AC-09.2 — administrateur modifie le stock physique

**Conclusion : IMPLÉMENTÉ ET TESTÉ (API et recalcul de disponibilité du catalogue; interface non exercée de bout en bout).**

- **Route/validations :** `server/routes/admin.js:L228-L238` expose PATCH `/api/admin/stock/items/:id`, valide l'identifiant et la quantité entière dans `[0, 1 000 000]`, valide optionnellement le seuil, appelle `stock.setQuantity`, puis retourne la quantité, le réservé et le disponible calculé. Le middleware admin commun est `server/routes/admin.js:L14-L16`.
- **Mutation SQL :** `server/lib/stock.js:L161-L174` refuse une quantité inférieure aux unités réservées, met à jour la quantité physique et éventuellement le seuil, recalcule implicitement `quantity-reserved` à la lecture et consigne un mouvement d'ajustement lorsque la quantité change.
- **UI :** `public/js/app.js:L1407-L1415` rend l'entrée quantité physique et le bouton Enregistrer; `public/js/app.js:L2621-L2628` envoie le PATCH et recharge le tableau après succès.
- **Tests existants :** `test/api.test.js:L238-L254` couvre des entrées invalides, puis modifie la quantité à 2, 0 et 2 et vérifie via `/items/:id` les états `low`/`out` et la disponibilité de vente. Le résultat archivé de la suite globale est 45/45 PASS (`backend-campaign.md:L5-L10`).
- **Limite :** les tests démontrent les mutations backend et leurs effets de statut/disponibilité de vente; aucun test UI admin ne clique Enregistrer. Le test ciblé ne vérifie pas explicitement la valeur numérique de `available` sur `/admin/stock` immédiatement après la modification.
- **Test complémentaire recommandé :** vérifier par API et UI une modification contrôlée (quantity et reserved distincts), la nouvelle valeur `available = quantity - reserved` et le mouvement d'ajustement, sur DB isolée.

### 3. SCRUM-13 AC-13.2 — refuser une commande si le panier est vide

**Conclusion : IMPLÉMENTÉ ET TESTÉ pour le refus HTTP; le message n'est pas asserté dans le test existant.**

- **Validation backend :** `server/lib/orderService.js:L29-L34` récupère les lignes, puis lève une erreur 400 « Votre panier est vide » avant tout calcul/écriture de commande si la liste est vide. `server/routes/customer.js:L133-L136` appelle cette fonction pour POST `/api/orders` dans une transaction et ne renvoie 201 qu'en cas de succès.
- **Présentation UI :** `public/js/app.js:L536-L553` rend le formulaire de checkout (avec `novalidate`); `public/js/app.js:L3043-L3052` soumet le POST; `public/js/app.js:L3057-L3063` affiche les erreurs dans la zone `form-error`. `server/index.js:L36-L43` sérialise les `HttpError` en JSON `{error: message}`.
- **Test existant :** `test/api.test.js:L110-L116` soumet une commande cash avec panier vide et vérifie HTTP 400. Ce test est inclus dans le rapport de suite backend PASS 45/45 (`backend-campaign.md:L5-L10`). Les tests E2E `TEST-03` gèrent le contenu du panier mais ne soumettent pas une commande vide; le test d'historique vide (`test/e2e/orders.spec.js:L118-L128`) porte sur l'historique, pas le checkout.
- **Limite :** le test d'API ne vérifie pas le corps d'erreur ni le message visible. La réponse et le gestionnaire UI sont présents dans le code; l'affichage exact du message n'a pas de preuve d'exécution archivées pour ce cas.
- **Test complémentaire recommandé :** scénario UI avec client synthétique et panier vide, soumission au checkout, assertion du message explicatif, absence de POST 201 et absence de commande créée; DB temporaire uniquement.

### 4. SCRUM-11 AC-11.3 — refuser atomiquement un panier multi-articles si une ligne dépasse le stock

**Conclusion : IMPLÉMENTÉ MAIS NON TESTÉ pour le cas négatif multi-articles exact.**

- **Agrégation et validation avant écriture :** `server/lib/stock.js:L4-L24` agrège les besoins de toutes les lignes/articles et composants de menus par `item_id`; `server/lib/stock.js:L42-L53` compare tous les besoins aux disponibilités. `server/lib/orderService.js:L29-L35` vérifie l'ensemble des lignes et lance l'erreur de rupture avant les INSERT de commande/paiement (`L42-L60`).
- **Atomicité transactionnelle :** `server/routes/customer.js:L133-L135` exécute la création dans `tx`; `server/lib/db.js:L308-L318` annule avec `ROLLBACK` si une erreur survient. Les réservations sont elles-mêmes créées par `stock.reserve` après les contrôles (`server/lib/stock.js:L83-L112`). Ainsi, le chemin de création ne commence aucune écriture avant que la suffisance de toutes les lignes ait été vérifiée; un échec ultérieur dans la transaction est rollbacké.
- **Tests existants :** `test/api.test.js:L300-L308` vérifie un refus pour un menu dont un composant a un stock nul et aucune réservation active, mais le panier ne représente pas plusieurs lignes indépendantes. `test/api.test.js:L313-L325` vérifie un panier multi-menus accepté lorsque les stocks suffisent. `test/api.test.js:L339-L343` couvre une quantité insuffisante sur une seule ligne. Le test Xray `TEST-04` vérifie également une seule ligne (`test/e2e/catalog-cart.spec.js:L193-L252`; preuve archivée `TEST-04/evidence.md:L3-L7`). Aucun de ces scénarios n'établit le refus atomique demandé pour plusieurs articles dont un seul est insuffisant.
- **Résultat disponible :** le rapport backend global indique 45/45 PASS (`backend-campaign.md:L5-L10`); il ne fournit pas une assertion ou un résultat isolé pour l'AC multi-articles négatif, puisqu'il n'existe pas dans le code de test identifié.
- **Test complémentaire recommandé (P1) :** deux lignes de panier de fixtures distinctes, stock suffisant pour A et insuffisant pour B; tenter POST `/orders`, vérifier 409/message, aucun ordre/paiement, aucune réservation/mouvement/consommation partielle et état avant/après identique.

### 5. SCRUM-14 AC-14.2 — choisir et enregistrer le paiement en espèces

**Conclusion : IMPLÉMENTÉ MAIS NON TESTÉ par une assertion de persistance du choix.**

- **UI :** `public/js/app.js:L545-L552` propose les radios `card` et `cash`; `public/js/app.js:L557-L565` masque les champs carte si l'utilisateur choisit `cash` et adapte le libellé du bouton. `public/js/app.js:L3043-L3049` inclut le `payment_method` choisi dans POST `/api/orders`.
- **Backend et stockage :** `server/lib/orderService.js:L20-L21` n'accepte que `card` ou `cash`; `L40-L46` fixe l'état de paiement à `pending` pour `cash` et persiste la méthode dans `orders.payment_method`; `L57-L61` crée la ligne `payments` avec méthode et état correspondants. Le paiement cash est simulé/consigné; aucun prestataire de paiement espèces externe n'est appelé.
- **Test existant :** `test/api.test.js:L268-L280` crée une commande cash et vérifie sa création/réservation et l'état du stock. D'autres appels cash existent aux lignes 305, 319 et 329. La suite backend historique est 45/45 PASS (`backend-campaign.md:L5-L10`).
- **Limite :** les assertions consultées ne comparent pas `order.payment_method` ni `payment.method` à `cash`, et aucun scénario E2E n'actionne le radio cash. L'exécution du chemin cash n'est donc pas preuve que le choix est persisté comme exigé.
- **Test complémentaire recommandé (P1) :** sélectionner cash en UI, créer la commande avec une fixture, vérifier `orders.payment_method='cash'`, `payments.method='cash'`, statut de paiement pending et affichage du mode dans le détail; DB isolée.

### 6. SCRUM-14 AC-14.3 — choisir et enregistrer la livraison

**Conclusion : IMPLÉMENTÉ MAIS NON TESTÉ par une assertion de persistance du mode.**

- **UI :** `public/js/app.js:L538-L544` propose livraison/retrait et le champ d'adresse; `L2900-L2912` enregistre le mode sélectionné dans l'état UI, recharge le panier pour le calcul associé et rafraîchit le checkout. `L3043-L3049` transmet `order_type` et `address` au POST.
- **Backend/stockage :** `server/lib/orderService.js:L18-L19` n'accepte que les deux modes; `L26-L27` valide l'adresse de livraison ou utilise celle du profil; `L36-L39` calcule les totaux selon le type; `L42-L46` persiste `order_type` et `address` dans `orders`.
- **Test existant :** `test/api.test.js:L115-L116` envoie un ordre de type delivery avec adresse vide, s'appuyant sur l'adresse du profil, puis vérifie HTTP 201. `test/api.test.js:L87-L90` vérifie séparément le calcul des frais panier en livraison. La campagne backend globale est rapportée PASS 45/45 (`backend-campaign.md:L5-L10`).
- **Limite :** le test d'ordre ne vérifie pas la valeur `order_type`/`address` retournée ou relue après création; aucun test UI n'actionne la radio delivery et ne vérifie la persistance du choix.
- **Test complémentaire recommandé (P1) :** sélectionner livraison en UI avec adresse synthétique; vérifier POST, valeur persistée `delivery`, adresse et frais applicables. Ajouter un cas sans adresse de profil/champ pour vérifier le refus attendu; DB isolée.

### 7. SCRUM-14 AC-14.4 — choisir et enregistrer le retrait sur place

**Conclusion : IMPLÉMENTÉ MAIS NON TESTÉ par une assertion ciblée du choix persisté.**

- **UI :** `public/js/app.js:L538-L544` propose le radio `pickup` affiché « À emporter »; `L2900-L2912` met à jour le mode de réception; le checkout transmet ensuite `order_type` (`L3043-L3049`). Le détail de commande distingue retrait et livraison (`public/js/app.js:L677-L678`).
- **Backend/stockage :** `server/lib/orderService.js:L18-L19` valide `pickup`; `L26-L27` ne demande pas d'adresse pour le retrait; `L42-L46` persiste le type dans la commande.
- **Tests existants :** la majorité des tests de commande emploient `order_type: 'pickup'`, notamment `test/api.test.js:L112`, `L119`, `L125`, `L268`, `L283`, `L305`, `L319` et `L329`; le test Xray TEST-05 suit aussi le parcours pickup (E2E `test/e2e/catalog-cart.spec.js:L308-L323`). Le résultat archivé de la campagne backend globale est PASS 45/45 (`backend-campaign.md:L5-L10`); le dossier TEST-05 contient un run UI PASS (`TEST-05/evidence.md:L1-L9`).
- **Limite :** ces tests exercent des commandes pickup mais les assertions ciblent paiement, stock, création ou statuts, pas l'enregistrement de `order_type='pickup'` après choix du radio. Dans TEST-05, le choix est le comportement par défaut, il n'y a pas d'assert de persistance du type.
- **Test complémentaire recommandé (P1) :** basculer explicitement vers pickup, confirmer la commande, puis contrôler `order_type='pickup'`, absence d'adresse de livraison requise et indication de retrait affichée; DB isolée.

### 8. SCRUM-17 AC-17.3 — refuser les valeurs de profil invalides

**Conclusion : PARTIELLEMENT IMPLÉMENTÉ.**

- **UI :** `public/js/app.js:L704-L714` rend le formulaire profil et marque le nom `required`; le formulaire utilise `novalidate`, donc la validation métier est côté serveur. `public/js/app.js:L3023-L3025` transmet les valeurs au PUT `/api/me`; `L3057-L3063` affiche l'erreur serveur dans `form-error`.
- **Route et validations :** `server/routes/customer.js:L16-L21` valide le nom par `reqString(min:2,max:80)`, le téléphone par `optString(max:30)`, l'adresse par `optString(max:200)`, puis seulement après validation met à jour `users` avec une instruction UPDATE.
- **Règles communes :** `server/lib/util.js:L7-L16` rejette les valeurs non-strings, les chaînes obligatoires vides/trop courtes ou au-delà des maxima; `optString` autorise `null` et chaîne vide comme absence. Le nom est donc contraint, ainsi que les tailles/type des champs texte.
- **Validation manquante/indéterminée :** aucun format de téléphone n'est contrôlé (ex. une chaîne alphabétique non vide de moins de 30 caractères passe); l'adresse est du texte libre limité à 200 caractères. Le critère Jira ne définit pas quelles valeurs doivent compter comme invalides, donc on ne peut pas inférer les formats attendus. Le code ne fournit pas de règles de domaine pour invalider ces valeurs.
- **Tests disponibles :** `test/profileSecurity.test.js:L41-L47` et `L85-L109` couvrent des mises à jour valides et l'isolation des comptes; `L112-L120` teste l'absence d'authentification, pas la validation des valeurs. La campagne ciblée rapporte TEST-09 backend 5/5 PASS (`backend-campaign.md:L7-L9`), mais aucune assertion sur nom trop court, champs de mauvais type, phone invalide ou adresse hors limite n'est présente dans ces tests. L'E2E TEST-09 vérifie l'affichage/isolation du profil (`test/e2e/profile-security.spec.js:L17-L44`), pas une soumission invalide.
- **Test complémentaire recommandé (P2) :** définir d'abord avec le produit les formats/règles invalides attendus pour chaque champ; ensuite tester types, limites, chaîne blanche, numéro de téléphone invalide selon règle convenue, réponse/message et absence de mise à jour partielle, avec un compte synthétique et DB temporaire.

## Fonctionnalités réellement absentes

Aucune fonctionnalité demandée n'est manifestement absente du code consulté. Sont absentes des **preuves ciblées** : l'UI stock admin en E2E, le refus atomique d'un panier réellement multi-lignes avec une ligne insuffisante, l'assertion de méthode cash/delivery/pickup persistée, et les tests de valeurs de profil invalides. Pour AC-17.3, il manque aussi une définition produit précise des valeurs invalides à appliquer. Ces lacunes de test ou de spécification ne démontrent pas une absence de fonctionnalité métier.

## Priorité consolidée des tests complémentaires

1. **P1 — AC-11.3 :** démontrer l'absence d'écritures partielles lorsque l'une de plusieurs lignes est insuffisante (risque d'intégrité commande/stock).
2. **P1 — AC-09.2 :** vérifier modification admin et recalcul numérique du disponible, avec avant/après et journal d'ajustement.
3. **P1 — AC-14.2, AC-14.3, AC-14.4 :** vérifier choix explicite et persistance des trois combinaisons de paiement/réception; réutiliser les mêmes fixtures synthétiques, sans appel financier externe.
4. **P2 — AC-09.1 :** vérifier les trois valeurs rendues dans le tableau admin.
5. **P2 — AC-13.2 :** vérifier l'erreur explicative visible et l'absence de commande depuis le checkout vide.
6. **P2 — AC-17.3 :** convenir des règles de validation avec le produit avant de définir les cas invalides.

## Résultats et limites de l'audit

- Résultat d'exécution historique disponible : suite backend complète 45/45 PASS le 13 décembre 2026 (`test-results/xray-evidence/backend-campaign.md:L5-L10`); suite profil TEST-09 ciblée 5/5 PASS (`L7-L9`); exécutions E2E TEST-04 et TEST-05 archivées PASS dans leurs fichiers `evidence.md`.
- Ces PASS sont des résultats des exécutions archivées et n'ont été ni modifiés ni rejoués. Le succès d'une suite entière ne constitue pas une preuve Xray d'acceptation pour les assertions absentes décrites ici.
- Audit effectué sans accès aux fichiers SQLite réels ou de test, sans lecture de `.env` et sans lancement de commande de test. Conclusions limitées aux sources et artefacts textuels déjà présents.
- Aucun statut Jira/Xray ni résultat PASS/FAIL n'a été modifié. La couverture Xray reste à l'état 16 COUVERTS, 3 PARTIELS, 8 NON COUVERTS jusqu'à une décision et des preuves complémentaires; cet audit de code ne reclasse pas les critères dans Jira.
