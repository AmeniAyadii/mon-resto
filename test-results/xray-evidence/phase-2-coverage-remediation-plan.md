# Phase 2 — Plan de remédiation de couverture Xray

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Nature de ce livrable :** audit en lecture seule et plan soumis à validation. Aucun ticket Jira/Xray, statut, campagne, code métier, base de données, fichier `.env` ou preuve historique n'a été modifié. Aucune suite n'a été relancée.

## 1. Sources et portée

Rapports locaux examinés : `audit-acceptance-criteria.md`, `audit-acceptance-criteria.json`, `traceability-matrix-acceptance-criteria.md`, `reprise-audit-final-2026-12-13.md`, `coverage-test-01-to-10.md`, `final-xray-audit.md`, les fiches TEST-01 à TEST-10 et les dossiers `TEST-01/` à `TEST-10/`. Les sources historiques ont été conservées telles quelles.

Les sources locales classent les 27 critères initiaux ainsi : **14 couverts, 4 partiels, 9 non couverts**. Cette qualification est une mesure de preuve d'acceptation, distincte du statut d'exécution Jira.

## 2. Résumé des constats

1. **TEST-01 :** l'exécution vérifie la consultation/recherche/filtrage du catalogue, tandis que SCRUM-9 porte sur l'administration des quantités de stock. La recherche Jira `text ~ "catalogue"` n'a révélé aucune Story de consultation du catalogue; elle a retourné SCRUM-5 (Epic), SCRUM-25 (TEST-01), SCRUM-26 et SCRUM-35/36. SCRUM-10 porte sur les alertes de stock et SCRUM-12 sur le réapprovisionnement. Aucun candidat Story exact n'est donc démontré. Le lien TEST-01 → SCRUM-9 ne doit pas être déplacé vers une Story inventée; il faut soit identifier une Story catalogue existante par une recherche exhaustive par type/description, soit reconnaître l'absence de Story correspondante et faire valider la création/correction du besoin Jira.
2. **Éléments de preuve déjà disponibles :** TEST-04 vérifie une commande au-delà du stock disponible et son refus; TEST-05 vérifie une commande acceptée avec stock initial 2 et quantité commandée 1. Ces preuves sont pertinentes respectivement pour SCRUM-9 AC-09.3 et SCRUM-11 AC-11.1, même si les liens principaux des tests sont vers une autre Story. À valider dans la matrice comme preuve croisée; aucun statut Xray ne doit être changé.
3. **Huit vrais manques de scénario** subsistent après réutilisation proposée de TEST-04/05 : AC-09.1, AC-09.2, AC-13.2, AC-11.3, AC-14.2, AC-14.3, AC-14.4 et AC-17.3. Leur ajout à Xray et toute exécution sont proposés, pas effectués.
4. **TEST-10 / AC-21.1 demeure partiel :** les preuves montrent une interface UI configurée avec fournisseur Mock déterministe et des tests backend de politique/exécution SQL. Elles ne démontrent pas la génération par un véritable LLM. Il faut conserver le résultat Xray PASS éventuel et qualifier explicitement la limite de portée de la preuve; ne pas écrire « LLM réel ».
5. **Agrégat SCRUM-35 :** dans la vue Jira consultée, le Test Plan contient TEST-01 à TEST-10 et affiche `TO DO 10 (100%)`; chaque ligne visible indiquait zéro exécution et dernier statut TO DO. Les fiches SCRUM-36/37 sont des tickets d'exécution distincts. Xray calcule un statut dans le contexte du Plan à partir des Test Runs des Tests inclus et des Test Executions associées au Plan; le statut d'un Test représente son dernier état consolidé dans ce contexte. Un Plan peut donc rester TO DO malgré des résultats consignés dans des Exécutions qui ne sont pas reconnues/associées à ce Plan, ou en présence d'un run TODO plus récent selon la configuration. La documentation officielle Xray distingue explicitement ces contextes ([calcul des statuts et couverture](https://docs.getxray.app/space/XRAYCLOUD/44565101/Understanding%2Bthe%2Bcalculation%2Bof%2Bcoverage%2Bstatus%2Band%2Bthe%2Bstatus%2Bof%2BTests), [rapport des Test Plans](https://docs.getxray.app/space/XRAY/301700792/Test%2BPlans%2BReport)). L'observation de la vue Plan ne permet pas de départager la cause exacte; il faut corriger la relation Plan ↔ Execution/Test Run seulement après inspection de tous les liens et de la configuration de contexte.

