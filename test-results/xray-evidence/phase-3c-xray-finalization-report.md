# Phase 3C — Rapport de déblocage et de finalisation Jira / Xray

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Périmètre :** diagnostic UI de SCRUM-38 et consultation de SCRUM-36/37, avec rapprochement des preuves locales Phase 2C.  
**Résultat :** Phase 3C **non terminée**. Les éléments qui nécessitent un enregistrement Xray et une vérification postérieure restent bloqués ou non vérifiés.

## 1. Diagnostic du panneau Xray de SCRUM-38

SCRUM-38 est un Test manuel Xray intégré à Jira. Son panneau « Détails du Test » est chargé dans une iframe de l’application Xray. Lors de la première consultation et après actualisation, le contenu a d’abord été blanc avec un indicateur de chargement. Après le défilement jusqu’au panneau, l’interface Xray a fini par afficher ses onglets et commandes; aucun message d’erreur explicite du navigateur ou de Jira n’était visible.

Dans l’onglet « Détails du Test », l’état affiché était « Aucune étape n’est définie », avec les commandes « Ajouter une Étape », « Ouvrir la boîte de dialogue » et « Import ». Une tentative d’interaction n’a pas ouvert de formulaire ni produit un changement visible; aucun enregistrement n’a donc été tenté. Le panneau a continué à afficher l’absence d’étapes. L’observation ne permet pas d’attribuer le délai à une panne réseau, à un défaut de permission ou à un défaut précis de l’application.

La méthode retenue a été la navigation Jira normale, l’actualisation de SCRUM-38, le défilement vers l’application Xray puis l’inspection de l’arbre d’accessibilité et de l’écran. Aucune API, endpoint, requête réseau, donnée de session ou méthode de contournement n’a été utilisée. Il n’y a pas de journaux techniques Xray accessibles par ce parcours UI. La présence de la commande officielle « Import » est constatée, mais son format et son fonctionnement n’ont pas été essayés; elle n’est donc pas retenue comme solution déjà validée.

**Conclusion du diagnostic :** le panneau Forge/iframe finit par se charger, mais la voie d’édition n’a pas pu être menée jusqu’à un formulaire utilisable ni à une sauvegarde vérifiable. La cause racine du blocage d’édition demeure indéterminée. Une méthode supportée à faire confirmer est l’utilisation de « Ajouter une Étape » ou de la boîte de dialogue dans Xray par un administrateur/utilisateur habilité, ou la documentation Xray officielle de l’import avant toute tentative. Ne pas transmettre de fichiers ni utiliser d’API non documentée.

## 2. SCRUM-38 et relation avec SCRUM-11

| Contrôle | État directement observé |
|---|---|
| Fiche | SCRUM-38, Test manuel « TEST-11 – Refuser atomiquement un panier multi-articles avec stock insuffisant ». |
| Description | Préconditions, huit étapes numérotées, résultat attendu, avertissement de non-exécution Xray et chemin de preuve locale sont visibles dans la description. La description n’est pas l’équivalent des champs structurés d’étape Xray. |
| Relation Story/Test | Relation « tests » vers SCRUM-11 visible sur SCRUM-38. La relation réciproque et les attributs de SCRUM-11 sont confirmés dans le contrôle Phase 3B : SCRUM-11, Fonctionnalité, Epic SCRUM-5, priorité High; le scénario multi-articles de la description correspond à AC-11.3. |
| Étapes structurées | Aucune. L’onglet Xray les indique toujours après actualisation. Les huit étapes n’ont pas été enregistrées dans la structure Xray. |
| SCRUM-35 | SCRUM-38 n’est pas confirmé comme membre du plan. Le contrôle direct de SCRUM-35 décrit dans le rapport Phase 3B indiquait SCRUM-38 absent; aucun changement n’a été apporté. |
| Test Run / résultat | Aucun lancement ni résultat Xray pour SCRUM-38. La description rappelle que le test n’est pas exécuté dans Jira. Aucun PASS n’est attribué. |

