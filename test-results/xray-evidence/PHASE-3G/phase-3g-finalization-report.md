# Rapport de finalisation Jira/Xray — Phase 3G

**Date :** 2026-12-14  
**Statut :** bloqué à l’étape de vérification d’accès Jira/Xray. Aucune opération Jira n’a été simulée ni effectuée.

## Résumé de l’accès

Nouvel essai d’accès à l’interface par l’automatisation disponible : échec avant affichage d’une fenêtre, avec `Computer Use native pipe is unavailable: failed to connect native pipe (os error 2)`. Aucun connecteur Jira/Xray n’est exposé dans les outils disponibles. Conformément à la consigne de reprise, arrêt ici des opérations qui dépendent de Jira. Aucun état distant n’a pu être actualisé ou vérifié.

Le chemin `test-results/xray-evidence/PHASE-3F/phase-3f-finalization-report.md` indiqué dans la demande n’existe pas dans l’espace de travail. Le rapport précédent se trouve à `test-results/xray-evidence/phase-3f-finalization-report.md`; il a été lu.

## Éléments confirmés localement

- Le rapport Phase 3F reprend comme état confirmé fourni : SCRUM-38/TEST-11 avec huit étapes, SCRUM-35 avec onze Tests, SCRUM-39/Execution 3 annoncé avec TEST-11 à TEST-16, et SCRUM-40 à SCRUM-44 correspondant à TEST-12 à TEST-16. Ce sont des éléments hérités de l’état antérieur, pas une nouvelle vérification Jira dans cette session.
- La spécification Phase 3E décrit cinq scénarios à préparer, et la matrice de traçabilité couvre aussi le cas AC-11.3 déjà associé à TEST-11. Aucun résultat local n’est un résultat Xray.
- Les cinq dossiers Phase 2C explicitement reliés aux nouveaux scénarios ont chacun un manifeste local `Playwright : PASS`. Le sixième dossier cohérent avec le périmètre de cette phase est `ui-20261213T192644418Z-21076`, lié à AC-11.3 / SCRUM-11 / TEST-11 dans la matrice Phase 3E; son manifeste indique aussi PASS local. Cela identifie son scénario, mais pas son Test Run Xray cible.
- Douze dossiers existent au total sous PHASE-2C. Les six autres comprennent notamment des manifestes FAIL ou des scénarios de tentative distincts; ils ne sont pas sélectionnés comme les six preuves ciblées ci-dessus.
- Les preuves Phase 2C sont produites sur une base E2E temporaire isolée. Elles ne justifient aucun PASS Xray et aucune n’a été téléversée.

## Tests TEST-12 à TEST-16 — spécification locale des étapes

Les nombres et contenus ci-dessous sont ceux à structurer dans Xray, dérivés des spécifications Phase 3E. Ils n’ont pas été constatés dans Jira. La spécification source présente Action et Expected Result; la colonne Données ci-dessous explicite les préconditions ou données synthétiques disponibles sans inventer de valeur. Les champs q0/q1 restent des valeurs observées/choisies lors d’une vraie exécution isolée, pas des valeurs prédéfinies.

### SCRUM-40 / TEST-12 — Cash — cible SCRUM-14, AC-14.2

**Étapes prévues : 4.**

| # | Action | Données | Expected Result |
|---|---|---|---|
| 1 | Authentifier le client synthétique et ouvrir le checkout. | Client E2E synthétique authentifié; panier valide composé avec le seed dédié. | Le checkout affiche le récapitulatif de la commande. |
| 2 | Sélectionner explicitement Cash. | Mode de paiement Cash. | Cash est sélectionné; aucun champ carte n’est requis/affiché. |
| 3 | Soumettre la commande. | Commande synthétique du parcours E2E; aucun prestataire financier externe. | La commande est créée dans l’environnement isolé et confirmée par l’UI/API. |
| 4 | Lire les valeurs persistées dans les preuves de test autorisées. | Commande et paiement du parcours; artefacts de contrôle autorisés. | `orders.payment_method` et `payments.method` valent `cash`; état observé `pending`; aucun prestataire financier externe appelé. |

