# Reprise de l’audit Jira / Xray — 13 décembre 2026

Ce rapport complète `final-xray-audit.md` et `coverage-test-01-to-10.md` sans les remplacer. Il conserve les preuves historiques et distingue les données locales des informations Jira communiquées pour la session précédente. Aucun ticket, statut Xray, code, configuration ou base n’a été modifié pendant cette reprise. Aucun test n’a été relancé.

## État d’accès Jira

L’inventaire CUA indique que l’hôte d’accès aux navigateurs est indisponible (`Browsers: Error: The browser access host is unavailable`). Je n’ai donc pas pu ouvrir Jira pour relire les fiches, SCRUM-35, SCRUM-36 ou SCRUM-37, ni confirmer les liens Epic → User Story → critères d’acceptation → Test.

État transmis comme déjà confirmé par la session précédente, sans nouvelle vérification live : SCRUM-37 contient TEST-08, TEST-09 et TEST-10; TEST-08 et TEST-09 sont PASSED; TEST-10 est TO DO. SCRUM-35 et SCRUM-36 restent à vérifier. Une autre note locale plus ancienne dit que SCRUM-35 présentait les dix tests comme TO DO et que les panneaux Tests de SCRUM-36/37 n’affichaient pas de lignes. Cette différence de fraîcheur ne peut pas être résolue sans Jira.

## Audit des fiches et corrections documentaires proposées

Les fiches locales TEST-01 à TEST-07 décrivent scénarios, preuves et limites, mais elles ne contiennent pas les descriptions Jira complètes. Les preuves locales TEST-08 à TEST-10 sont dans `TEST-08/evidence.md`, `TEST-09/evidence.md` et `TEST-10/evidence.md`; il n’y a pas de fiche synthétique `TEST-08.md`, `TEST-09.md` ou `TEST-10.md`. Sans accès Jira, les préconditions, étapes, résultats attendus, critères d’acceptation liés, champs « Result obtained », priorités, labels et pièces jointes des dix tickets ne peuvent pas être contrôlés champ par champ.

| Test | Faits vérifiables localement | Correction documentaire à proposer après comparaison au ticket Jira |
|---|---|---|
| TEST-01 | Spec catalogue et fixture `test-data.js`; produit de démonstration `Pizza Soleil E2E`, prix fixture 12,34 TND. Le nom Xray historique est Pizza Margherita. | Remplacer le nom/jeu de données attendu par le produit fixture `Pizza Soleil E2E` et préciser que le test porte sur les comportements catalogue/recherche/filtres en base E2E isolée. Ne pas prétendre vérifier Pizza Margherita. |
| TEST-02 | Fixture indisponible `Plat Rupture E2E`, stock initial nul; interface indisponible et ajout API refusé (409) selon la fiche. | Si Jira demande Pizza Margherita, préciser que l’exécution utilise `Plat Rupture E2E` avec quantité 0. Garder comme résultat attendu l’indisponibilité et le refus d’ajout; ne pas assimiler l’identité du produit. |
| TEST-03 | Fixture disponible `Pizza Soleil E2E`; panier augmenté puis diminué; fixture configurée avec stock de 20 pour ce produit. | Si Jira demande Pizza Margherita, nommer la fixture `Pizza Soleil E2E`; préciser les changements de quantité et les valeurs calculées par la configuration E2E. Les valeurs attendues doivent être reprises de la spec/configuration, non estimées. |
| TEST-04 | Fiche et spec indiquent stock initial 2, demande de 3, refus HTTP 409, stock/panier cohérents. | Aucune correction factuelle locale identifiée. Comparer libellé d’erreur, préconditions et attendus exacts au ticket Jira avant d’éditer. |
| TEST-05 | Fiche et spec indiquent une unité commandée, stock 2 → 1, réservation consommée et appel idempotent de `stock.consume` vérifié. Le rejeu HTTP complet du paiement n’est pas testé. | Remplacer toute quantité différente par une unité, avec stock 2 avant et 1 après. Reformuler l’idempotence comme celle de `stock.consume`; ne pas affirmer le rejeu idempotent de l’API de paiement. |
| TEST-06 | Carte de test refusée; réponse 402; fiche/spec attendent zéro commande/paiement et stock 2 inchangé, panier conservé. | Aucune correction factuelle locale identifiée. Vérifier que l’attendu Jira décrit l’absence de commande pour ce scénario, et non une commande non payée. |
| TEST-07 | Historique et cloisonnement client; accès à la commande d’un autre client attendu 404. | Aucune correction factuelle locale identifiée. Comparer les étapes et statuts d’historique attendus à Jira; les données précises ne sont pas exportées dans le rapport. |
| TEST-08 | Création UI depuis détail d’une commande livrée, confirmation, doublon 409; backend 6/6; aucune liste/consultation client ultérieure de réclamation. | Limiter l’attendu vérifiable à la création, au rattachement et à la confirmation. Marquer comme non couvert l’affichage ultérieur dans une liste client si le ticket l’exige. Couverture globale reste PARTIAL. |
| TEST-09 | Deux profils synthétiques isolés dans deux sessions UI; backend 5/5 pour `/me`, modification et mot de passe; aucune route UI profil par identifiant. | Décrire l’isolation des profils via `/me` et la session authentifiée, pas une attaque UI sur `/profile/:id`. Indiquer les contrôles de modification/mot de passe comme preuves API seulement. Couverture globale reste PARTIAL. |
| TEST-10 | UI et backend testés en fournisseur Mock; backend 4/4; aucun fournisseur LLM réel sollicité. | Remplacer toute formulation suggérant une génération vérifiée par un LLM réel par « mode Mock » et distinguer les garde-fous validés côté backend. Couverture globale reste PARTIAL pour un critère exigeant un vrai LLM. |