## 3. Critères PARTIELS — preuves existantes et plan

| Critère | État documenté | Preuve existante / constat | Proposition de remédiation documentaire |
|---|---|---|---|
| SCRUM-9 AC-09.3 — refus si stock insuffisant + message | PARTIEL, TEST-02 | TEST-02 prouve produit à stock nul, désactivation UI, POST panier 409 et absence de changement panier/stock. TEST-04 ajoute le refus de validation de commande au-delà du stock avec HTTP 409, message, état inchangé et aucune commande/paiement. | Compléter la référence de preuve AC-09.3 avec `TEST-04/evidence.md`, `http-responses.json`, `sqlite-checks.json` et la capture de refus; conserver TEST-02 et son résultat. Revoir ensuite le classement de couverture : TEST-04 semble satisfaire le scénario d'acceptation complet. Pas de nouveau test requis si la preuve est acceptée comme applicable à AC-09.3. |
| SCRUM-13 AC-13.1 — commande enregistrée avec numéro unique | PARTIEL, TEST-05 | TEST-05 prouve POST 201, création et identifiant de commande 1. Un seul identifiant observé ne démontre pas, à lui seul, l'unicité. | Documenter `TEST-05/evidence.md` et `sqlite-checks.json` comme preuve de création/identifiant. Conserver PARTIEL pour le volet unicité jusqu'à preuve comparative de plusieurs commandes ou contrainte/index unique vérifiée dans le schéma/test existant; ne pas relancer la campagne pour cette seule rédaction. |
| SCRUM-14 AC-14.1 — paiement par carte | PARTIEL, TEST-06 | TEST-06 ne prouve que le refus simulé HTTP 402. TEST-05 prouve une commande acceptée avec méthode carte et paiement payé, mais ne constitue pas nécessairement une preuve complète de saisie UI des champs carte. | Ajouter TEST-05 comme preuve complémentaire de paiement accepté; garder le cas de refus TEST-06. La sélection et saisie UI ne seront considérées démontrées que si la capture/trace existante les montre. Sinon le critère reste PARTIEL; aucune modification du statut PASS de TEST-06. |
| SCRUM-21 AC-21.1 — génération SQL par l'IA | PARTIEL, TEST-10 | `TEST-10/evidence.md`, `ui-20261213T150756332Z-8700`, tests backend 4/4. Fournisseur de l'UI explicitement Mock; SELECT déterministe, pas de vrai LLM prouvé. | Compléter la documentation des étapes et résultats backend/UI en séparant clairement Mock et politique SQL. Garder PARTIEL. Pour couvrir l'AC au sens « IA génère », une preuve d'un fournisseur LLM réel configuré et de sorties contrôlées est nécessaire; elle n'est pas disponible dans les preuves inspectées. |

## 4. Critères NON COUVERTS — fonctionnalité, scénario, risque

Le code et les tests existants ont été recherchés en lecture seule (`server/routes`, `server/lib`, `public/js/app.js`, `test/`, `test/e2e/`). Les remarques sur la fonctionnalité ci-dessous sont des indices de code/tests, pas une validation fonctionnelle fraîche. Tout nouveau scénario doit utiliser exclusivement la base isolée/temporaire des tests et des comptes/produits synthétiques; aucune base réelle ne doit être ciblée.

