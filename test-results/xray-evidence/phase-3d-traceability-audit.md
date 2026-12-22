# Phase 3D — Audit final de traçabilité Jira / Xray

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Périmètre :** relecture directe dans Jira des sept Stories restantes, des associations Xray visibles, du plan SCRUM-35 et des tables d’exécution SCRUM-36/37; comparaison limitée aux six lots locaux Phase 2C.  
**Conclusion :** audit partiel. Les fiches et plusieurs associations/statuts individuels sont visibles, mais les détails de runs, les étapes structurées de la majorité des Tests et la traçabilité fonctionnelle complète ne sont pas démontrés. La Phase 3D n’est pas déclarée terminée.

## 1. Résumé des contrôles

| Domaine | Résultat directement obtenu |
|---|---|
| Sept Stories prioritaires | Les sept fiches ont été ouvertes dans Jira. Epic parent, priorité, critères d’acceptation et relations « is tested by » relevés ci-dessous. Les sept affichent Priority **High**. |
| SCRUM-35 | Rechargé dans Jira : 10 Tests historiques, TEST-01 à TEST-10 (SCRUM-25 à SCRUM-34), agrégat **TO DO 10/10**. SCRUM-38 absent. Aucune modification. |
| SCRUM-36 | Table Xray détaillée accessible : TEST-01 à TEST-07 associés à SCRUM-36 et chacun affiche un statut individuel **PASSED**. Total 7. |
| SCRUM-37 | Table Xray détaillée accessible : TEST-08 à TEST-10 associés à SCRUM-37 et chacun affiche un statut individuel **PASSED**. Total 3. |
| Détails par Test Run | Date, observation du run et pièces jointes non affichées dans les tables. Le lien visible « Exécuter » n’a pas ouvert la fiche détaillée du run après une tentative. Ne pas compléter ces champs par déduction. |
| SCRUM-38 | Relation avec SCRUM-11 visible. Description avec huit étapes. Après navigation et inspection du panneau structuré, « Aucune étape n’est définie ». SCRUM-38 absent de SCRUM-35 et aucun run/résultat associé visible. |
| Pièces Phase 2C | Six lots sont archivés localement. Aucun fichier n’a été envoyé à Jira/Xray et aucun Test Run cible exact n’a été vérifié pour ces six comportements. |

La coexistence de **TO DO** pour les dix Tests du Test Plan et de **PASSED** dans les lignes des deux Executions a été observée. Le plan est une vue d’état distincte des lignes d’exécution affichées ici; cet audit n’en déduit pas de cause ni ne modifie ces états.

## 2. Sept Stories réouvertes dans Jira

Les critères ci-dessous sont ceux lus dans les descriptions Jira durant cette phase. Les tests mentionnés sont les relations visibles dans la section « is tested by ». Les fiches Story n’affichent pas elles-mêmes de détails de Test Run; lorsque le lien apparaît dans SCRUM-36/37, la colonne indique le statut individuel de la ligne d’exécution, sans date ni historique détaillé.

