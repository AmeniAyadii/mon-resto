# Phase 3B — Rapport de finalisation Jira / Xray

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Sources locales examinées :** audit de code Phase 2B, résultats Phase 2C, rapports Phase 3/3A et matrice d’acceptation.  
**Sécurité :** aucun code, base, fichier `.env`, statut historique, ancienne pièce jointe, campagne ou résultat n’a été modifié. Aucun test n’a été relancé. Aucune preuve locale n’a été téléversée.

## Bilan exécutif

Quelques actions Jira sont désormais confirmées, mais la Phase 3B ne peut pas être déclarée terminée. Le Test manuel **SCRUM-38** est relié à **SCRUM-11**; cette relation est visible sur les deux fiches après navigation. Le Test reste sans étapes structurées Xray et sans Test Run. SCRUM-35 contient exactement les dix Tests historiques, tous TO DO dans son agrégat actuel; SCRUM-38 n’y est pas. Son onglet d’exécutions indique qu’aucune Test Execution n’est reliée au plan. Les descriptions SCRUM-36 et SCRUM-37 conservent des notes de preuves locales, mais ne donnent pas accès aux lignes détaillées des Test Runs.

La Phase 2C présente six PASS locaux dans des bases temporaires isolées. Ils restent **locaux uniquement** : aucune pièce n’a été attachée à Jira/Xray, et aucun résultat Xray n’a été créé ou modifié.

## A. SCRUM-38 — Test AC-11.3

| Contrôle | Vérification directe |
|---|---|
| Issue | SCRUM-38, type Test, résumé « TEST-11 – Refuser atomiquement un panier multi-articles avec stock insuffisant ». La description contient les préconditions, les huit étapes, le résultat attendu et l’avertissement de non-exécution Xray. |
| Lien avec Story | Relation `tests` affichée sur SCRUM-38 après enregistrement. La fiche SCRUM-11 affiche réciproquement SCRUM-38 dans « is tested by ». **Association confirmée des deux côtés.** |
| Story et AC | SCRUM-11 est une Fonctionnalité, Epic parent SCRUM-5, Priority High. Sa description contient le scénario « Plusieurs articles dans le panier » : si au moins un article a un stock insuffisant, toute la validation est refusée. La correspondance AC-11.3 est exacte. |
| Étapes structurées | **Absentes.** Le panneau Xray indique « Aucune étape n’est définie ». L’ouverture du dialogue d’édition est restée sur un panneau blanc avec indicateur de chargement; aucune étape n’a été enregistrée ni vérifiée. La description préserve le scénario. |
| Test Plan / Test Execution | SCRUM-38 est absent de SCRUM-35; aucune exécution/run n’est associée ou confirmée. |
| Résultat | Le panneau « Lancements de Test » indique « Ce test n’a pas encore été exécuté ». **Aucun résultat Xray**, en particulier aucun PASS. La preuve locale Phase 2C ne change pas cet état. |

### Pièces locales ciblées AC-11.3

Le dossier `test-results/xray-evidence/PHASE-2C/ui-20261213T192644418Z-21076/` contient `evidence.md`, `run.json`, `http-responses.json`, `sqlite-checks.json`, `browser-diagnostics.json` et `screenshots/xray-screenshot-panier-multi-lignes-refuse-atomique.png`. Le rapport Phase 2C annonce le refus HTTP 409 et des états de commandes/paiements/réservations/mouvements/stocks identiques avant/après. Ces fichiers ne sont pas des pièces jointes Jira.

## B. Six scénarios Phase 2C — état d’intégration

Les chemins indiqués sont des dossiers locaux PASS Phase 2C. Le choix d’un Test ci-dessous est une analyse de précision, pas une association de preuve au Test Run. Les Test Runs cibles et les pièces jointes enregistrées n’ont pas été confirmés.