Ces propositions sont prêtes à être comparées aux fiches Jira; elles n’ont pas été saisies dans Jira faute d’accès et parce que les tickets sources ne sont pas visibles pour confirmer que chaque correction est nécessaire.

## Matrice de couverture fondée sur les artefacts locaux

| Test | Lien Xray localement documenté | Exécution locale documentée | Couverture de la fiche | Statut Jira connu dans cette reprise |
|---|---|---|---|---|
| TEST-01 | SCRUM-25 | E2E PASS archivé | Scénario catalogue couvert; produit différent de la fiche historique | Non revalidé |
| TEST-02 | SCRUM-26 | E2E PASS archivé | Indisponibilité UI/API couverte sur la fixture | Non revalidé |
| TEST-03 | SCRUM-27 | E2E PASS archivé | Panier et calculs couverts sur la fixture | Non revalidé |
| TEST-04 | SCRUM-28 | E2E PASS archivé | Refus stock dépassé couvert | Non revalidé |
| TEST-05 | SCRUM-29 | E2E PASS archivé | Paiement accepté/stock consommé couverts; idempotence HTTP complète non couverte | Non revalidé |
| TEST-06 | SCRUM-30 | E2E PASS archivé | Paiement refusé et état inchangé couverts | Non revalidé |
| TEST-07 | SCRUM-31 | E2E PASS archivé | Historique et isolation couverts selon assertions | Non revalidé |
| TEST-08 | SCRUM-32 | Backend 6/6 et UI PASS archivés | PARTIAL : pas de consultation ultérieure par le client | Session précédente : PASSED dans Jira; pas revalidé live |
| TEST-09 | SCRUM-33 | Backend 5/5 et UI PASS archivés | PARTIAL : pas de route UI par identifiant; mutations backend seulement | Session précédente : PASSED dans Jira; pas revalidé live |
| TEST-10 | SCRUM-34 | Backend 4/4 et UI PASS archivés | PARTIAL : Mock uniquement, aucun LLM réel | Session précédente : TO DO; pas revalidé live |

PASS local désigne l’exécution automatisée archivée, pas nécessairement la satisfaction intégrale de la fiche Xray. En particulier, TEST-08 à TEST-10 restent PARTIAL selon leurs limites documentées; leurs résultats Jira communiqués auparavant ne changent pas cette appréciation de couverture.

