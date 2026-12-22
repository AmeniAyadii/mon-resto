# Dossier de preuves techniques — Mon-Resto E2E

## Collecte complémentaire

Les sept scénarios ont été réexécutés séparément avec la collecte d’artefacts activée. Les dossiers `TEST-XX/` ci-dessous contiennent les preuves les plus récentes et remplacent les anciennes fiches `TEST-XX.md` pour la disponibilité des captures et données observées.

| Scénario | Xray | Résultat | Durée | Dossier de preuves |
|---|---|---|---:|---|
| TEST-01 | SCRUM-25 | PASS | 10 461 ms | [TEST-01/evidence.md](TEST-01/evidence.md) |
| TEST-02 | SCRUM-26 | PASS | 3 989 ms | [TEST-02/evidence.md](TEST-02/evidence.md) |
| TEST-03 | SCRUM-27 | PASS | 5 022 ms | [TEST-03/evidence.md](TEST-03/evidence.md) |
| TEST-04 | SCRUM-28 | PASS | 10 377 ms | [TEST-04/evidence.md](TEST-04/evidence.md) |
| TEST-05 | SCRUM-29 | PASS | 7 112 ms | [TEST-05/evidence.md](TEST-05/evidence.md) |
| TEST-06 | SCRUM-30 | PASS | 5 455 ms | [TEST-06/evidence.md](TEST-06/evidence.md) |
| TEST-07 | SCRUM-31 | PASS | 10 123 ms | [TEST-07/evidence.md](TEST-07/evidence.md) |

Chaque `run.json` contient le statut Playwright, le nom/identifiant du scénario, la durée, l’heure UTC de collecte, les assertions résumées et les contrôles d’isolation/nettoyage. Les captures masquent les champs saisis et les numéros/références de paiement ; les réponses HTTP et les lectures SQLite sont filtrées avant conservation.

## Source et portée

Ce dossier reprend le rapport de campagne conservé dans [`campaign.json`](../campaigns/campaign-20261213T130347327Z-19128/campaign.json) et [`campaign.md`](../campaign-20261213T130347327Z-19128/campaign.md), ainsi que les assertions vérifiées dans les specs Playwright. La campagne a eu lieu le **13 décembre 2026**, de **13:03:47.327 UTC** à **13:04:48.557 UTC** ; Node.js **v22.18.0**, Playwright **1.66.0** ; résultat global **PASS (7/7)**.

Le rapport archive les statuts, durées, résumés d'assertions et diagnostics généraux. Il ne contient pas les réponses HTTP brutes ni les lignes SQLite inspectées. Les assertions et valeurs décrites ci-dessous sont donc les contrôles programmés dont l'exécution est indiquée PASS, et non un export indépendant des réponses ou de la base. Les bases temporaires ont été supprimées après la campagne.

## Correspondance Xray

| Test | Fonctionnalité | Cas Xray | Preuve disponible | Résultat campagne |
|---|---|---|---|---|
| TEST-01 | Consultation et filtrage du catalogue | SCRUM-25 | Rapport de campagne, résumé d'assertions et spec ; aucune capture conservée | PASS |
| TEST-02 | Produit indisponible et ajout refusé | SCRUM-26 | Rapport ; assertions UI/API dans la spec ; aucune capture ou réponse brute conservée | PASS |
| TEST-03 | Panier, quantités et calculs | SCRUM-27 | Rapport ; assertions UI dans la spec ; aucune capture ou inspection SQLite dédiée | PASS |
| TEST-04 | Stock insuffisant au passage de commande | SCRUM-28 | Rapport ; assertions HTTP et lecture SQLite dans la spec, sans export de lignes | PASS |
| TEST-05 | Paiement accepté et stock consommé | SCRUM-29 | Rapport ; assertions HTTP/UI/SQLite dans la spec, sans export de lignes | PASS |
| TEST-06 | Paiement carte refusé | SCRUM-30 | Rapport ; assertions HTTP/UI/SQLite dans la spec, sans export de lignes | PASS |
| TEST-07 | Historique et isolation entre clients | SCRUM-31 | Rapport ; assertions UI/API/SQLite dans la spec, sans export de lignes | PASS |