| Scénario | Test Xray / Story vérifiés | État du Test Run et des preuves |
|---|---|---|
| AC-11.3 multi-articles | TEST-04/SCRUM-28 est limité à une seule ligne insuffisante; ne couvre pas l’atomicité multi-lignes. Nouveau Test SCRUM-38 désormais lié à SCRUM-11. | Pas de run pour SCRUM-38; étapes Xray structurées absentes. Dossier local : `PHASE-2C/ui-20261213T192644418Z-21076/`. Aucun fichier joint dans Jira. |
| AC-14.2 Cash | TEST-05/SCRUM-29 reste un cas générique de commande payée; TEST-06/SCRUM-30 vise le refus carte. Aucune relecture directe des étapes structurées de ces Tests n’a abouti dans cette phase. Le dossier Phase 2C prouve localement le choix Cash et la persistance `cash`, statut `pending`. | Run exact non identifié; aucune pièce jointe vérifiée. Dossier : `PHASE-2C/ui-20261213T192203078Z-2416/`. |
| AC-14.3 Delivery | Aucun Test suffisamment précis n’a été vérifié dans Jira pour choix explicite Delivery, persistance adresse, frais et refus sans adresse. | Run exact non identifié; aucune pièce jointe vérifiée. Dossier : `PHASE-2C/ui-20261213T192401478Z-30412/`. |
| AC-14.4 Pickup | TEST-05 générique ne démontre pas à lui seul le choix explicite Pickup et le détail du retrait; ses étapes structurées/run n’ont pas été vérifiés. | Run exact non identifié; aucune pièce jointe vérifiée. Dossier : `PHASE-2C/ui-20261213T192418684Z-32996/`. |
| AC-09.1 / AC-09.2 stock admin | TEST-01/SCRUM-25 porte sur le catalogue client et ne démontre pas la consultation/modification du stock admin; le lien principal incohérent TEST-01→SCRUM-9 est conservé. Aucun autre Test de stock exact n’a été établi. | Run exact non identifié; aucune pièce jointe vérifiée. Dossier : `PHASE-2C/ui-20261213T192532847Z-14024/`. |
| AC-13.2 checkout vide | TEST-03/SCRUM-27 traite l’ajout d’un produit disponible au panier; son titre et la description vérifiée ne démontrent pas le refus du checkout vide. | Run exact non identifié; aucune pièce jointe vérifiée. Dossier : `PHASE-2C/ui-20261213T192546169Z-38580/`. |

Dans chacun de ces dossiers locaux, le lot candidat est `evidence.md`, `http-responses.json`, `sqlite-checks.json` et la capture PNG citée dans le rapport Phase 2C; `run.json` fournit les métadonnées de l’exécution locale. Aucun lot n’a été envoyé à Jira. Les Tests dédiés/ajustements pour les cinq scénarios hors AC-11.3 restent à décider après inspection directe des fiches et exécutions Xray ciblées; aucun doublon n’a été créé.

## C. Test Plan et Executions

### SCRUM-35

Vérifications directes de son panneau Xray :

- Type et titre : Test Plan, « TEST PLAN – Validation fonctionnelle et sécurité de Mon-Resto ».
- Onglet Tests : **10 Tests**, sans doublon visible : SCRUM-25 à SCRUM-34, correspondant à TEST-01 à TEST-10.
- Chaque Test affiché a un dernier statut **TO DO** et `#Exécutions des Tests = 0` dans la liste du plan; l’agrégat indique **TO DO: 10 (100%) / nombre total de tests: 10**.
- SCRUM-38 n’apparaît pas dans la composition.
- Onglet Exécutions des Tests : message « Ce plan de test n’a pas encore été exécuté » et contrôle « Ajouter Exécutions des Tests ». Cela établit que SCRUM-36/37 ne sont pas actuellement rattachées à SCRUM-35 via cet onglet, malgré leurs issues d’exécution et descriptions locales.

### SCRUM-36

La fiche consultée est « TEST EXECUTION 1 – Sprint 1 – Stock et commandes ». Sa description conserve les observations locales TEST-01 à TEST-07, et précise expressément qu’il ne s’agit ni d’une nouvelle exécution ni d’un import de résultats. Les conclusions citées sont des observations locales; **aucune ligne détaillée de Test Run, date individuelle, statut courant du run, commentaire/run observation ou pièce jointe** n’était exposée dans le panneau Tests. Le statut agrégé PASSED 7/7 reste connu des rapports/audits précédents, mais n’est pas ici confirmé run par run.

### SCRUM-37

La fiche consultée est « TEST EXECUTION 2 – Sprint 2 – Clients, réclamations et IA ». Sa description conserve les observations locales TEST-08 à TEST-10, leur limites et l’avertissement qu’elles ne constituent pas un import Xray. Le texte indique que TEST-10 utilisait l’UI Mock et que son run consulté avait zéro étape structurée/résultat d’étape. Toutefois, le panneau Tests n’a pas exposé les lignes individuelles pendant cette consultation. Le **3/3 PASS historique n’a donc pas été reconfirmé dans les Test Runs détaillés**; dates et pièces jointes par run restent inconnues.

Aucune Test Execution n’a été ajoutée au Test Plan : les détails par run ne sont pas vérifiables et aucun résultat historique ne doit être remplacé ou présumé. Aucune exécution SCRUM-38 n’a été créée.

## D. Traçabilité et priorité des Stories

### Vérification Jira complète obtenue pour SCRUM-11

SCRUM-11 est de type Fonctionnalité, rattachée à l’Epic SCRUM-5 « Gestion du catalogue et des stocks », Priority High. Sa description porte les critères stock suffisant, insuffisant, et panier multi-articles. Les Tests affichés dans `is tested by` sont TEST-04 (SCRUM-28) et TEST-11 (SCRUM-38). Le lien TEST-11 est désormais confirmé réciproquement.