| Critère | Fonctionnalité / scénario existant | Décision proposée pour Xray | Préconditions et sécurité d'une exécution future |
|---|---|---|---|
| SCRUM-9 AC-09.1 — admin voit physique, réservé, disponible | Interface admin et API `/admin/stock` existent (`public/js/app.js`, recherches locales); aucun scénario existant ne prouve visuellement/API les trois valeurs ensemble. | Nouveau cas Xray requis si ce critère reste dans le périmètre. | Compte admin synthétique, article fixture, quantités contrôlées; lecture seule, faible risque sur DB temporaire. |
| SCRUM-9 AC-09.2 — admin modifie quantité physique et disponible actualisé | Interface admin et PATCH `/admin/stock/items/:id` existent (`public/js/app.js`); tests API voisins existent, mais les preuves Xray auditées ne démontrent pas ce parcours et recalcul. | Nouveau cas Xray requis; éventuellement réutiliser/extraire une assertion existante seulement après lecture de ses artefacts et correspondance exacte des critères. | Compte admin et article fixture; mutation acceptable seulement dans DB de test isolée avec snapshot avant/après. Aucun test sur DB réelle. |
| SCRUM-13 AC-13.2 — panier vide rejeté avec message | TEST-03 retire la ligne et prouve panier vide, mais ne tente pas la validation de commande vide. UI checkout et service de commande existent. | Nouveau cas Xray requis (ou extension documentée de TEST-03 si le même scénario est jugé cohérent); il faut une preuve d'absence de commande et du message explicatif. | Client synthétique, panier vide, DB temporaire; aucun effet externe attendu, vérifier zéro commande créée. |
| SCRUM-11 AC-11.1 — commande acceptée si stock suffisant | TEST-05 couvre stock 2, quantité 1, commande et paiement acceptés; preuve locale directe. | Pas de nouveau test proposé. Ajouter TEST-05 comme preuve croisée dans la matrice/traçabilité de ce critère après validation de son adéquation; ne pas altérer ses résultats. | Preuve déjà obtenue sur fixture E2E; aucune relance nécessaire pour la documentation. |
| SCRUM-11 AC-11.3 — panier multi-article refusé entièrement si une ligne est insuffisante | TEST-04 prouve un refus mono-article seulement; service stock/commande existe. Atomicité multi-article non démontrée. | Nouveau cas Xray requis. | Deux articles fixtures, stock suffisant pour un et insuffisant pour l'autre; DB temporaire; vérifier zéro commande/paiement et aucune réservation/consommation/mouvement partiel. Risque maîtrisable en isolation. |
| SCRUM-14 AC-14.2 — paiement espèces choisi et enregistré | UI offre `cash`; certaines données/tests API emploient cash, mais aucune preuve d'action UI correspondante dans les artefacts Xray identifiés. | Nouveau cas Xray requis, sauf si l'inspection des traces existantes révèle l'action et la valeur persistée. | Client, panier/stock synthétiques; paiement simulé sans prestataire financier; DB temporaire. |
| SCRUM-14 AC-14.3 — livraison choisie et enregistrée | UI offre livraison; aucune preuve Xray de sélection/persistance identifiée. | Nouveau cas Xray requis, sauf preuve existante retrouvée. | Client, adresse synthétique valide, panier et stock synthétiques; aucun service de livraison réel; DB temporaire. |
| SCRUM-14 AC-14.4 — retrait choisi et enregistré | UI offre retrait/à emporter; données et tests utilisent `pickup`, mais la preuve Xray inspectée n'établit pas le choix UI/persistance pour ce critère. | Nouveau cas Xray requis, sauf preuve existante retrouvée. | Client, panier et stock synthétiques; paiement de test sans mouvement financier réel; DB temporaire. |
| SCRUM-17 AC-17.3 — valeurs invalides refusées avec erreur | `PUT /me` existe; fiche TEST-09 dit explicitement que les valeurs invalides ne sont pas testées. | Nouveau cas Xray requis (ou extension de TEST-09 si validation invalides est ajoutée au même cas); couvrir erreurs pertinentes et absence de modification. | Profil synthétique, entrées invalides représentatives des validateurs existants, DB temporaire; aucun compte réel. |

**Hors périmètre :** les neuf critères ne sont pas à qualifier globalement d'hors périmètre sur les seules preuves présentes. Les interfaces/API indiquent que la plupart des comportements sont prévus; ce sont surtout des lacunes de démonstration. Aucun critère ne peut être déclaré hors périmètre sans décision produit explicite et correction/clarification de son AC dans Jira. AC-21.1 nécessite en plus une vraie preuve fournisseur LLM si le terme « IA » est une exigence officielle.

