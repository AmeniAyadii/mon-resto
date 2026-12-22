# Phase 3 — Rapport d’intégration Jira / Xray

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Portée :** vérification Jira/Xray en lecture seule et rapprochement avec les preuves locales de Phase 2C. Aucun statut Xray, lien principal, Test Plan, Test Run, code métier, base de données ou fichier `.env` n’a été modifié. Aucune preuve locale n’est déclarée intégrée.

## Résumé d’exécution

Jira est accessible. Le dépôt Xray contient les dix Tests historiques TEST-01 à TEST-10 (SCRUM-25 à SCRUM-34). Les six dossiers finaux Phase 2C annoncés sont présents et leur `run.json` indique PASS. Cependant, l’interface Jira consultée n’a pas exposé les listes détaillées des runs dans SCRUM-37 ni la composition du Test Plan SCRUM-35; les dates et pièces jointes par Test Run n’ont donc pas pu être confirmées. Dans ces conditions, aucun fichier n’a été ajouté et aucun résultat Xray n’a été changé.

La description de SCRUM-36/37 comporte déjà des observations de preuves locales, et dit explicitement qu’elles ne constituent ni une nouvelle exécution ni un import Xray. Ces notes ne sont pas des pièces jointes aux Test Runs.

## Vérifications directement faites dans Jira/Xray

| Élément | Observation vérifiée | Limite |
|---|---|---|
| Dépôt Xray | 10 Tests manuels, TEST-01 à TEST-10 (issues SCRUM-25 à SCRUM-34), présents dans le dépôt. | Cette vue ne confirme pas à elle seule leur présence dans SCRUM-35. |
| SCRUM-35 | Type Test Plan, titre « TEST PLAN – Validation fonctionnelle et sécurité de Mon-Resto ». | Le panneau Tests n’a pas chargé sa liste; composition exacte et nombre actuel non vérifiés. |
| SCRUM-36 | Type Test Execution, « Sprint 1 – Stock et commandes »; panneau Xray affiche PASSED 7/7. | Les lignes par Test Run, dates d’exécution, derniers résultats et pièces jointes n’étaient pas accessibles dans la vue obtenue. L’agrégat seul ne permet pas de les confirmer. |
| SCRUM-37 | Type Test Execution, « Sprint 2 – Clients, réclamations et IA ». La description existante documente TEST-08/09/10 et les limites des preuves locales. | Le panneau Xray n’a pas exposé les résultats détaillés dans cette consultation; PASSED 3/3 est indiqué par la matrice et l’audit précédents, mais n’a pas été reconfirmé dans les lignes de runs. Dates et pièces jointes non vérifiées. |
| TEST-04 (SCRUM-28) | Le Test détaille l’ajout d’une quantité supérieure au stock disponible, un article (Pizza Soleil E2E), le refus HTTP 409 et l’absence de commande/paiement et changement de stock. Le lien `tests` vers SCRUM-11 est visible; priorité SCRUM-11 = High. | Ses étapes n’incluent pas un panier multi-articles ni l’assertion d’absence de mutation partielle multi-lignes. Il ne couvre donc pas exactement AC-11.3. |
| SCRUM-21 / TEST-10 | La vérification antérieure directe a montré SCRUM-21 comme Fonctionnalité, Epic SCRUM-8, priorité High, et lien `is tested by` SCRUM-34 (TEST-10). | Ce lien établit une association, pas l’essai d’un vrai LLM; l’exécution UI locale est Mock. |

### Vérification des huit Stories prioritaires

La matrice locale recense SCRUM-9, SCRUM-11, SCRUM-13, SCRUM-14, SCRUM-15, SCRUM-18, SCRUM-17 et SCRUM-21 comme Stories prioritaires, chacune avec priorité High. Les Epics locaux sont respectivement SCRUM-5, SCRUM-5, SCRUM-6, SCRUM-6, SCRUM-6, SCRUM-7, SCRUM-7 et SCRUM-8. La matrice contient leurs critères et associations de tests. Dans Jira, cette session a confirmé directement le lien TEST-04→SCRUM-11, ainsi que SCRUM-21→SCRUM-8 et SCRUM-21 testé par TEST-10. Les associations/priorités et critères des six autres Stories n’ont pas été tous relus individuellement pendant cette vérification; leur état est donc **documenté localement, pas reconfirmé intégralement dans Jira**.