Les liens SCRUM ci-dessus sont des références d'identifiant, pas des liens Jira profonds. Aucun résultat ni statut Xray n'a été modifié par la création de ce dossier.

## Détails par scénario

| Test | Durée | Résumé archivé | Fiche |
|---|---:|---|---|
| TEST-01 | 9 527 ms | Catalogue, catégories, images/fallback, recherche, filtres et composition des menus | [TEST-01](TEST-01.md) |
| TEST-02 | 7 695 ms | Produit épuisé visible, ajout désactivé, refus API et panier inchangé | [TEST-02](TEST-02.md) |
| TEST-03 | 7 359 ms | Ajout, quantités, sous-total, frais, total et suppression du panier | [TEST-03](TEST-03.md) |
| TEST-04 | 7 794 ms | Stock dépassé refusé, aucune commande/paiement, stock et panier cohérents | [TEST-04](TEST-04.md) |
| TEST-05 | 8 238 ms | Paiement accepté, commande, paiement, réservation, consommation stock et rejeu idempotent | [TEST-05](TEST-05.md) |
| TEST-06 | 9 095 ms | Carte refusée, message de reprise, panier conservé et absence de consommation | [TEST-06](TEST-06.md) |
| TEST-07 | 8 485 ms | Historique client, statuts/acteurs/horodatages, état vide et isolation inter-clients | [TEST-07](TEST-07.md) |

## Limites du rapport de campagne initial

- Le rapport de campagne initial ne contenait pas de capture/trace. Les captures des nouvelles exécutions sont conservées dans les sous-dossiers `TEST-XX/screenshots/`.
- `campaign.json` indique `pageErrors: []` et aucune erreur serveur pour les scénarios. Il signale des refus réseau attendus dans cet environnement pour une feuille Google Fonts (CSP) et des images distantes (`ERR_NETWORK_ACCESS_DENIED`). TEST-04 affiche aussi le statut HTTP 409 attendu en console et TEST-06 le statut 402 attendu. Les réponses serveur conservées sont vides ; les statuts exacts viennent des assertions de spec.
- TEST-01 emploie la fixture déterministe **Pizza Soleil E2E**. Le nom du produit du cas Xray est **Pizza Margherita** : la campagne ne prouve pas l'affichage de ce produit réel par son nom.
- TEST-05 vérifie le rejeu idempotent de `stock.consume` uniquement. Il ne rejoue pas l'appel complet de l'API de paiement.
- Aucun export de base SQLite brute ni de données personnelles, secrets, jetons ou données de carte n'est inclus. Les fichiers `sqlite-checks.json` ne contiennent que des snapshots filtrés des lectures en base temporaire.

## Extension TEST-08 à TEST-10

Les résultats des suites backend ciblées et de la suite complète sont consignés dans [backend-campaign.md](backend-campaign.md) et [backend-campaign.json](backend-campaign.json). La matrice consolidée TEST-01 à TEST-10 est dans [coverage-test-01-to-10.md](coverage-test-01-to-10.md). Fiches : [TEST-08](TEST-08/evidence.md), [TEST-09](TEST-09/evidence.md), [TEST-10](TEST-10/evidence.md).

Les trois suites backend ciblées passent (6/6, 5/5, 4/4) et 
pm.cmd test passe (45/45). Aucune capture navigateur n’a été créée pour ces tests API/backend; les limites de correspondance Xray sont explicitées dans chaque fiche. SCRUM-35 affiche les dix tests « TO DO »; l’association visible des exécutions SCRUM-36/SCRUM-37 reste à confirmer.

## Complément de preuves UI TEST-08 à TEST-10

Les nouvelles exécutions Chromium et leurs limites sont documentées dans [ui-campaign.md](ui-campaign.md) et [ui-campaign.json](ui-campaign.json). Les rapports backend antérieurs restent conservés. Les résultats Playwright finaux sont 3/3 PASS; le statut global de couverture Xray demeure PARTIAL pour chacun, compte tenu des limites décrites dans le rapport.

