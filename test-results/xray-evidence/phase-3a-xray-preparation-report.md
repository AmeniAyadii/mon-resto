# Phase 3A — Préparation des Tests Xray et des preuves

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Périmètre :** vérifications Jira/Xray faites dans l’interface et inventaire des preuves Phase 2C. Aucun résultat historique, code métier, base de données, fichier `.env`, campagne ou exécution n’a été modifié. Aucune preuve locale n’a été téléversée.

## Résumé réel

- Le Test Xray manuel dédié à AC-11.3 a été créé dans Jira sous **SCRUM-38**, résumé « TEST-11 – Refuser atomiquement un panier multi-articles avec stock insuffisant ». Sa description contient les préconditions, les huit étapes, le résultat attendu, le chemin de la preuve locale et l’avertissement « Non exécuté dans Jira ».
- La fiche SCRUM-38 a été rouverte après création. Le panneau Xray la décrit comme Manual, mais indique **« Aucune étape n’est définie »** : les étapes sont dans la description, pas encore saisies comme étapes structurées Xray.
- Le dialogue de lien Jira affichait `tests` et SCRUM-11 sélectionné. Après clic sur « Associer », l’interface ne s’est pas refermée et la relation n’est pas apparue dans la zone « Tickets associés ». **Le lien SCRUM-38 → SCRUM-11 n’est donc pas confirmé comme enregistré.** Il ne faut pas le compter comme association réalisée.
- Aucun Test Run précis n’a pu être confirmé pour SCRUM-38 ou les six exécutions Phase 2C; aucune preuve n’a été attachée. Aucun statut Xray n’a été changé.

## A — Test dédié SCRUM-11 AC-11.3

La comparaison antérieure vérifiée de TEST-04 (SCRUM-28) montrait un refus pour stock insuffisant sur une ligne seulement. Ce test ne décrit ni panier multi-articles ni absence de mutation partielle entre lignes; il ne couvre donc pas précisément AC-11.3. La preuve locale ciblée existe dans `PHASE-2C/ui-20261213T192644418Z-21076/` et le rapport Phase 2C décrit un refus HTTP 409 et des snapshots avant/après inchangés.

| Contrôle | État |
|---|---|
| Test Jira créé | Oui, SCRUM-38, type Test; création visible dans Jira. |
| Préconditions et huit étapes en description | Oui, vérifiées dans la fiche. |
| Étapes structurées du panneau Xray | **Non** — panneau indiquant « Aucune étape n’est définie ». |
| Relation `tests` avec SCRUM-11 | **Non confirmée** — choix de SCRUM-11 dans le dialogue, mais enregistrement non visible après tentative. |
| Ajout au Test Plan SCRUM-35 / à une exécution | Non effectué; composition et Test Run cible non confirmés. |
| Résultat Xray / PASS | Non exécuté dans Jira; aucun résultat attribué. |

La création du Test était autorisée. Pour achever sa configuration, ajouter dans le panneau Xray les huit étapes déjà inscrites en description, puis vérifier après sauvegarde la relation `tests` avec SCRUM-11. Ne pas lancer ou déclarer un Test Run PASS par déduction de la preuve locale.

## B — Correspondance des six scénarios Phase 2C

Les chemins ci-dessous désignent chacun le dossier de preuve final local. Dans tous les cas, les fichiers `evidence.md`, `run.json`, `http-responses.json`, `sqlite-checks.json`, `browser-diagnostics.json` et la capture listée sont disponibles. Les six `run.json` et le rapport Phase 2C indiquent PASS **local**, pas un résultat Xray.