Le lien TEST-01→SCRUM-9 reste une anomalie déjà identifiée : TEST-01 porte sur le catalogue client, SCRUM-9 porte sur le stock administrateur. La matrice locale et la recherche Jira antérieure concluent qu’aucune Story catalogue adéquate n’a été trouvée dans les Stories SCRUM-9 à SCRUM-22. Aucun lien n’a été modifié; une décision produit ou l’identification vérifiée d’une Story adéquate reste requise.

## Preuves locales Phase 2C et correspondances

Les exécutions ci-dessous sont **PASS local**, dans les bases temporaires isolées documentées en Phase 2C; ce statut n’est pas un statut de Test Run Xray. Chaque dossier final contient `evidence.md`, `run.json`, `http-responses.json`, `sqlite-checks.json`, diagnostics navigateur et capture(s).

| Critère(s) | Exécution locale finale | Correspondance Xray évaluée | État d’intégration |
|---|---|---|---|
| AC-11.3 | `PHASE-2C/ui-20261213T192644418Z-21076/` | TEST-04 couvre le refus d’une seule ligne, pas le panier multi-articles; aucun Test existant précis n’a été établi. | Locale seulement. Aucun Test Run correspondant confirmé et aucune pièce jointe Xray. |
| AC-14.2 | `PHASE-2C/ui-20261213T192203078Z-2416/` | TEST-05 prouve un parcours de commande acceptée, mais l’association de sa portée au choix Cash et à la persistance méthode/statut n’est pas établie dans Xray. TEST-06 concerne le refus carte. | Locale seulement. |
| AC-14.3 | `PHASE-2C/ui-20261213T192401478Z-30412/` | Aucun Test Xray dont les étapes delivery, adresse persistée, frais et refus sans adresse ont été vérifiés. | Locale seulement. |
| AC-14.4 | `PHASE-2C/ui-20261213T192418684Z-32996/` | TEST-05 porte une commande acceptée, mais ses étapes et Test Run n’ont pas été vérifiés comme test du choix explicite Pickup et de l’affichage du détail. | Locale seulement. |
| AC-09.1 / AC-09.2 | `PHASE-2C/ui-20261213T192532847Z-14024/` | TEST-01 est lié à SCRUM-9 mais sa description traite du catalogue client; aucune association de Test Run couvrant l’écran admin stock n’a été vérifiée. | Locale seulement; lien incohérent conservé. |
| AC-13.2 | `PHASE-2C/ui-20261213T192546169Z-38580/` | TEST-03 porte sur manipulation du panier; ses étapes ne démontrent pas nécessairement soumission d’un checkout vide. Aucun run ciblé confirmé. | Locale seulement. |

La Phase 2C décrit les résultats réels : AC-11.3 refus 409 et snapshots avant/après inchangés; AC-14.2 Cash explicitement sélectionné et persisté avec paiement `pending`; AC-14.3 Delivery avec adresse synthétique, frais configurés et refus si adresse absente; AC-14.4 Pickup explicitement choisi, persisté sans adresse et visible dans le détail; AC-09.1/09.2 comparaison UI/API et ajustement admin avec mouvement; AC-13.2 message visible « Votre panier est vide » et aucun ordre/paiement. Les détails et limites sont dans [phase-2c-test-results.md](phase-2c-test-results.md) et les sous-dossiers indiqués ci-dessus.

## AC-11.3 et Tests à préparer

La vérification directe des étapes de TEST-04 établit qu’il ne couvre pas AC-11.3. Aucun autre Test exact n’a été identifié dans les dix Tests visibles du dépôt; la création d’un Test Xray dédié est donc justifiée. La Story correspondante est SCRUM-11 : son critère AC-11.3 décrit précisément le refus de toute commande pour un panier multi-articles si une ligne est insuffisante; son association `tests` avec TEST-04 est visible et sa priorité High est affichée. Le Test dédié devra conserver ces préconditions et étapes déjà prouvées dans PHASE-2C : deux articles synthétiques, article A disponible, article B insuffisant, POST refusé HTTP 409 et message, aucune commande/paiement/réservation/mouvement/consommation partielle, comparaison des snapshots avant/après.