### Autres Stories prioritaires

Les huit Stories attendues sont SCRUM-9, SCRUM-11, SCRUM-13, SCRUM-14, SCRUM-15, SCRUM-18, SCRUM-17 et SCRUM-21. Les rapports/matrice locaux documentent les Epics SCRUM-5, SCRUM-6, SCRUM-7 et SCRUM-8 et Priority High. Dans cette phase, l’audit direct de l’Epic, de la priorité, des critères d’acceptation, des liens de Test et des Test Runs a été achevé pour SCRUM-11 seulement. Les autres sept fiches n’ont pas toutes été rouvertes et leur chaîne complète ne peut pas être certifiée Jira sur la base des seules données locales.

La matrice locale indique TEST-01 lié à SCRUM-9 et identifie l’incohérence. La recherche antérieure de Stories catalogue n’avait trouvé aucune Story exacte parmi SCRUM-9 à SCRUM-22. Aucun lien principal n’a été corrigé.

## E. Anomalies et décisions produit

- **TEST-01 → SCRUM-9 :** le titre et le contenu TEST-01 concernent la consultation du catalogue client; SCRUM-9 concerne le stock administrateur. Le lien reste en place, sans prétendre qu’il couvre les AC stock. Une Story catalogue cible exacte ou décision produit est nécessaire.
- **SCRUM-17 AC-17.3 : PARTIEL.** Aucune règle de format de téléphone ou d’adresse n’est supposée. Le responsable produit doit préciser les valeurs invalides, contraintes et messages attendus avant nouveau test ciblé.
- **SCRUM-21 / TEST-10 : limitation réelle :** le run UI utilise un fournisseur Mock. Les résultats backend et l’UI Mock ne constituent pas une exécution avec un vrai LLM.
- **Résultats historiques :** aucun PASS Jira/Xray n’a été modifié. Les six PASS Phase 2C restent seulement locaux et aucune pièce n’a été attachée à un run.

## F. Éléments effectués et bilan de fin

### Réalisés et confirmés après enregistrement

- SCRUM-38 créé lors de la Phase 3A et revisité dans cette phase; sa description et son absence de Test Run sont visibles.
- Relation `tests` SCRUM-38 ↔ SCRUM-11 visible des deux côtés après navigation/rechargement.
- SCRUM-11 : Epic SCRUM-5, Priority High et critère multi-articles vérifiés directement.
- SCRUM-35 : composition actuelle dix Tests, dix TO DO, aucun doublon visible, SCRUM-38 absent; onglet Exécutions confirme qu’aucune exécution n’est rattachée au plan.
- SCRUM-36/37 : descriptions Jira consultées; seules des observations locales, sans import ou nouvelle campagne, sont documentées dans ces descriptions.
- Les cinq documents de référence obligatoires ont été consultés.

### Non réalisés / limitations

1. Créer et vérifier les huit étapes structurées de SCRUM-38 : l’éditeur Xray ouvert est resté en chargement blanc; le panneau continue d’indiquer aucune étape.
2. Ajouter SCRUM-38 au plan et à une exécution : il manque les étapes structurées et la logique de rattachement des campagnes doit être validée; aucun run précis n’a été confirmé.
3. Attacher les preuves Phase 2C et vérifier leur présence après rechargement : aucune cible Test Run exacte n’a été exposée; aucun fichier n’a été envoyé.
4. Lire les lignes détaillées des Test Runs de SCRUM-36 et SCRUM-37 (Test, statut, date, observations, pièces jointes) : impossible dans les panneaux observés. PASSED 7/7 et 3/3 restent des agrégats/historiques, pas des vérifications run par run faites ici.
5. Vérifier dans Jira, pour les sept autres Stories prioritaires, Type, Epic, Priority, Acceptance Criteria et Tests/Executions. Les rapports locaux ne remplacent pas cette vérification directe.
6. Comparer les étapes structurées et résultats détaillés des Tests existants TEST-01/03/05/06 et autres candidats pour les cinq scénarios restants. Les décisions antérieures restent à confirmer avant réemploi/extension/création.
7. Résoudre TEST-01→SCRUM-9 par décision produit ou Story catalogue exacte; clarifier SCRUM-17 AC-17.3 avec le responsable produit.

**La Phase 3B n’est pas terminée.** La relation de SCRUM-38 à SCRUM-11 est confirmée, mais les étapes Xray, les Test Runs et pièces jointes, les liens plan/exécutions et la traçabilité complète des huit Stories prioritaires restent incomplets ou non vérifiables. Aucun PASS local n’a été présenté comme un résultat Xray.