| Scénario / preuve locale | Test Xray examinés et précision | Décision de préparation |
|---|---|---|
| AC-11.3 — `PHASE-2C/ui-20261213T192644418Z-21076/`; capture `screenshots/xray-screenshot-panier-multi-lignes-refuse-atomique.png` | TEST-04 (SCRUM-28) est une seule ligne en stock insuffisant; pas de couverture atomique multi-articles. | Test dédié SCRUM-38 créé. Lien Story, étapes structurées, plan/run et pièces jointes restent à finaliser/vérifier. |
| AC-14.2 Cash — `PHASE-2C/ui-20261213T192203078Z-2416/`; capture `xray-screenshot-commande-paiement-cash.png` | TEST-05 (selon les rapports précédents) décrit une commande acceptée générique; ses étapes ne prouvent pas le choix explicite Cash et la persistance `orders.payment_method` / `payments.method`. TEST-06 concerne le refus carte. Les étapes des runs n’ont pas été accessibles pour une comparaison plus fine. | Ne pas réutiliser le PASS générique. Préparer un Test dédié ou une extension documentée après vérification de la fiche et du run. |
| AC-14.3 Delivery — `PHASE-2C/ui-20261213T192401478Z-30412/`; capture `xray-screenshot-commande-livraison-adresse-frais.png` | Aucun Test vérifié dans le rapport antérieur ne décrit explicitement Delivery, l’adresse persistée, les frais et le refus sans adresse. | Test dédié à préparer si la relecture du dépôt confirme l’absence d’un cas exact; aucun lien ni run cible confirmé. |
| AC-14.4 Pickup — `PHASE-2C/ui-20261213T192418684Z-32996/`; capture `xray-screenshot-commande-pickup-detail.png` | TEST-05 générique ne démontre pas le choix explicite Pickup, l’absence d’adresse obligatoire et l’affichage du détail; les étapes du run n’ont pas été vérifiées. | Ne pas réutiliser le PASS générique. Préparer un Test dédié ou une extension après relecture. |
| AC-09.1 / AC-09.2 stock admin — `PHASE-2C/ui-20261213T192532847Z-14024/`; capture `xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png` | TEST-01 (SCRUM-25) est lié à SCRUM-9 mais porte sur le catalogue client; incohérence déjà identifiée. Aucun Test admin précis/run correspondant n’a été confirmé. | Test dédié ou séparation consultation/ajustement à préparer après contrôle du dépôt; ne pas déplacer le lien TEST-01 sans décision et cible démontrée. |
| AC-13.2 checkout vide — `PHASE-2C/ui-20261213T192546169Z-38580/`; capture `xray-screenshot-checkout-panier-vide-message-refus.png` | TEST-03 (selon les rapports antérieurs) porte sur la manipulation du panier; soumission du checkout vide et absence de création n’ont pas été démontrées par les étapes visibles dans le dossier de vérification Jira. | Préparer un Test dédié ou une extension après inspection de la fiche et du run; aucune association Xray ne peut être annoncée. |

Cette comparaison est limitée par les fiches/runs auxquels l’interface a effectivement donné accès : seul le périmètre de TEST-04 a été relu directement pendant cette phase. Les autres conclusions s’appuient sur le rapport Phase 3 précédent et restent à confirmer par ouverture des fiches et des Test Runs concernés avant toute intégration.

## C — Préparation des pièces et Test Runs

Pour chacun des six dossiers, le lot candidat est `evidence.md`, `http-responses.json`, `sqlite-checks.json`, la capture PNG dédiée; `run.json` et `browser-diagnostics.json` sont des métadonnées/diagnostics utiles à joindre ou référencer selon les capacités de la campagne. Ces artefacts restent locaux.

| Scénario | Test Run Xray cible vérifié | Pièces jointes Jira vérifiées après envoi |
|---|---|---|
| AC-11.3 | Aucun. SCRUM-38 n’a pas de Test Run confirmé. | Aucune; rien téléversé. |
| AC-14.2 | Aucun Test Run ciblé confirmé. | Aucune; rien téléversé. |
| AC-14.3 | Aucun Test Run ciblé confirmé. | Aucune; rien téléversé. |
| AC-14.4 | Aucun Test Run ciblé confirmé. | Aucune; rien téléversé. |
| AC-09.1 / 09.2 | Aucun Test Run ciblé confirmé. | Aucune; rien téléversé. |
| AC-13.2 | Aucun Test Run ciblé confirmé. | Aucune; rien téléversé. |

Les contrôles antérieurs ont trouvé SCRUM-35 comme Test Plan, SCRUM-36 comme Test Execution avec agrégat PASSED 7/7, et SCRUM-37 comme Test Execution; les lignes détaillées, dates, résultats courants et pièces n’étaient pas exposés. Dans cette phase, la composition SCRUM-35 et les runs détaillés SCRUM-36/37 n’ont pas été nouvellement confirmés. Aucun Test Run cible ne peut donc être nommé de manière fiable et l’intégration des preuves s’arrête à la préparation locale.