| Story | Epic parent / priorité | Critères visibles dans Jira | Tests associés visibles | Runs et incohérences observées |
|---|---|---|---|---|
| **SCRUM-9 — Consulter et gérer les quantités en stock** | SCRUM-5 « Gestion du catalogue et des stocks » / **High** | Consulter physique, réservé, disponible; modifier la quantité physique et actualiser le disponible; refus si stock insuffisant. | TEST-01 (SCRUM-25), TEST-02 (SCRUM-26). | SCRUM-36 affiche PASSED pour les deux lignes. TEST-01 porte sur catalogue/recherche/filtres client; TEST-02 sur l’affichage d’un produit indisponible côté client. Ces cas ne démontrent pas l’administration du stock; TEST-01→SCRUM-9 reste incohérent et non corrigé. |
| **SCRUM-13 — Passer une commande à partir du panier** | SCRUM-6 « Gestion des commandes et suivi » / **High** | Commande valide avec numéro; refus et message si panier vide; récapitulatif des articles, quantités et total. | TEST-03 (SCRUM-27), TEST-05 (SCRUM-29). | SCRUM-36 affiche PASSED pour les deux lignes. TEST-03 porte sur l’ajout/modification/retrait des articles; TEST-05 sur une commande payée et la baisse du stock. Aucun Test lié visible ne cible explicitement la soumission du checkout vide AC-13.2. |
| **SCRUM-14 — Choisir le mode de paiement et de livraison** | SCRUM-6 / **High** | Choix carte; choix espèces enregistré; choix livraison enregistré; choix retrait enregistré. | TEST-06 (SCRUM-30). | SCRUM-36 affiche PASSED pour TEST-06, qui est décrit comme un refus de paiement carte. Il ne démontre pas les choix/persistences Cash, Delivery ou Pickup des preuves Phase 2C. |
| **SCRUM-15 — Consulter l’historique et suivre le statut des commandes** | SCRUM-6 / **High** | Historique date/numéro/montant; statut courant; état sans commande; isolation par client. | TEST-07 (SCRUM-31). | SCRUM-36 affiche PASSED pour TEST-07. Description et preuves locales couvrent l’historique et l’isolation; les dates de run et pièces jointes ne sont pas affichées dans la table. |
| **SCRUM-18 — Déposer une réclamation concernant une commande livrée** | SCRUM-7 « Gestion des clients et des réclamations » / **High** | Réclamation valide sur commande livrée avec statut Ouverte; refus pour commande non livrée; erreur si catégorie ou description manquante. | TEST-08 (SCRUM-32). | SCRUM-37 affiche PASSED pour TEST-08. La description de SCRUM-37 et les preuves locales signalent qu’il n’existe pas de liste client des réclamations pour les retrouver ensuite; ce parcours n’est pas démontré par le statut PASS seul. |
| **SCRUM-17 — Consulter et modifier son profil client** | SCRUM-7 / **High** | Consulter le profil; enregistrer les valeurs valides; refuser les informations invalides avec erreur. | TEST-09 (SCRUM-33). | SCRUM-37 affiche PASSED pour TEST-09. Les preuves décrites couvrent l’isolation des profils selon la session, pas une route UI par identifiant de profil. AC-17.3 reste PARTIEL tant que les règles de valeurs invalides n’ont pas été fixées par le produit. |
| **SCRUM-21 — Générer et exécuter une requête SQL sécurisée à partir d’une question** | SCRUM-8 « Analyse intelligente des données avec l’IA » / **High** | Générer un SELECT; exécuter sans mutation; bloquer INSERT/UPDATE/DELETE/DROP; limiter le volume affiché. | TEST-10 (SCRUM-34). | SCRUM-37 affiche PASSED pour TEST-10. La description Jira dit explicitement que le rendu UI utilise un fournisseur **Mock** et ne valide pas un LLM réel. Les résultats backend/UI Mock ne doivent pas être décrits comme une intégration LLM. |

Les statuts de ligne PASSED sont des observations directes dans la table d’exécution, distinctes des résultats locaux Phase 2C. La date, les observations du run et les pièces jointes propres à chaque ligne n’y sont pas visibles.

## 3. Audit des Tests TEST-01 à TEST-11

Les liens Story indiqués ici sont ceux directement visibles sur les fiches Story/Tests consultées ou corroborés par la relation réciproque. « Étapes Xray non vérifiables » signifie que le panneau incorporé n’exposait pas le contenu structuré lors de l’audit; cela ne permet pas d’affirmer qu’aucune étape n’existe. La description Jira seule ne prouve pas la présence d’étapes Xray structurées.