Les huit étapes attendues sont décrites dans la description Jira, mais leur existence, ordre et contenu dans les champs d’étapes structurées n’ont pas pu être établis parce qu’aucun enregistrement n’a eu lieu. La preuve de Phase 2C pour AC-11.3 demeure locale.

## 3. Test Plan SCRUM-35

Le contrôle direct consigné dans Phase 3B a relevé dix Tests historiques TEST-01 à TEST-10 (SCRUM-25 à SCRUM-34), chacun TO DO dans la vue du plan; agrégat affiché TO DO 10/10; SCRUM-38 absent; aucune Test Execution rattachée dans l’onglet Exécutions du plan. SCRUM-36 et SCRUM-37 ne sont donc pas démontrées comme membres de SCRUM-35 à partir de cet écran. Dans cette Phase 3C, le plan n’a pas été réouvert et rechargé pour un nouveau contrôle : cet état est repris comme vérification antérieure explicitement datée dans le rapport Phase 3B, et non comme une nouvelle confirmation de cette session.

SCRUM-38 n’a pas été ajouté à SCRUM-35 : l’étape préalable de confirmation des étapes structurées n’est pas satisfaite. Aucun Test historique n’a été retiré ni modifié.

## 4. Test Executions SCRUM-36 et SCRUM-37

### SCRUM-36

La fiche de l’exécution « TEST EXECUTION 1 – Sprint 1 – Stock et commandes » a été ouverte. Sa description contient les observations locales détaillées pour TEST-01 à TEST-07 et précise qu’elles ne constituent ni une nouvelle exécution des Test Runs ni un import Xray. En bas de la fiche, la section « Tests » affichait un indicateur de chargement; aucune ligne individuelle de Test Run n’était accessible dans l’écran obtenu. La fiche affichait des onglets d’activité, dont « Historique de Xray », mais les lignes de run n’ont pas été ouvertes avec succès.

Ainsi, le statut, la date, les observations Xray et les pièces jointes de chaque run de SCRUM-36 restent **non vérifiés dans cette phase**. Le PASSED 7/7 demeure un agrégat historique rapporté antérieurement et n’est pas présenté ici comme une confirmation run par run.

### SCRUM-37

La fiche « TEST EXECUTION 2 – Sprint 2 – Clients, réclamations et IA » a été ouverte. Sa description contient les observations locales pour TEST-08 à TEST-10, avec les limites correspondantes. Elle indique explicitement que TEST-10 utilise le fournisseur UI Mock et qu’aucun véritable LLM n’a été testé; cette description note aussi l’absence antérieure d’étapes/résultat d’étape structuré pour le Test Run consulté. Ces observations descriptives ne sont pas assimilées à des lignes de résultat Xray.

La section « Tests » détaillée n’a pas été ouverte dans cette Phase 3C. Statut courant, date, observations et pièces jointes de chaque run de SCRUM-37 restent **non vérifiés run par run**. Le 3/3 PASS cité dans l’audit précédent demeure un agrégat historique, pas une confirmation détaillée actuelle.

## 5. Six scénarios Phase 2C et état des preuves

Les six dossiers finaux décrits dans [phase-2c-test-results.md](phase-2c-test-results.md) contiennent chacun `evidence.md`, `run.json`, `http-responses.json`, `sqlite-checks.json`, `browser-diagnostics.json` et une capture PNG pertinente. Les six résultats y sont rapportés PASS pour des exécutions Playwright ciblées, sur des bases E2E temporaires isolées. Cela établit des résultats locaux selon ce rapport, pas des résultats Xray.