## Traçabilité Jira et répartition demandée

| Élément | Répartition cible | Vérification live dans cette reprise |
|---|---|---|
| SCRUM-35 Test Plan | TEST-01 à TEST-10 | Non accessible; présence actuelle des dix tests non vérifiée |
| SCRUM-36 Test Execution 1 | TEST-01 à TEST-07 | Non accessible; liste et répartition non vérifiées |
| SCRUM-37 Test Execution 2 | TEST-08 à TEST-10 | Non accessible maintenant; composition rapportée confirmée lors de la session précédente seulement |
| Epic → User Story → critères d’acceptation → Test Xray | Les dix tests et leurs Stories/Epics officielles | Non vérifiable dans les preuves locales disponibles; liens des TEST-08 à TEST-10 ne sont que des associations locales/historiques |

## Analyse PASS, FAIL et TO DO

- **PASS local :** les artefacts font état de scénarios E2E PASS pour TEST-01 à TEST-07 et de tests backend/UI PASS pour TEST-08 à TEST-10. Ces termes décrivent les exécutions locales archivées.
- **Couverture partielle :** TEST-08 (consultation client absente), TEST-09 (parcours par identifiant absent; certains contrôles backend seulement) et TEST-10 (fournisseur Mock). Ne pas promouvoir ces cas à PASS global si ces critères sont exigés.
- **FAIL :** aucun échec final n’est signalé par les résumés de runs retenus. Des essais UI antérieurs en échec pour TEST-09/TEST-10 sont conservés dans leurs dossiers et ne doivent pas être supprimés; les résumés ultérieurs sont PASS local.
- **TO DO Jira :** seule l’information antérieure communiquée pour TEST-10 est TO DO. Le statut courant n’a pas été lu dans Jira. Aucun statut n’a été changé.
- **TEST-05 :** aucun FAIL observé; limite de preuve sur le rejeu complet de paiement. C’est une limite de couverture, pas une preuve d’échec fonctionnel.

## Actions manuelles restantes dans Jira

1. Ouvrir SCRUM-35 et confirmer les liens de cas TEST-01 à TEST-10.
2. Ouvrir SCRUM-36 et SCRUM-37; confirmer respectivement TEST-01 à TEST-07 et TEST-08 à TEST-10, vérifier les doublons et que les cas sont liés dans la section Tests plutôt que seulement nommés en description.
3. Reconfirmer les résultats de SCRUM-37 et conserver TEST-10 TO DO jusqu’à justification documentée. Examiner les statuts TEST-08/09 PASSED à la lumière de leur couverture PARTIAL; ne pas modifier sans les critères officiels et preuves nécessaires.
4. Ouvrir les dix tickets et contrôler User Story, Epic, critères d’acceptation, préconditions, données, étapes, attendus, champ « Result obtained », labels, priorités et pièces jointes.
5. Comparer les tickets TEST-01 à TEST-03 aux noms/quantités des fixtures et TEST-05 aux valeurs 2 → 1; appliquer seulement les changements nécessaires décrits plus haut après confirmation des formulations présentes.
6. Ajouter ou corriger dans les descriptions TEST-08/09/10 les limites UI et fournisseur, si ces exigences figurent effectivement dans les tickets. Préserver les résultats et preuves historiques.
7. Relire les liens Epic → User Story → critères d’acceptation → Test Xray pour chaque cas et consigner les clés exactes.
8. Après comparaison et correction documentaire justifiée, joindre/référencer les captures et résumés HTTP filtrés pertinents; ne joindre aucune base SQLite ni secret.

## Conclusion

La reprise locale est terminée et les corrections documentaires candidates sont établies à partir des fixtures, specs et rapports existants. Le contrôle Jira, la vérification des exigences officielles, la composition actuelle du Test Plan/Exécutions et la chaîne de traçabilité n’ont pas pu être achevés. La partie 3 ne peut donc pas être déclarée terminée.