| Test | Story liée / Execution, statut de ligne | Portée du contenu visible et adéquation | Étapes structurées dans cette phase |
|---|---|---|---|
| **TEST-01 / SCRUM-25** | SCRUM-9 / SCRUM-36, PASSED | Description actuelle : consultation/recherche/filtrage du catalogue avec fixtures E2E, produit Pizza Soleil E2E (pas Pizza Margherita). Ne correspond pas aux AC d’administration du stock de SCRUM-9. | Panneau Xray directement affiché « Aucune étape n’est définie ». Description non équivalente aux étapes. |
| **TEST-02 / SCRUM-26** | SCRUM-9 / SCRUM-36, PASSED | Produit indisponible, affichage non commandable et refus de tentative d’ajout. Ce scénario client n’est pas la consultation/modification du stock administrateur. | Panneau iframe présent mais ses contrôles/étapes n’étaient pas exposés dans l’arbre accessible; état exact non vérifiable. |
| **TEST-03 / SCRUM-27** | SCRUM-13 / SCRUM-36, PASSED | Ajout, modification et suppression d’un produit dans le panier, quantité et totaux. Ne démontre pas le refus du checkout vide AC-13.2. | Panneau iframe présent sans contenu d’étapes lisible; non vérifiable. |
| **TEST-04 / SCRUM-28** | SCRUM-11 / SCRUM-36, PASSED | Une seule ligne dépassant le stock disponible; description précise HTTP 409, absence de commande/paiement et état stock/réservation. Ce n’est pas le cas atomique multi-articles AC-11.3. | Description détaillée visible; structure de l’onglet Xray non confirmée pendant ce contrôle. |
| **TEST-05 / SCRUM-29** | SCRUM-13 / SCRUM-36, PASSED | Commande payée et consommation d’une unité de stock; idempotence du consommateur de stock, pas du rejeu HTTP complet. La description n’établit pas explicitement les méthodes Cash/Delivery/Pickup des lots Phase 2C. | Description détaillée visible; étapes structurées non vérifiées. |
| **TEST-06 / SCRUM-30** | SCRUM-14 / SCRUM-36, PASSED | Refus d’un paiement carte. Pas un scénario d’acceptation Cash ni de choix/persistance Delivery/Pickup. | Panneau Xray/étapes non vérifiables dans ce contrôle. |
| **TEST-07 / SCRUM-31** | SCRUM-15 / SCRUM-36, PASSED | Historique/statuts d’une commande; aligné sur SCRUM-15. Pas de doublon exact constaté parmi les Tests examinés. | Description annoncée dans Jira; structure Xray non vérifiée ici. |
| **TEST-08 / SCRUM-32** | SCRUM-18 / SCRUM-37, PASSED | Création/refus de réclamation et validations du formulaire; limite de l’interface pour retrouver les réclamations ensuite. | Les étapes structurées de la fiche Test ne sont pas vérifiées; le PASS de ligne ne donne pas les résultats par étape. |
| **TEST-09 / SCRUM-33** | SCRUM-17 / SCRUM-37, PASSED | Protection et isolation de profil; pas de parcours UI par identifiant, et règles invalides produit non spécifiées. | Étapes structurées de la fiche Test non vérifiées. |
| **TEST-10 / SCRUM-34** | SCRUM-21 / SCRUM-37, PASSED | Description Jira explicitement limitée au backend et au rendu UI en mode fournisseur Mock; aucun vrai LLM. Le périmètre est pertinent pour la sécurité SQL, avec cette limite pour la génération réelle. | Description comporte les étapes attendues, mais le panneau Xray n’a pas exposé son contenu structuré ici. La description de SCRUM-37 rapporte qu’un run observé auparavant avait zéro étape/résultat d’étape; ce constat antérieur ne vaut pas inventaire de la définition actuelle. |
| **TEST-11 / SCRUM-38** | SCRUM-11 / aucun run visible | Test dédié au refus atomique d’un panier multi-articles; description contient les préconditions, huit étapes et résultat attendu. Pas de doublon exact de TEST-04, qui traite une seule ligne. | **Absentes** dans le panneau Xray directement consulté après actualisation (« Aucune étape n’est définie »). Aucun Test Run. |