| Critère local | Dossier final local et portée | Situation Jira/Xray dans Phase 3C |
|---|---|---|
| AC-11.3 — refus atomique multi-articles | [`ui-20261213T192644418Z-21076`](PHASE-2C/ui-20261213T192644418Z-21076/) : HTTP 409, message, et comparaison avant/après commandes, paiements, réservations, mouvements et stocks. | SCRUM-38 est le Test dédié relié à SCRUM-11, mais il n’a pas d’étapes structurées ni de Test Run confirmé. Aucune preuve téléversée. |
| AC-14.2 — Cash | [`ui-20261213T192203078Z-2416`](PHASE-2C/ui-20261213T192203078Z-2416/) : choix explicite Cash, valeurs persistées `cash`, paiement `pending`, aucun prestataire financier. | Test Run exact non identifié. Aucune pièce téléversée. |
| AC-14.3 — Delivery | [`ui-20261213T192401478Z-30412`](PHASE-2C/ui-20261213T192401478Z-30412/) : mode Delivery, adresse synthétique comparée à la persistance, frais, refus sans adresse. | Test Run exact non identifié. Aucune pièce téléversée. |
| AC-14.4 — Pickup | [`ui-20261213T192418684Z-32996`](PHASE-2C/ui-20261213T192418684Z-32996/) : choix Pickup, `order_type=pickup`, absence d’adresse requise et détail de commande. | Test Run exact non identifié. Aucune pièce téléversée. |
| AC-09.1 / AC-09.2 — stock administrateur | [`ui-20261213T192532847Z-14024`](PHASE-2C/ui-20261213T192532847Z-14024/) : colonnes physique/réservé/disponible comparées à l’API, ajustement UI, état après et mouvement. | Aucun Test Run exact n’a été confirmé. TEST-01→SCRUM-9 reste une anomalie de traçabilité du catalogue et n’est pas réutilisé comme preuve d’étapes admin. Aucune pièce téléversée. |
| AC-13.2 — checkout vide | [`ui-20261213T192546169Z-38580`](PHASE-2C/ui-20261213T192546169Z-38580/) : message UI « Votre panier est vide », réponse 400, aucune commande/paiement. | Test Run exact non identifié. Aucune pièce téléversée. |

Pour ces six scénarios, aucun Test Run cible avec étapes suffisamment précises n’a été confirmé dans cette Phase 3C. Aucune preuve n’a été envoyée; par conséquent aucune pièce jointe n’est déclarée enregistrée ou vérifiée après rechargement. Aucun nouveau Test n’a été créé dans cette phase et aucun résultat Xray n’a été créé ou modifié.

## 6. Traçabilité des huit Stories prioritaires

| Story | Epic / Priority / critères / Tests / Runs dans Jira |
|---|---|
| SCRUM-9 | Non réouvert dans cette phase. TEST-01→SCRUM-9 reste signalé comme incohérent : le scénario catalogue client ne démontre pas l’administration du stock. Décision produit ou Story catalogue exacte attendue. |
| SCRUM-11 | Directement vérifiée dans le contrôle Phase 3B : Epic SCRUM-5, High, AC multi-articles; SCRUM-38 relié à la Story et la relation est visible des deux côtés. Pas de Test Run confirmé pour SCRUM-38. |
| SCRUM-13 | Epic/Priority/AC/Tests/Runs non réouverts dans cette phase. La matrice locale associe des preuves Phase 2C au checkout vide; aucun run Xray pour ce scénario n’est identifié ici. |
| SCRUM-14 | Epic/Priority/AC/Tests/Runs non réouverts dans cette phase. Trois scénarios locaux Cash/Delivery/Pickup existent; leurs Test Runs Xray cibles restent non confirmés. |
| SCRUM-15 | Epic/Priority/AC/Tests/Runs non réouverts dans cette phase; vérifier les lignes Xray détaillées dans SCRUM-36 reste à faire. |
| SCRUM-18 | Epic/Priority/AC/Tests/Runs non réouverts dans cette phase; vérifier les lignes Xray détaillées dans SCRUM-37 reste à faire. |
| SCRUM-17 | Epic/Priority/AC/Tests/Runs non réouverts dans cette phase. AC-17.3 reste PARTIEL dans la matrice locale jusqu’à clarification des règles métier par le responsable produit. |
| SCRUM-21 | Epic/Priority/AC/Tests/Runs non réouverts dans cette phase. TEST-10 conserve la limite fournisseur Mock; aucun vrai LLM n’a été éprouvé. |

Les données locales ne remplacent pas un contrôle direct actuel des sept Stories qui n’ont pas été rouvertes. La relation et l’alignement AC pour SCRUM-11 sont les seuls contrôles Story détaillés confirmés dans les rapports Jira antérieurs examinés ici.