### SCRUM-41 / TEST-13 — Delivery — cible SCRUM-14, AC-14.3

**Étapes prévues : 5.**

| # | Action | Données | Expected Result |
|---|---|---|---|
| 1 | Authentifier le premier client et ouvrir le checkout. | Client synthétique avec adresse; panier valide. | Checkout disponible avec l’adresse synthétique. |
| 2 | Choisir Delivery et examiner total et frais. | Adresse du seed; panier de la preuve locale : 12,34 TND; frais archivés : 3,00 TND, propres à cette configuration. | Delivery sélectionné; frais conformes à la configuration E2E (3,00 TND dans la preuve archivée). |
| 3 | Soumettre la commande. | Client avec adresse; configuration E2E courante. | Commande créée avec le mode Delivery. |
| 4 | Vérifier le mode, l’adresse et les frais persistés. | Artefacts de contrôle autorisés; comparaison booléenne du snapshot d’adresse. | `order_type` vaut `delivery`; adresse conforme au seed synthétique; frais conformes à la configuration. |
| 5 | Avec le second client, choisir Delivery puis soumettre sans adresse. | Second client synthétique sans adresse; panier valide. | HTTP 400, message « Une adresse de livraison est requise »; aucune commande ni aucun paiement supplémentaire. |

### SCRUM-42 / TEST-14 — Pickup — cible SCRUM-14, AC-14.4

**Étapes prévues : 4.**

| # | Action | Données | Expected Result |
|---|---|---|---|
| 1 | Ouvrir le checkout du client synthétique. | Client E2E authentifié; panier valide; aucune adresse de livraison fournie. | Checkout accessible. |
| 2 | Sélectionner Pickup. | Mode Pickup. | Pickup sélectionné; aucune adresse de livraison exigée. |
| 3 | Soumettre la commande. | Panier synthétique valide; parcours E2E isolé. | Commande créée sans erreur d’adresse obligatoire. |
| 4 | Examiner la valeur persistée et le détail UI. | Commande créée dans ce parcours. | `order_type` vaut `pickup`; aucune adresse n’est requise; le détail affiche « Retrait au restaurant » et l’instruction observée. |

### SCRUM-43 / TEST-15 — Ajustement du stock administrateur — cible SCRUM-9, AC-09.1 et AC-09.2

**Étapes prévues : 5.**

| # | Action | Données | Expected Result |
|---|---|---|---|
| 1 | Ouvrir l’écran d’administration du stock et relever les valeurs. | Session admin synthétique; article du seed. | Colonnes Physique, Réservé et Disponible visibles pour l’article. |
| 2 | Lire le GET d’inventaire correspondant et comparer les valeurs. | Même article observé dans l’UI et l’API. | Les trois valeurs UI correspondent à la réponse API. |
| 3 | Capturer l’état initial avant mutation. | Quantité physique observée `q0`; réservé et disponible observés; valeurs à relever réellement. | État initial enregistré et cohérent avec l’API. |
| 4 | Modifier la quantité physique à `q1` dans l’interface admin et enregistrer. | `q1` choisi dans les limites du scénario isolé; ne pas substituer une valeur non relevée. | Modification acceptée; réponse contenant l’état recalculé. |
| 5 | Recharger les valeurs et le mouvement de stock. | Même article; état après mutation. | Physique = `q1`; réservé vérifié; disponible conforme au recalcul; mouvement `adjustment` présent. |

### SCRUM-44 / TEST-16 — Panier vide — cible SCRUM-13, AC-13.2

**Étapes prévues : 4.**

| # | Action | Données | Expected Result |
|---|---|---|---|
| 1 | Authentifier le client et charger le checkout avec un panier non vide. | Client synthétique authentifié; compte/article E2E. | Checkout rendu pour le client. |
| 2 | Vider le panier en gardant le checkout ouvert. | Article synthétique précédemment présent. | Le panier ne contient plus d’article. |
| 3 | Soumettre le checkout vide. | Panier vide. | Message visible exactement « Votre panier est vide » et réponse API HTTP 400. |
| 4 | Contrôler les commandes et paiements après le refus. | Enregistrements de la base E2E isolée après la soumission. | Aucune commande ni aucun paiement créé par cette soumission. |

