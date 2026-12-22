# Matrice Xray — TEST-01 à TEST-10

Vérification Jira : 13 décembre 2026. Les huit Stories liées sont affichées High. Les liens Epic et Test Execution ont été vérifiés dans Jira. Les observations des exécutions sont consignées par test dans les descriptions de SCRUM-36/SCRUM-37 et ont été relues après rechargement. Les résultats Xray n'ont pas changé.

| Test / Xray | Epic → Story (priorité) | Critères d'acceptation réellement couverts | Critères non couverts ou non démontrés | Execution / résultat | Couverture |
|---|---|---|---|---|---|
| TEST-01 / SCRUM-25 | SCRUM-5 → SCRUM-9 (High) | Aucun critère de stock établi par le scénario catalogue/recherche seul. | SCRUM-9 : consultation admin des quantités, modification du stock, refus commande au-delà du disponible. Lien Story à justifier; aucune Story catalogue plus pertinente n'a été démontrée. | SCRUM-36 / PASSED | Non démontrée |
| TEST-02 / SCRUM-26 | SCRUM-5 → SCRUM-9 (High) | Refus/indisponibilité d'un produit à stock nul, partiel par rapport à l'AC de refus sur stock insuffisant. | Consultation admin et modification de stock. | SCRUM-36 / PASSED | Partielle |
| TEST-03 / SCRUM-27 | SCRUM-6 → SCRUM-13 (High) | Récapitulatif panier, articles, quantités et montants. | Validation de commande avec numéro unique; tentative de validation panier vide. | SCRUM-36 / PASSED | Partielle |
| TEST-04 / SCRUM-28 | SCRUM-5 → SCRUM-11 (High) | Refus d'une commande d'un article au-delà du stock disponible. | Stock suffisant accepté; rejet atomique d'un panier multi-articles si un article manque. | SCRUM-36 / PASSED | Partielle |
| TEST-05 / SCRUM-29 | SCRUM-6 → SCRUM-13 (High) | Parcours de commande payée/créée et consommation du stock. | Panier vide refusé et critères complets du récapitulatif. Preuve d'idempotence limitée à `stock.consume`, pas au rejeu HTTP complet. | SCRUM-36 / PASSED | Partielle |
| TEST-06 / SCRUM-30 | SCRUM-6 → SCRUM-14 (High) | Cas négatif de paiement par carte refusé. | Paiement carte accepté; espèces; livraison; retrait. | SCRUM-36 / PASSED | Partielle |
| TEST-07 / SCRUM-31 | SCRUM-6 → SCRUM-15 (High) | Historique avec numéro/date/montant; détail/statut; état sans commande; isolation client. | Aucun des quatre critères d'acceptation n'est identifié comme manquant dans les preuves locales archivées. | SCRUM-36 / PASSED | Complète selon les preuves locales archivées |
| TEST-08 / SCRUM-32 | SCRUM-7 → SCRUM-18 (High) | Réclamation valide en statut Ouverte; champs manquants bloqués/refusés. | Refus sur commande non livrée non confirmé sans ambiguïté dans les preuves consultées. La liste client absente de l'UI reste une limite fonctionnelle, pas un AC affiché dans la Story. | SCRUM-37 / PASSED | Partielle |
| TEST-09 / SCRUM-33 | SCRUM-7 → SCRUM-17 (High) | Consultation/isolation de profils et contrôle d'accès lié à la session; assertions backend associées. | Modification complète du profil dans l'UI et rejet UI des données invalides non démontrés; contrôles du mot de passe backend seulement; aucune route UI profil par ID. | SCRUM-37 / PASSED | Partielle |
| TEST-10 / SCRUM-34 | SCRUM-8 → SCRUM-21 (High) | Backend : SELECT autorisé sans mutation, blocage SQL dangereux/hors périmètre, limite de résultats. UI sous fournisseur Mock seulement. | Génération/intégration par un vrai LLM. Mock ne démontre pas l'AC de génération IA en production. Run Xray consulté : zéro étape structurée. | SCRUM-37 / PASSED | Partielle |

## Périmètre des Stories et priorités

- SCRUM-9 et SCRUM-11 sont enfants de SCRUM-5 « Gestion du catalogue et des stocks ».
- SCRUM-13, SCRUM-14 et SCRUM-15 sont enfants de SCRUM-6 « Gestion des commandes et suivi ».
- SCRUM-17 et SCRUM-18 sont enfants de SCRUM-7 « Gestion des clients et des réclamations ».
- SCRUM-21 est enfant de SCRUM-8 « Analyse intelligente des données avec l'IA ».
- Les huit Stories affichent toutes High. Les fiches consultées contiennent des AC; le tableau ci-dessus compare les preuves disponibles à leurs AC.

## État des exécutions Jira

- SCRUM-35 : TEST-01 à TEST-10.
- SCRUM-36 : TEST-01 à TEST-07, PASSED 7/7.
- SCRUM-37 : TEST-08 à TEST-10, PASSED 3/3.
- Descriptions SCRUM-36/SCRUM-37 mises à jour avec observations individualisées et références locales; vérifiées après rechargement. Les statuts Xray restent inchangés.
- Les preuves historiques demeurent sous `TEST-01/` à `TEST-10/`, `backend-campaign.md` et `ui-campaign.md`. Aucune campagne n'a été relancée.

**Conclusion :** la chaîne structurelle Epic→Story→Test→Execution→résultat est liée et les Stories concernées sont High. La couverture exhaustive des AC prioritaires n'est pas démontrée, notamment le lien TEST-01→SCRUM-9; la partie 3 n'est pas déclarée terminée.