## 7. Résultats et modifications

- Aucun statut PASS historique n’a été modifié.
- Aucun résultat Xray n’a été attribué à SCRUM-38.
- Les six PASS Phase 2C sont conservés comme résultats locaux uniquement.
- Aucune pièce jointe n’a été transmise à Jira/Xray.
- SCRUM-38 n’a pas été ajouté au Test Plan et aucune exécution n’a été créée.
- Aucun Test historique, lien Story/Test, code métier, base, fichier `.env`, campagne ou preuve n’a été supprimé ou modifié; aucun commit ni push.

## 8. Éléments terminés et limites restantes

### Vérifiés dans Jira pendant cette phase

- SCRUM-38 existe comme Test manuel et sa description contient les préconditions, les huit étapes attendues, le résultat et la référence de preuve locale.
- La relation SCRUM-38 → SCRUM-11 est visible; la relation réciproque et le rattachement SCRUM-11 à SCRUM-5 avec Priority High sont corroborés par le contrôle direct antérieur rapporté en Phase 3B.
- L’onglet structuré du Test indique « Aucune étape n’est définie ».
- SCRUM-36 et SCRUM-37 existent comme Test Executions; leurs descriptions sont visibles, mais leurs panneaux Tests détaillés restent chargement/indisponibles dans les écrans consultés.

### Vérifiés uniquement localement

- Six scénarios ciblés PASS rapportés dans Phase 2C et leurs lots de preuves sur bases temporaires isolées.
- Matrice locale (23 COUVERTS, 4 PARTIELS, 0 NON COUVERT selon les rapports antérieurs), y compris ses limites; cela ne signifie pas que tous les runs Jira sont détaillés ou toutes les Stories traçables dans Jira.

### Actions manuelles restantes

1. Faire vérifier par un administrateur Jira/Xray ou support Atlassian pourquoi l’édition des étapes ne passe pas de l’écran « aucune étape » à un formulaire enregistrable; réessayer la commande officielle « Ajouter une Étape » ou documenter la procédure supportée d’import. Après sauvegarde, recharger SCRUM-38 et vérifier les huit étapes, leur ordre et leurs champs Action/Résultat attendu.
2. Après vérification des étapes, rattacher SCRUM-38 à SCRUM-35 via la fonction Xray supportée, puis recharger le plan et confirmer les onze Tests sans retirer les dix historiques. Aucun rattachement n’a été effectué dans cette phase.
3. Ouvrir la vue des Test Runs de SCRUM-36/37 par un panneau Xray fonctionnel et relever pour chaque run son Test, son statut courant, sa date, ses observations et ses pièces jointes; ne pas déduire ces champs des agrégats ou descriptions.
4. Identifier un Test Xray exact et un Test Run exact pour chacun des cinq autres scénarios Phase 2C (Cash, Delivery, Pickup, stock admin, checkout vide). Si aucun cas existant n’a les étapes exactes, proposer un Test dédié avant toute association. Puis joindre le lot pertinent et vérifier chaque pièce après actualisation.
5. Réouvrir et vérifier dans Jira Epic, Priority, Acceptance Criteria, Tests et Runs des sept Stories encore non contrôlées dans cette phase : SCRUM-9, SCRUM-13, SCRUM-14, SCRUM-15, SCRUM-18, SCRUM-17 et SCRUM-21.
6. Faire arbitrer par le responsable produit le lien TEST-01→SCRUM-9 et les règles attendues pour SCRUM-17 AC-17.3. Garder AC-17.3 PARTIEL jusque-là.

**La Phase 3C n’est pas terminée.** L’association SCRUM-38/SCRUM-11 et les preuves locales sont établies, mais aucune étape structurée n’a été enregistrée, SCRUM-38 reste hors du Test Plan selon le dernier contrôle documenté, les détails de Test Runs et les pièces jointes ne sont pas vérifiés, et la traçabilité Jira complète des Stories prioritaires reste à démontrer.