Les cinq autres scénarios Phase 2C n’ont pas de Test Run Xray exactement correspondant vérifié dans cette session. Il faut inspecter les étapes et résultats actuels avant d’attacher leurs preuves; si aucun cas exact n’existe, préparer des Tests dédiés ou faire approuver l’extension des étapes du Test existant concerné. Ne pas réutiliser un résultat PASS générique comme preuve d’un comportement plus large.

## AC-17.3 et clarification produit

AC-17.3 reste **PARTIEL**. Aucun format de téléphone ou d’adresse ne doit être supposé. Demande à adresser au responsable produit :

1. Quelles contraintes sont attendues pour le nom (caractères, blancs, longueur minimale/maximale)?
2. Le téléphone est-il obligatoire? Quels formats, préfixes et caractères sont acceptés?
3. L’adresse est-elle facultative? Quelles contraintes de contenu ou longueur doivent être appliquées?
4. Pour chaque valeur invalide, quel message doit être affiché et faut-il refuser toute la mise à jour sans changement partiel?

La clarification précède tout nouveau scénario ou toute modification de validation.

## Matrice de traçabilité et bilan

| Point | État final vérifiable |
|---|---|
| Couverture documentaire locale | 23 couverts, 4 partiels, 0 non couvert selon la matrice locale après Phase 2C; ce n’est pas une couverture Xray confirmée. |
| Résultats Phase 2C | Six dossiers finaux PASS locaux confirmés via les rapports et `run.json`; aucune exécution n’a été rejouée ici. Les tentatives intermédiaires FAIL restent archivées et ne sont pas confondues avec les runs finaux. |
| Preuves intégrées à Jira/Xray pendant Phase 3 | Aucune. Aucune pièce jointe aux Test Runs n’a été ajoutée ou vérifiée. |
| Tests dans le dépôt Xray | TEST-01 à TEST-10 visibles (10 au total). |
| Test Plan SCRUM-35 | Type et titre vérifiés; membership des dix Tests et agrégat actuel non reconfirmés dans la vue chargée. |
| SCRUM-36 | PASSED 7/7 visible dans l’agrégat; exécution individuelle/date/pièces jointes non établies. |
| SCRUM-37 | Description des observations locales consultée; runs détaillés non exposés par le panneau, donc agrégat/date/pièces jointes non reconfirmés. |
| TEST-01→SCRUM-9 | Lien inchangé; incohérence de traçabilité persistante, décision produit requise. |
| Stories prioritaires | Les huit priorités/epics sont répertoriés dans la matrice; vérification directe exhaustive dans Jira non terminée. TEST-04→SCRUM-11 et TEST-10→SCRUM-21 vérifiés. |
| AC-17.3 | Partiel, règles métier à clarifier. |

## Actions restantes pour terminer l’intégration

1. Recharger les vues Xray Test Plan et Test Executions et relever, pour chaque Test Run, Test lié, résultat actuel, date/heure et pièces jointes existantes; ne pas écraser les anciennes pièces ni résultats.
2. Vérifier directement les liens, Epics, Priority et critères d’acceptation des huit Stories prioritaires, puis comparer ces données aux dix Tests et à leurs exécutions.
3. Créer le Test Xray dédié AC-11.3 lié à SCRUM-11 après saisie/relecture de ses étapes; ne pas lui attribuer PASS tant qu’un Test Run Xray n’a pas été exécuté ou mis à jour avec preuve vérifiée.
4. Identifier ou créer des Tests précis pour les cinq autres scénarios Phase 2C, puis téléverser les captures, JSON HTTP et SQLite pertinents dans les Test Runs corrects; rouvrir chaque run après enregistrement pour confirmer pièces jointes et commentaire.
5. Faire clarifier AC-17.3 par le responsable produit et obtenir une décision sur l’anomalie TEST-01→SCRUM-9.

La Phase 3 n’est pas déclarée terminée : la preuve locale est réelle, mais la correspondance complète aux Test Runs, leur fraîcheur, la composition du Test Plan et l’intégration des pièces jointes ne sont pas démontrées dans Jira/Xray.
