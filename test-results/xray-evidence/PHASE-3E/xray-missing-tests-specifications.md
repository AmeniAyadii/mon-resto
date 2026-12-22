# Spécifications des Tests Xray à préparer — Phase 3E

**Statut :** spécifications locales seulement. Aucun Test Jira n'a été créé, modifié ni exécuté par ce document. Les six PASS cités ci-dessous sont des résultats locaux Phase 2C sur base E2E temporaire isolée, pas des résultats Xray.

## Décision de réutilisation

La Phase 3D a vérifié que les Tests existants ne démontrent pas précisément les cinq scénarios ci-dessous. TEST-05 décrit une commande payée sans assertion Cash/Delivery/Pickup; TEST-06 concerne un paiement carte refusé; TEST-01/02 couvrent le catalogue et l'indisponibilité côté client; TEST-03 couvre les modifications du panier. Les cinq scénarios ont donc chacun une spécification distincte. AC-11.3 reste dans SCRUM-38 existant : aucun doublon n'est proposé. Les Test Runs cibles ne sont pas vérifiables et restent à identifier avant tout téléversement.

## X3E-01 — Paiement Cash

- **Story :** SCRUM-14 — choix du mode de paiement et de livraison.
- **Critère :** le client peut choisir le paiement en espèces et ce choix est enregistré avec la commande.
- **Objectif :** démontrer la sélection explicite de Cash et la persistance concordante de la méthode de paiement.
- **Préconditions :** application E2E sur base temporaire isolée; client synthétique authentifié; panier synthétique valide; aucun prestataire financier externe.
- **Données synthétiques :** compte client E2E et article/quantité du seed dédié; ne pas recopier de donnée personnelle.
- **Étapes Xray (Action / Expected Result) :**

| # | Action | Expected Result |
|---|---|---|
| 1 | Authentifier le client synthétique et ouvrir le checkout avec le panier valide. | Le checkout affiche le récapitulatif de la commande. |
| 2 | Sélectionner explicitement l'option Cash. | L'option Cash est sélectionnée; aucun champ de carte n'est requis/affiché pour ce mode. |
| 3 | Soumettre la commande. | La commande est créée dans l'environnement isolé et la réponse UI/API confirme sa création. |
| 4 | Lire les valeurs persistées de la commande et du paiement dans les preuves de test autorisées. | `orders.payment_method` et `payments.method` valent `cash`; l'état de paiement observé est `pending`. Aucun prestataire financier externe n'est appelé. |

- **Résultat final attendu :** choix Cash enregistré de façon concordante sur commande et paiement; état `pending` tel qu'observé dans l'exécution Phase 2C.
- **Preuve locale correspondante :** `../PHASE-2C/ui-20261213T192203078Z-2416/` (`evidence.md`, HTTP, SQLite, diagnostic navigateur, capture).
- **Limite :** préparé, non créé dans Jira et non exécuté dans Xray.

## X3E-02 — Livraison avec adresse et frais

- **Story :** SCRUM-14.
- **Critère :** le client peut choisir Delivery; le mode et l'adresse sont enregistrés. La preuve locale vérifie aussi les frais et le refus lorsque l'adresse obligatoire est absente.
- **Objectif :** vérifier la sélection, les données persistées, les frais selon la configuration E2E et la validation d'adresse.
- **Préconditions :** base temporaire isolée; client synthétique avec adresse; second client synthétique sans adresse; panier valide; configuration de frais E2E connue via fixtures, sans utiliser de base réelle.
- **Données synthétiques :** adresse synthétique définie dans le seed; panier de la preuve locale (total 12,34 TND); frais constatés 3,00 TND pour cette configuration seulement.
- **Étapes Xray (Action / Expected Result) :**

| # | Action | Expected Result |
|---|---|---|
| 1 | Authentifier le premier client et ouvrir le checkout avec un panier valide. | Le checkout est disponible avec l'adresse synthétique. |
| 2 | Choisir explicitement Delivery et examiner le total/frais affichés. | Delivery est sélectionné; les frais sont calculés conformément à la configuration E2E (3,00 TND dans le scénario archivé). |
| 3 | Soumettre la commande. | La commande est créée avec le mode Delivery. |
| 4 | Vérifier le mode, l'adresse et les frais persistés dans les artefacts de contrôle. | `order_type` vaut `delivery`; l'adresse persistée correspond à l'adresse synthétique (comparaison booléenne dans le snapshot); frais conformes à la configuration. |
| 5 | Avec le second client sans adresse, sélectionner Delivery puis tenter la soumission. | Refus HTTP 400 avec « Une adresse de livraison est requise »; aucune commande ni aucun paiement supplémentaire n'est créé. |

- **Résultat final attendu :** livraison et adresse synthétique persistées avec frais conformes; absence d'adresse refusée sans création partielle.
- **Preuve locale correspondante :** `../PHASE-2C/ui-20261213T192401478Z-30412/`.
- **Limite :** le montant 3,00 TND est spécifique à la configuration synthétique archivée, pas une règle générale; préparé, non créé/exécuté dans Jira.

## X3E-03 — Retrait sur place