## 5. Liens Epic, Stories, tests et priorités

La matrice locale associe les huit Stories prioritaires (toutes marquées **High** dans l'audit antérieur) à leurs Epics ainsi :

| Epic | Stories | Tests Xray actuellement associés selon la matrice locale | Résumé de couverture documentaire |
|---|---|---|---|
| SCRUM-5 — Gestion du catalogue et des stocks | SCRUM-9, SCRUM-11 | SCRUM-9 ← TEST-01/02; SCRUM-11 ← TEST-04 | SCRUM-9: AC-09.1/09.2 manquants, 09.3 à compléter par TEST-04. SCRUM-11: AC-11.1 preuve TEST-05 à réutiliser; AC-11.3 manquant; 11.2 couvert. TEST-01 ne valide pas les AC de stock admin de SCRUM-9. |
| SCRUM-6 — Gestion des commandes et suivi | SCRUM-13, SCRUM-14, SCRUM-15 | SCRUM-13 ← TEST-03/05; SCRUM-14 ← TEST-06; SCRUM-15 ← TEST-07 | SCRUM-13 AC-13.2 manque; AC-13.1 partiel. SCRUM-14 AC-14.1 partiel et 14.2–14.4 manquants. SCRUM-15 documentée couverte selon la matrice locale. |
| SCRUM-7 — Gestion des clients et des réclamations | SCRUM-17, SCRUM-18 | SCRUM-17 ← TEST-09; SCRUM-18 ← TEST-08 | SCRUM-17 AC-17.3 manque; SCRUM-18 documentée couverte, sous réserve que l'absence de liste client soit bien hors des AC testés. |
| SCRUM-8 — Analyse intelligente des données avec l'IA | SCRUM-21 | SCRUM-21 ← TEST-10 | AC-21.1 partiel (Mock); AC-21.2–21.4 documentées couvertes avec limites de preuve précisées dans la matrice. |

**Priorités :** la matrice antérieure donne High pour les huit Stories, mais cette phase n'a pas établi une lecture directe et complète du champ de priorité sur chacune des huit pages Jira. La confirmation formelle de priorité reste à faire avant de conclure que toute Story prioritaire est couverte. Au vu de l'audit, plusieurs AC High restent partiels/non couverts; la couverture complète des Stories prioritaires n'est donc pas démontrée.

**Dépendances :** les Epics parents SCRUM-5/6/7/8 ont été observés dans l'audit de traçabilité; la navigation de cette phase a confirmé le parent SCRUM-5 de SCRUM-10 et SCRUM-12. Aucune relation de dépendance (`blocks`/`is blocked by`) entre les huit Stories n'est établie par les éléments inspectés. Les sections de tickets associés n'ont pas été vérifiées exhaustivement sur chacune des huit Stories; il serait inexact de conclure qu'il n'existe aucune dépendance. Action de lecture Jira restante : ouvrir SCRUM-9, 11, 13, 14, 15, 17, 18, 21, relever les liens de dépendance entrants/sortants et comparer avec les parents Epic.

## 6. Test Plan et Test Executions

- **SCRUM-35 :** la vue Jira observée liste TEST-01 à TEST-10. Son indicateur `TO DO 10 (100%)` est un statut Xray agrégé dans le contexte de plan, pas le workflow de SCRUM-35 ni une preuve de résultat de campagne. Les dix lignes visibles indiquaient `#Exécutions des Tests = 0` et `Dernier Statut = TO DO` dans ce contexte.
- **SCRUM-36 et SCRUM-37 :** l'historique local et les observations des sessions antérieures rapportent respectivement 7/7 PASS et 3/3 PASS. Dans cette reprise, le panneau Xray intégré de SCRUM-36 est resté en chargement et les lignes de runs n'ont pas été ré-observées; le contenu de SCRUM-37 n'a pas été rechargé pour cette vérification. Les résultats précédents ne sont donc pas ici présentés comme une nouvelle vérification Jira.
- **Cause exacte du décalage :** pas prouvée. L'absence de relation d'exécution affichée pour les dix tests du Plan est cohérente avec l'agrégat TO DO, mais il faut examiner les liens Plan–Execution, Test–Execution et les runs/environnements/versions, ainsi que l'existence de runs TODO plus récents. Ne pas changer de résultat ou de lien avant cet examen.
- **Vérification demandée après correction future :** rouvrir SCRUM-35, SCRUM-36 et SCRUM-37; confirmer les dix Tests dans le Plan et leur distribution 7 + 3, les relations avec les Exécutions, le dernier Test Run de chaque Test dans le contexte du Plan, et l'absence d'écrasement des preuves historiques.

## 7. Corrections Jira/Xray proposées — aucune exécutée

1. Ne pas toucher au statut PASS de TEST-01 à TEST-09 (ni au résultat Xray de TEST-10) sans preuve Jira contradictoire.
2. Résoudre la Story cible de TEST-01 par recherche issue-type Story, titre et description; si aucune n'existe, demander une décision produit/Jira plutôt que de relier le test à SCRUM-9 ou à un Epic sans justification.
3. Après validation des artefacts, compléter la traçabilité d'AC-09.3 vers TEST-04 et d'AC-11.1 vers TEST-05; conserver les liens et résultats actuels des Tests.
4. Documenter les limites de TEST-10 comme Mock et la portée exacte des preuves backend/UI; garder AC-21.1 partiel.
5. Ajouter au Test Plan les Tests nouveaux seulement après validation du présent plan; distribuer les tests dans une exécution pertinente après décision, sans altérer les exécutions existantes.
6. Vérifier et corriger, si nécessaire, les relations SCRUM-35 ↔ SCRUM-36/37 pour que le calcul du plan reflète les runs réellement attachés. Toute correction exige de constater auparavant la relation manquante ou le run TODO à l'origine de l'écart.
7. Compléter les descriptions/observations des Test Runs existants avec références aux artefacts conservés, sans réécrire les statuts ou supprimer les historiques.

## 8. Exigences officiellement satisfaites et limitations à ce stade

### Satisfaites par l'analyse présente

- Sources historiques de couverture et preuves TEST-01 à TEST-10 repérées et conservées.
- Recherche Jira du candidat catalogue effectuée; SCRUM-9, SCRUM-10 et SCRUM-12 ne sont pas des Stories de consultation du catalogue selon leurs résumés/critères visibles.
- Les preuves TEST-04/TEST-05 potentiellement réutilisables pour AC-09.3/AC-11.1 sont identifiées sans nouvelle exécution.
- Les neuf lacunes initiales ont été réparties entre lacunes de scénario/proof, avec indication de fonctionnalité, de préparation et de risque fondée sur code/tests existants.
- La cause générale de l'agrégat Xray est distinguée des résultats des tickets Execution selon la sémantique officielle Xray; la cause exacte de cette instance reste non prouvée.
- Aucune écriture Jira/Xray ni modification de code/configuration/données n'a été réalisée.

### Limitations restantes — partie 3 non déclarée terminée

- Story catalogue exacte non trouvée/démontrée; lien TEST-01 → SCRUM-9 demeure incohérent avec le scénario.
- Priorité des huit Stories et dépendances inter-Stories à vérifier directement de façon exhaustive dans Jira.
- Statuts Test Run actuels de SCRUM-36/SCRUM-37 non revalidés dans cette reprise en raison du panneau Xray bloqué; l'historique local rapporte PASS 7/7 + 3/3, tandis que SCRUM-35 indique TO DO 10/10.
- Relation d'exécution responsable de la différence d'agrégat non déterminée.
- Les critères AC-09.1, 09.2, 13.2, 11.3, 14.2–14.4 et 17.3 restent sans preuve acceptée; AC-13.1 et AC-14.1 restent partiels; AC-21.1 reste partiel tant qu'un vrai LLM n'est pas prouvé.
- La matrice n'est pas encore mise à jour à partir des deux preuves croisées proposées; cette mise à jour et les corrections documentaires Jira/Xray doivent suivre l'approbation du plan.

## 9. Actions soumises à autorisation/décision

Les preuves croisées TEST-04/TEST-05 et la recherche Story TEST-01 ont été réalisées et consignées dans l'actualisation Phase 2A ci-dessous. Les décisions restantes sont : (a) arbitrer la Story catalogue manquante ou l'identification d'une Story existante hors des résultats; (b) approuver les huit scénarios nouveaux/étendus proposés; (c) décider s'il faut prouver un fournisseur LLM réel ou clarifier AC-21.1; (d) autoriser toute correction des liens Plan/Execution seulement après établissement du lien fautif. Toute exécution future doit utiliser DB temporaire et fixtures synthétiques.

## 10. Actualisation Phase 2A — réutilisation et résolution de TEST-01

Cette actualisation a été faite après vérification des artefacts et recherche Jira en lecture seule; elle ne réalise aucune écriture Jira/Xray.

- **TEST-04 → SCRUM-9 AC-09.3 :** confirmé comme preuve croisée exacte : disponible 2, panier porté à 3, POST commande HTTP 409, réponse `Stock indisponible : Pizza Soleil E2E`, capture UI montrant ce message, panier préservé et état SQLite avant/après identique (0 commande, 0 paiement, quantité 2, réservé 0). La matrice locale a été actualisée et AC-09.3 reclassé COUVERT. Le lien principal TEST-04 → SCRUM-11 et son PASS restent inchangés.
- **TEST-05 → SCRUM-11 AC-11.1 :** confirmé comme preuve croisée exacte : stock disponible 2, commande de 1 unité, POST /api/orders HTTP 201, paiement payé, stock 2→1, réservation consommée et réservé final 0. La matrice locale a été actualisée et AC-11.1 reclassé COUVERT. Le lien principal TEST-05 → SCRUM-13 et son PASS restent inchangés.
- **TEST-01 :** la recherche Jira par type `Fonctionnalité` (type Story du projet) avec `parent in (SCRUM-5, SCRUM-6, SCRUM-7, SCRUM-8)` a confirmé les 14 Stories enfants SCRUM-9 à SCRUM-22. La recherche textuelle sur les termes catalogue/produits/consultation/recherche/filtrage a été comparée aux titres et aux descriptions/critères des Stories candidates. Les Stories couvrent gestion de stock (SCRUM-9), alertes (SCRUM-10), refus de commande en stock insuffisant (SCRUM-11), réapprovisionnement (SCRUM-12), commande/paiement/historique/administration (SCRUM-13 à SCRUM-16), profil et réclamations (SCRUM-17 à SCRUM-19) et analyse SQL (SCRUM-20 à SCRUM-22). Le résumé et les AC de SCRUM-9 confirment qu'il s'agit de quantités physiques/réservées/disponibles administrées et du refus d'une commande excédentaire; ce n'est pas le catalogue client de TEST-01. SCRUM-5 est l'Epic « Gestion du catalogue et des stocks » et ne peut pas être substitué à une Story.
- **Décision de traçabilité :** aucune correction de lien Jira ne peut être proposée vers une Story existante, puisqu'aucune correspondance exacte n'a été trouvée parmi les 14 Stories enfants des quatre Epics. TEST-01 → SCRUM-9 reste un lien incohérent documenté; décision manuelle restante : faire arbitrer/clarifier le besoin catalogue par le responsable produit et identifier/créer une Story appropriée, puis modifier Jira seulement sur cette base. La matrice locale décrit cette conclusion et n'a changé aucune relation Jira.
- **Comptage local actualisé :** 16 COUVERT, 3 PARTIELS, 8 NON COUVERTS. Ce compte correspond aux deux reclassifications justifiées par preuves croisées; les résultats Jira PASS sont inchangés. Huit scénarios supplémentaires restent proposés pour les critères sans preuve, et AC-21.1 reste partiel tant qu'un vrai fournisseur LLM n'est pas prouvé.