**Doublons :** aucun doublon exact n’a été démontré parmi les onze Tests. TEST-04 et TEST-11 ont un thème commun de stock insuffisant, mais leurs préconditions et cas (une seule ligne vs panier multi-articles et absence de mutation partielle) sont différents. TEST-01/02 et TEST-03 traitent également des comportements distincts.

### Tests candidats pour les six preuves Phase 2C

Un candidat ci-dessous est une comparaison de portée, pas une décision d’association au Test Run. Aucun Test Run n’est identifié comme cible sûre pour ces preuves, car l’égalité de scénario n’a pas été démontrée dans les étapes Xray et les runs détaillés ne sont pas disponibles.

| Scénario local | Dossier PASS local | Test Xray candidat examiné | Test Run exact vérifiable | Décision de traçabilité |
|---|---|---|---|---|
| AC-11.3 atomique multi-articles | `PHASE-2C/ui-20261213T192644418Z-21076/` | SCRUM-38/TEST-11, dédié et lié à SCRUM-11; description couvre le scénario. | **Non** — aucun run; étapes Xray structurées absentes. | Pas de réutilisation de TEST-04; ne pas téléverser avant étapes structurées et création/exécution Xray vérifiées. |
| AC-14.2 Cash | `PHASE-2C/ui-20261213T192203078Z-2416/` | TEST-05 est générique « commande payée »; TEST-06 traite le refus carte. Aucun ne démontre le choix Cash et sa persistance dans sa portée visible. | **Non** | Aucun candidat suffisamment précis; ne pas joindre au run TEST-05/06 sans étapes exactes. |
| AC-14.3 Delivery | `PHASE-2C/ui-20261213T192401478Z-30412/` | TEST-05 générique et TEST-06 refus carte; aucun lien/description vérifié ne cible l’adresse, frais et refus sans adresse. | **Non** | Pas de candidat exact identifié. |
| AC-14.4 Pickup | `PHASE-2C/ui-20261213T192418684Z-32996/` | Aucun Test lié à SCRUM-14 visible ne décrit choix Pickup et détail de commande; TEST-06 vise carte. | **Non** | Pas de candidat exact identifié. |
| AC-09.1/09.2 stock admin | `PHASE-2C/ui-20261213T192532847Z-14024/` | TEST-01/02 sont liés à SCRUM-9, mais leurs portées visibles sont catalogue/produit indisponible côté client; pas d’ajustement admin ni mouvement de stock. | **Non** | Le lien TEST-01→SCRUM-9 ne rend pas le run équivalent aux preuves admin. Pas de téléversement. |
| AC-13.2 checkout vide | `PHASE-2C/ui-20261213T192546169Z-38580/` | TEST-03 porte sur l’ajout/modification/retrait d’articles; critères de SCRUM-13 incluent le panier vide, mais aucun Test associé visible ne démontre sa soumission et son refus. | **Non** | Aucun candidat exact identifié. |

Chaque dossier local contient `evidence.md`, `run.json`, `http-responses.json`, `sqlite-checks.json`, `browser-diagnostics.json` et sa capture PNG ciblée. Ils restent uniquement locaux. Aucun fichier ne sera attaché tant que le test et le run correspondants ne sont pas identifiés sans ambiguïté.

## 4. SCRUM-35, SCRUM-36, SCRUM-37 et SCRUM-38

### SCRUM-35 — Test Plan

Après réouverture, l’onglet Tests affichait une table de dix lignes, avec TEST-01 à TEST-10 (SCRUM-25 à SCRUM-34), toutes TO DO et **NOMBRE TOTAL DE TESTS: 10**. L’agrégat global affichait **TO DO: 10 (100%)**. SCRUM-38 n’est pas dans ces dix lignes. L’onglet Exécutions des Tests n’a pas été ouvert à nouveau pendant cette Phase 3D; la non-association de SCRUM-36/37 au plan reste le constat direct Phase 3B, pas une nouvelle vérification ici.