- **Story :** SCRUM-14.
- **Critère :** le client peut choisir le retrait sur place et ce mode est enregistré; une adresse de livraison n'est pas nécessaire.
- **Objectif :** démontrer la sélection Pickup, la persistance et le libellé dans le détail de commande.
- **Préconditions :** base E2E temporaire isolée; client synthétique authentifié; panier valide; aucune adresse de livraison requise.
- **Données synthétiques :** compte et article du seed E2E.
- **Étapes Xray (Action / Expected Result) :**

| # | Action | Expected Result |
|---|---|---|
| 1 | Ouvrir le checkout du client synthétique avec un panier valide et sans fournir d'adresse de livraison. | Le checkout est accessible. |
| 2 | Sélectionner explicitement Pickup. | Le mode Pickup est sélectionné et aucune adresse de livraison n'est demandée comme précondition. |
| 3 | Soumettre la commande. | La commande est créée sans erreur d'adresse obligatoire. |
| 4 | Examiner la valeur persistée et le détail UI de la commande. | `order_type` vaut `pickup`, aucune adresse de livraison n'est persistée comme requise, et le détail indique « Retrait au restaurant » avec l'instruction de retrait observée. |

- **Résultat final attendu :** commande retrait persistée et affichée comme retrait, sans adresse de livraison obligatoire.
- **Preuve locale correspondante :** `../PHASE-2C/ui-20261213T192418684Z-32996/`.
- **Limite :** préparé, non créé/exécuté dans Jira.

## X3E-04 — Consultation et ajustement du stock administrateur

- **Story :** SCRUM-9 — consulter et gérer les quantités en stock.
- **Critères :** afficher le stock physique, réservé et disponible; permettre à l'administrateur de modifier la quantité physique et actualiser le disponible.
- **Objectif :** prouver les trois valeurs de stock côté administration, leur concordance avec l'API et la persistance d'un ajustement avec mouvement.
- **Préconditions :** base E2E temporaire isolée; session administrateur synthétique; article du seed; état initial capturé avant modification.
- **Données synthétiques :** article d'inventaire du seed; quantité initiale `q0` et quantité demandée `q1` choisie dans les limites du scénario isolé. Ne pas substituer des valeurs non relevées aux snapshots.
- **Étapes Xray (Action / Expected Result) :**

| # | Action | Expected Result |
|---|---|---|
| 1 | Ouvrir l'écran d'administration du stock et relever les colonnes/valeurs. | Les colonnes Physique, Réservé et Disponible sont visibles pour l'article. |
| 2 | Lire la réponse GET d'inventaire correspondante et comparer les valeurs affichées. | Les trois valeurs de l'interface correspondent à la réponse API pour l'article observé. |
| 3 | Capturer l'état initial `q0`, la quantité réservée et la disponibilité. | L'état initial est enregistré avant toute mutation et les valeurs sont cohérentes avec l'API. |
| 4 | Modifier la quantité physique à `q1` via l'interface admin et enregistrer. | La modification est acceptée par l'interface/API; la réponse contient l'état recalculé. |
| 5 | Recharger/relire les valeurs et le mouvement de stock. | La quantité physique vaut `q1`; réservé est vérifié; disponible correspond au recalcul retourné; un mouvement de type `adjustment` est présent. |

- **Résultat final attendu :** affichage concordant des trois colonnes et ajustement admin persistant avec mouvement d'ajustement; comparer les quantités réellement observées, sans présumer leur valeur.
- **Preuve locale correspondante :** `../PHASE-2C/ui-20261213T192532847Z-14024/`.
- **Limite :** préparé, non créé/exécuté dans Jira. TEST-01/02 ne sont pas réutilisables pour ce scénario d'administration.

## X3E-05 — Refus du checkout avec panier vide

- **Story :** SCRUM-13 — passer une commande à partir du panier.
- **Critère :** si le panier est vide, la commande est refusée et un message est affiché.
- **Objectif :** vérifier le refus visible et l'absence d'ordre/paiement créé.
- **Préconditions :** base E2E isolée; client synthétique authentifié; checkout chargé avec panier synthétique avant de le vider, comme dans le parcours testé.
- **Données synthétiques :** compte et article E2E, supprimé du panier avant la soumission.
- **Étapes Xray (Action / Expected Result) :**

| # | Action | Expected Result |
|---|---|---|
| 1 | Authentifier le client et charger le checkout avec un panier synthétique non vide. | Le checkout est rendu pour le client. |
| 2 | Vider le panier tout en conservant le checkout ouvert. | Le panier ne contient plus d'article. |
| 3 | Soumettre le checkout vide. | Le message visible est exactement « Votre panier est vide » et la réponse API observée est HTTP 400. |
| 4 | Contrôler les enregistrements de commande et de paiement après le refus. | Aucune commande ni aucun paiement n'a été créé par cette soumission. |

- **Résultat final attendu :** checkout vide refusé avec le message attendu, sans commande/paiement.
- **Preuve locale correspondante :** `../PHASE-2C/ui-20261213T192546169Z-38580/`.
- **Limite :** préparé, non créé/exécuté dans Jira. TEST-03 ne couvre pas la soumission vide.