## Vérifications et opérations Jira/Xray

| Élément demandé | État | Détail |
|---|---|---|
| Accès réel à Jira/Xray | **Bloqué** | Échec de la liaison native, aucun écran n’a été observé. |
| Présence de TEST-12 à TEST-16 dans SCRUM-35 | **En attente** | Les onze clés du plan ne peuvent pas être relevées; le total seul ne permet pas de conclure. |
| Étapes structurées Xray de TEST-12 à TEST-16 | **En attente** | Nombres attendus localement : 4, 5, 4, 5 et 4; aucune étape distante n’a été lue, enregistrée ou actualisée. |
| Liens Story des cinq Tests | **En attente** | Cibles prévues : TEST-12/13/14 → SCRUM-14; TEST-15 → SCRUM-9; TEST-16 → SCRUM-13. Présence distante inconnue; aucun lien créé. |
| Composition exacte de SCRUM-39 / Execution 3 | **En attente** | L’état antérieur l’annonce avec TEST-11 à TEST-16, mais aucune vérification Jira actuelle. Aucune composition modifiée. |
| Test Executions et Test Runs | **En attente** | Aucun Run individuel, résultat ou attachement ne peut être identifié depuis cette session; aucune nouvelle Execution créée. |
| Pièces jointes Xray téléversées et vérifiées | **Aucune** | Aucune pièce jointe n’a été téléversée. Aucun historique ou statut Xray n’a été modifié; aucun PASS Xray déclaré. |

## Correspondance locale des six preuves ciblées

| Scénario | Dossier Phase 2C | Test visé selon la traçabilité | Manifeste local | État Xray |
|---|---|---|---|---|
| Cash | `ui-20261213T192203078Z-2416` | TEST-12 | PASS | Run inconnu; non téléversé |
| Delivery | `ui-20261213T192401478Z-30412` | TEST-13 | PASS | Run inconnu; non téléversé |
| Pickup | `ui-20261213T192418684Z-32996` | TEST-14 | PASS | Run inconnu; non téléversé |
| Stock admin | `ui-20261213T192532847Z-14024` | TEST-15 | PASS | Run inconnu; non téléversé |
| Panier vide | `ui-20261213T192546169Z-38580` | TEST-16 | PASS | Run inconnu; non téléversé |
| Refus atomique multi-articles (AC-11.3) | `ui-20261213T192644418Z-21076` | TEST-11 / SCRUM-38 | PASS | Run inconnu; non téléversé |

Les FAIL locaux restent séparés des PASS. Aucun Test Run exact n’étant accessible, l’attachement demeure suspendu jusqu’à vérification du Test, du Run et de la concordance de portée.

## Décisions produit encore nécessaires

Selon `PHASE-3E/product-decisions-required.md`, deux arbitrages restent ouverts localement :

1. **TEST-01 lié à SCRUM-9 :** confirmer si le lien reste, ou indiquer la Story catalogue appropriée et les AC démontrés; confirmer séparément que le stock de SCRUM-9 exige bien les scénarios admin distincts.
2. **SCRUM-17 AC-17.3 :** définir les valeurs invalides du nom, les règles éventuelles de format téléphone, les contraintes d’adresse, les messages/codes d’erreur et le comportement attendu d’une mise à jour invalide. En attendant, AC-17.3 demeure partiel et aucun jeu négatif n’est inventé.

## Suite nécessaire après rétablissement de l’accès

Actualiser SCRUM-35 et relever les clés; ouvrir chacun des Tests existants, compléter les étapes structurées prévues et actualiser pour contrôler leur persistance; contrôler/créer uniquement les liens Story absents; examiner SCRUM-39 et ses Runs sans toucher à la composition par défaut; identifier l’Execution/Run exact de chaque preuve; joindre uniquement les artefacts concordants via l’interface officielle puis actualiser et vérifier les pièces jointes. Ne pas transformer un PASS local en résultat Xray sans exécution Xray réelle.