### SCRUM-36 — Sprint 1

La table Xray « Tests » montre, ligne par ligne : SCRUM-25/TEST-01 PASSED, SCRUM-26/TEST-02 PASSED, SCRUM-27/TEST-03 PASSED, SCRUM-28/TEST-04 PASSED, SCRUM-29/TEST-05 PASSED, SCRUM-30/TEST-06 PASSED, SCRUM-31/TEST-07 PASSED. L’agrégat est PASSED 7/7. Un clic sur le contrôle/lien visible « Exécuter » pour TEST-01 n’a pas ouvert la fiche détaillée du run; aucune autre tentative répétitive n’a été faite.

Les colonnes de la table sont classement, clé, résumé, type, jeu de données, défauts, statut et actions. Elles ne donnent pas la date d’exécution, les observations de run ni les pièces jointes. La description de l’Execution contient des notes locales et précise qu’elles ne constituent ni un résultat importé ni une nouvelle exécution; elle n’est pas utilisée comme preuve de détail du run.

### SCRUM-37 — Sprint 2

La table Xray « Tests » montre, ligne par ligne : SCRUM-32/TEST-08 PASSED, SCRUM-33/TEST-09 PASSED et SCRUM-34/TEST-10 PASSED. L’agrégat est PASSED 3/3. Le lien « Exécuter » pour TEST-08 n’a pas ouvert la fiche détaillée; les tentatives sur cette vue sont arrêtées.

Les dates, observations et pièces jointes par run ne sont pas exposées dans les lignes visibles. La description de SCRUM-37 est une note de preuves locales, et non les détails d’exécution individuels. Elle précise que l’UI de TEST-10 utilise un Mock; aucun vrai LLM n’est testé.

### SCRUM-38 — dernière vérification

- Relation « tests » vers SCRUM-11 visible sur la fiche SCRUM-38; SCRUM-11 est visible comme Story liée. Le contrôle Story précédent confirme réciproquement le lien.
- La description présente toujours les huit étapes attendues et avertit que le Test n’est pas exécuté dans Jira.
- Après actualisation et défilement jusqu’au panneau Xray : « Aucune étape n’est définie »; commandes Ajouter une Étape, Ouvrir la boîte de dialogue et Import présentes, mais aucun enregistrement n’a été réalisé.
- SCRUM-38 absent de la table actuelle de SCRUM-35 (10 Tests); aucun run ni résultat pour SCRUM-38.

## 5. Checklist administrateur Jira/Xray

1. **Ajouter une Étape :** reproduire sur SCRUM-38 avec le compte concerné; confirmer la permission d’édition d’un Test manuel et que le bouton ouvre un formulaire Action/Résultat attendu. Relever tout message d’erreur visible et vérifier l’état de l’application Xray, sans partager de session/token.
2. **Boîte de dialogue Xray :** vérifier si elle s’ouvre après chargement complet; si elle reste blanche/en chargement, relever heure, navigateur et version et transmettre le constat à l’administrateur/support Xray.
3. **Import officiel :** obtenir auprès de l’administrateur la documentation/template officiellement supportés par la version Xray installée; valider d’abord le format et un flux de test contrôlé. Ne pas essayer un endpoint ou format non documenté.
4. **Détails des Test Runs :** confirmer la permission et la navigation supportée depuis les lignes « Exécuter » vers le détail d’un run; préciser où sont consultables date, observations, résultats d’étape et pièces jointes. Vérifier un run existant en lecture seule.

## 6. État des informations

### Vérifié directement dans Jira pendant cette phase