## D — Contrôles de traçabilité et priorités

Le rapport Phase 3 précédent recense les huit Stories prioritaires et les Epics tels qu’ils sont documentés localement : SCRUM-9 et SCRUM-11 → SCRUM-5; SCRUM-13, SCRUM-14, SCRUM-15 → SCRUM-6; SCRUM-17 et SCRUM-18 → SCRUM-7; SCRUM-21 → SCRUM-8. Il indique Priority High pour chacune. Ces huit fiches, leurs critères et leurs tests associés n’ont pas été toutes relues individuellement dans Jira pendant cette phase; ce tableau local ne vaut pas reconfirmation exhaustive.

Le lien TEST-04 → SCRUM-11, la priorité High de SCRUM-11 et SCRUM-21 testé par TEST-10 ont été rapportés comme vérifiés directement lors de la phase précédente. SCRUM-21 est l’Epic SCRUM-8, priorité High. Le lien TEST-01 → SCRUM-9 reste incohérent avec le contenu catalogue de TEST-01; aucune correction n’a été faite. Les relations complètes Epic → Story → critères → Tests → exécutions pour les huit Stories ne sont pas démontrées dans Jira à ce stade.

## Actions réalisées / non réalisées

### Réalisées

- Vérification dans Jira du format de TEST-04 et constat qu’il ne couvre pas AC-11.3.
- Création du Test manuel SCRUM-38; description et absence d’exécution Xray vérifiées dans sa fiche.
- Inventaire des six dossiers Phase 2C finaux et des noms de captures locales.
- Vérification que le panneau Xray de SCRUM-38 n’a aucune étape structurée.

### Non réalisées ou bloquées

- Association SCRUM-38 avec SCRUM-11 : dialogue non confirmé comme enregistré.
- Saisie structurée des huit étapes Xray : non réalisée.
- Ajout de SCRUM-38 au Test Plan SCRUM-35 ou à SCRUM-36/37 : non réalisé; pertinence et composition non vérifiées.
- Vérification des Test Runs détaillés, de leur fraîcheur et de leurs pièces jointes dans SCRUM-36/37 : toujours bloquée par l’absence de vues détaillées accessibles.
- Téléversement des pièces Phase 2C : aucun, faute de Test Run ciblé vérifié.
- Relecture Jira exhaustive des dix Tests, des huit Stories prioritaires et des associations : non achevée.
- Création de Tests supplémentaires pour les cinq autres scénarios : non effectuée; les cibles existantes doivent être inspectées avant toute création.
- Aucun statut PASS historique n’a été modifié; aucun Bug, retest obligatoire, commit ou push n’a été créé.

## Actions manuelles restantes et décision

1. Dans SCRUM-38, ajouter les huit étapes comme étapes structurées Xray et vérifier leur persistance après rechargement.
2. Enregistrer le lien `tests` vers SCRUM-11, puis rouvrir SCRUM-38 et SCRUM-11 pour vérifier la relation des deux côtés.
3. Examiner SCRUM-35, SCRUM-36 et SCRUM-37 dans la vue Xray permettant de voir leur composition et chaque Test Run (Test, statut courant, date, pièces jointes). Ne rien remplacer ni supprimer.
4. Comparer les étapes des Tests candidats TEST-03, TEST-05, TEST-06, TEST-01 et des Tests pertinents stock/commande aux six scénarios; confirmer les associations Story avant d’ajouter ou créer des cas.
5. Une fois le Test Run exact établi pour chaque preuve, joindre les artefacts du dossier concerné, rouvrir le run et vérifier chaque pièce jointe enregistrée. Conserver les statuts historiques; une preuve locale ne change pas le statut Xray.
6. Relire les huit Stories prioritaires directement dans Jira (Epic parent, Priority, AC et liens de tests) et résoudre l’incohérence TEST-01 → SCRUM-9 uniquement sur décision produit/cible démontrée.

**État de la Phase 3A : non terminée.** Le Test AC-11.3 existe dans Jira, mais sa relation Story et ses étapes structurées ne sont pas confirmées; les six preuves restent locales et les exécutions Xray correspondantes, la composition du Test Plan et la couverture Jira des Stories prioritaires ne sont pas démontrées.