- Epic, Priority High, critères et Tests associés pour les sept Stories réouvertes.
- Composition actuelle de SCRUM-35 : dix Tests TEST-01 à TEST-10; agrégat TO DO 10/10; SCRUM-38 absent.
- Statut de chaque ligne TEST-01 à TEST-07 dans SCRUM-36 : PASSED.
- Statut de chaque ligne TEST-08 à TEST-10 dans SCRUM-37 : PASSED.
- Relation SCRUM-38/SCRUM-11, absence d’étapes structurées dans SCRUM-38 après actualisation, et absence de run SCRUM-38.
- Descriptions et portées visibles de TEST-01, TEST-02, TEST-03, TEST-04, TEST-05, TEST-09 et TEST-10; les autres fiches ont été ouvertes mais les panneaux d’étapes n’étaient pas tous lisibles.

### Vérifié uniquement localement / rapports antérieurs

- Les six scénarios Phase 2C sont rapportés PASS dans leurs dossiers de preuve locaux et sur des bases E2E isolées; aucune correspondance automatique avec les statuts Xray n’est faite.
- La matrice locale annonce 23 COUVERTS, 4 PARTIELS, 0 NON COUVERT; ce classement n’a pas été recalculé ni présenté comme couverture Jira vérifiée.
- Les limites des campagnes UI/backend, notamment Mock pour TEST-10 et absence de règles produit pour AC-17.3, sont reprises des preuves/rapports locaux et descriptions Jira.

### Non vérifiable ou bloqué par l’interface

- Dates, observations de run et pièces jointes propres à chaque ligne de SCRUM-36/37.
- Résultats d’étape et détail de la fiche Test Run derrière le lien « Exécuter »; le lien n’a pas ouvert le détail attendu.
- Étapes structurées pour la plupart des Tests historiques : les panneaux intégrés n’ont pas tous rendu leur contenu dans cette consultation. Ne pas conclure à leur absence sans affichage explicite.
- Étapes structurées de SCRUM-38 : leur absence est, elle, explicitement affichée.
- L’appartenance de SCRUM-36/37 au plan SCRUM-35 n’a pas été recontrôlée dans l’onglet Exécutions des Tests de SCRUM-35 pendant cette phase.

### Décision produit requise

- Arbitrer le lien TEST-01→SCRUM-9 et identifier, s’il en existe une, la Story appropriée pour le catalogue client.
- Confirmer les règles métier qui définissent les valeurs de profil invalides pour AC-17.3; garder ce critère PARTIEL jusque-là.

## 7. Actions restantes et bilan

- Faire diagnostiquer par l’administrateur la commande Ajouter une Étape et la boîte de dialogue Xray; faire enregistrer les huit étapes de SCRUM-38 par la méthode supportée et vérifier après rechargement.
- Après vérification des étapes, ajouter SCRUM-38 à SCRUM-35 via Xray et confirmer les dix Tests historiques plus SCRUM-38, sans changer leurs résultats.
- Faire fonctionner ou documenter la vue officielle des Test Runs détaillés et relever dates, observations et pièces jointes existantes; aucun historique ne doit être remplacé.
- Pour les six scénarios locaux, décider/créer un Test dédié uniquement lorsqu’aucun Test actuel n’a des étapes qui correspondent exactement, puis identifier un run exact avant tout téléversement. Les lots restent locaux en attendant.
- Réouvrir l’onglet Exécutions des Tests du plan si le contrôle du rattachement SCRUM-36/37 reste exigé.
- Obtenir les deux décisions produit ci-dessus.

Aucun Test ni résultat n’a été modifié, aucune pièce n’a été téléversée, aucun nouveau Test n’a été créé et aucun commit/push n’a été effectué. Aucun code métier, fichier `.env` ou base de données n’a été touché.

**La Phase 3D n’est pas terminée.** Les sept fiches Story et les dix statuts individuels des lignes d’exécution sont vérifiés dans Jira. La traçabilité fonctionnelle présente encore des écarts, les détails complets des runs sont inaccessibles, plusieurs étapes structurées restent non vérifiables et les six preuves Phase 2C ne sont pas intégrées à Xray.
