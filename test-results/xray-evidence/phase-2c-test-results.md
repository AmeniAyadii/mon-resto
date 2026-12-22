# Phase 2C — Complément des preuves de test Xray

**Projet :** Mon-Resto  
**Date :** 13 décembre 2026  
**Périmètre :** scénarios ciblés exécutés uniquement sur les bases E2E temporaires créées par `test/e2e/run-isolated.js`. Aucune base métier, aucun fichier `.env`, code métier, statut Xray ou lien Jira n’a été modifié.

## Résumé

Six scénarios Playwright ciblés sont PASS dans leurs exécutions finales. Les preuves HTTP, snapshots SQLite en lecture seule, diagnostics navigateur et captures correspondantes sont archivés dans des sous-dossiers horodatés `PHASE-2C/`. Les scénarios précédemment démontrés TEST-04 et TEST-05 n’ont pas été relancés. Les échecs intermédiaires de mise au point sont conservés dans leurs dossiers d’exécution distincts et ne sont pas présentés comme des résultats finaux.

| Critère | Résultat final du complément | Ce qui est démontré |
|---|---|---|
| SCRUM-11 AC-11.3 | **PASS — preuve ciblée** | Panier à deux articles confirmé; A disponible et B à stock nul; POST commande refusé HTTP 409 avec nom de B; commandes, paiements, réservations, mouvements et stocks identiques avant/après l’échec. |
| SCRUM-14 AC-14.2 | **PASS — preuve ciblée** | Radio Cash explicitement sélectionné; commande et paiement persistés avec méthode `cash`, état `pending`; champs carte masqués; aucun prestataire financier appelé. |
| SCRUM-14 AC-14.3 | **PASS — preuve ciblée** | Livraison explicitement sélectionnée; adresse synthétique vérifiée contre la valeur persistée; frais de livraison conformes à la configuration synthétique (3,00 TND pour le panier de 12,34 TND); un second client sans adresse reçoit HTTP 400 « Une adresse de livraison est requise », sans nouvel ordre/paiement. |
| SCRUM-14 AC-14.4 | **PASS — preuve ciblée** | Pickup explicitement sélectionné; commande persistée avec `order_type='pickup'` et sans adresse; détail affichant « Retrait au restaurant » et l’instruction de retrait. |
| SCRUM-9 AC-09.1 | **PASS — preuve ciblée** | Les en-têtes et valeurs UI Physique/Réservé/Disponible sont comparés à la réponse GET admin. |
| SCRUM-9 AC-09.2 | **PASS — preuve ciblée** | Valeurs avant/après vérifiées; quantité modifiée par l’interface admin; réponse PATCH vérifie le recalcul `available`; ligne de mouvement `adjustment` vérifiée en SQLite et affichée dans l’UI. |
| SCRUM-13 AC-13.2 | **PASS — preuve ciblée** | Client synthétique connecté; checkout chargé puis panier vidé; soumission affiche exactement « Votre panier est vide », HTTP 400, aucun ordre/paiement créé. |
| SCRUM-17 AC-17.3 | **PARTIEL — aucune règle ajoutée** | Les validations existantes sont examinées ci-dessous; les valeurs métier considérées invalides restent à définir par le responsable produit. |

Ces résultats démontrent les critères ci-dessus dans les scénarios isolés archivés; ils ne modifient pas la matrice existante ni leur état dans Jira/Xray. Une mise à jour documentaire de la couverture Xray reste à faire après examen/acceptation des pièces. Aucun lien principal Story/Test ni résultat Jira n’a été modifié.

## Scénarios réutilisés et nouveaux

### Réutilisés sans réexécution

- **TEST-04** : sa preuve existante conserve son périmètre de refus de stock insuffisant sur une ligne. Elle ne démontre pas le cas multi-articles négatif AC-11.3, d’où le scénario ciblé séparé.
- **TEST-05** : sa preuve PASS historique est conservée; elle ne contient pas l’assertion ciblée de persistance des méthodes Cash/Delivery/Pickup demandée ici.
- Les helpers d’isolation et de preuve de `test/e2e/fixtures/isolated-app.js`, le catalogue synthétique `TEST_CATALOG` et le runner `run-isolated.js` ont été réutilisés. Aucune campagne complète ni suite backend n’a été lancée.

### Nouveaux scénarios ciblés

Le fichier [phase-2c.spec.js](../../test/e2e/phase-2c.spec.js) contient six tests autonomes. Le runner sélectionne un seul scénario avec `--grep` à chaque invocation; chaque invocation initialise un seed neuf.

1. **AC-11.3** — Deux lignes distinctes sont ajoutées au panier; un compte admin synthétique met ensuite le stock de B à zéro. Après le POST à `/api/orders`, le test vérifie le statut et le message 409, l’absence d’ordre/paiement/réservation nouvelle, et l’égalité des snapshots avant/après pour les mouvements et stocks.
2. **AC-14.2** — Le checkout sélectionne explicitement Cash; le test contrôle l’absence de champs carte, la création et les deux colonnes de méthode/statut persistées.
3. **AC-14.3** — Le checkout sélectionne Delivery, vérifie l’adresse et les frais, puis contrôle l’adresse réellement persistée par une comparaison booléenne. Un second compte sans adresse essaie la route de commande et reçoit le refus 400 attendu.
4. **AC-14.4** — Pickup est sélectionné explicitement; le test vérifie l’absence d’obligation d’adresse, la valeur persistée et le détail UI.
5. **AC-09.1/09.2** — L’administrateur consulte le tableau et ses valeurs comparées à l’API; il ajuste ensuite le stock depuis l’interface et le test vérifie le nouvel état et le mouvement d’ajustement.
6. **AC-13.2** — Un client synthétique charge le checkout avec un panier non vide, le vide, puis soumet le formulaire déjà ouvert. Cela exerce le message UI du chemin réel de commande vide sans modifier la fonctionnalité métier.

L’ajout du compte administrateur au seed s’applique exclusivement à `scenario === 'PHASE-2C'`, donc à la DB temporaire isolée. Il n’ajoute aucun compte à une base de projet.

## Commandes et résultats réels

Les vérifications syntaxiques ont réussi :

```powershell
node --check test/e2e/phase-2c.spec.js
node --check test/e2e/run-isolated.js
node --check test/e2e/fixtures/test-data.js
```

Chacune des commandes ci-dessous a été exécutée séparément avec la collecte d’évidence activée (`E2E_COLLECT_XRAY_EVIDENCE=1`). Toutes ont affiché `isolationVerified: true`, l’arrêt propre du serveur et la suppression de leur répertoire temporaire.

| Commande Playwright ciblée | Résultat final | Dossier de preuves final |
|---|---|---|
| `node test/e2e/run-isolated.js --grep PHASE2C-AC-11.3` | **1 passé** | [`ui-20261213T192644418Z-21076`](PHASE-2C/ui-20261213T192644418Z-21076/evidence.md) |
| `node test/e2e/run-isolated.js --grep PHASE2C-AC-14.2` | **1 passé** | [`ui-20261213T192203078Z-2416`](PHASE-2C/ui-20261213T192203078Z-2416/evidence.md) |
| `node test/e2e/run-isolated.js --grep PHASE2C-AC-14.3` | **1 passé** | [`ui-20261213T192401478Z-30412`](PHASE-2C/ui-20261213T192401478Z-30412/evidence.md) |
| `node test/e2e/run-isolated.js --grep PHASE2C-AC-14.4` | **1 passé** | [`ui-20261213T192418684Z-32996`](PHASE-2C/ui-20261213T192418684Z-32996/evidence.md) |
| `node test/e2e/run-isolated.js --grep PHASE2C-AC-09.1-09.2` | **1 passé** | [`ui-20261213T192532847Z-14024`](PHASE-2C/ui-20261213T192532847Z-14024/evidence.md) |
| `node test/e2e/run-isolated.js --grep PHASE2C-AC-13.2` | **1 passé** | [`ui-20261213T192546169Z-38580`](PHASE-2C/ui-20261213T192546169Z-38580/evidence.md) |

Chaque dossier final contient `run.json`, `http-responses.json`, `sqlite-checks.json`, `browser-diagnostics.json`, une capture ciblée, et `evidence.md`. Les adresses personnelles ne sont pas recopiées dans les preuves : pour AC-14.3, le snapshot contient le booléen `addressMatchesSynthetic` issu de la comparaison de la valeur SQLite avec la chaîne synthétique attendue.

### Essais de mise au point conservés

Des exécutions ciblées intermédiaires ont échoué sur des assertions/sélecteurs du test, non sur un défaut métier : sélection stricte du toast dupliqué (AC-11.3), sélection Cash omise puis tentative de réinscription dans une même session et comparaison de casse du message (AC-14.3), puis lecture de valeur dans une cellule/input admin (AC-09.1/09.2). Les commandes ont été corrigées et les scénarios concernés relancés isolément jusqu’au résultat PASS final. Tous les essais lancés après activation de la collecte restent dans leurs sous-dossiers séparés `PHASE-2C/`; aucun dossier antérieur n’a été remplacé. Le tout premier essai AC-11.3 avait été exécuté sans l’option de collecte et n’a donc pas produit de dossier d’évidence. Ces essais ne sont pas comptabilisés comme critères démontrés.

## AC-17.3 — validation de profil à faire confirmer

Les règles vues dans l’audit technique sont : nom obligatoire, chaîne de 2 à 80 caractères; téléphone optionnel, chaîne jusqu’à 30 caractères; adresse optionnelle, chaîne jusqu’à 200 caractères; valeurs nulles ou vides acceptées par `optString` comme absence. Aucune règle de format de numéro ou d’adresse n’est actuellement établie par le code et aucun scénario de valeur invalide n’a été exécuté dans cette phase.

À confirmer avec le responsable produit avant d’écrire un test de validation :

- les caractères et espaces acceptés pour le nom, et si les espaces de bord comptent dans sa longueur;
- si le téléphone est libre ou soumis à une règle; le cas échéant, formats/pays, longueur et caractères autorisés;
- si l’adresse peut être vide/absente et, sinon, les contraintes attendues (longueur déjà codée, caractères ou structure);
- les messages de validation attendus et le comportement attendu lorsqu’un champ est invalide (mise à jour atomique du profil ou autres champs enregistrés).

**Aucune règle ne doit être ajoutée ni AC-17.3 promu à COUVERT** avant cette décision et des tests conformes à celle-ci.

## Recommandations Jira/Xray après revue humaine

Les artefacts locaux ne sont pas encore importés ni attachés à des Test Runs Jira. Après vérification manuelle des Story/Test correspondants :

- joindre les preuves finales AC-11.3 et AC-13.2 aux tests Xray adéquats; si aucun cas ne porte précisément le scénario multi-articles atomique, créer un Test dédié après confirmation de sa Story;
- compléter les étapes/Test Runs des scénarios de stock AC-09.1/09.2 et paiement/réception AC-14.2/14.3/14.4 avec les chemins de preuves finaux;
- conserver les résultats historiques PASS et ne changer aucun résultat Jira à partir de cette exécution locale seule; ne pas créer de Bug ni de retest obligatoire;
- laisser AC-17.3 partiel jusqu’à décision produit, puis définir les entrées et résultats attendus avant toute nouvelle exécution.

Ces actions sont proposées et n’ont pas été exécutées dans Jira/Xray.

## Problèmes et limites

- Le navigateur a signalé des requêtes externes de police/image bloquées par CSP/réseau. Aucun appel API de l’application n’a échoué au niveau réseau dans les runs finaux; les assertions ciblées ont réussi. Ce bruit est visible dans `browser-diagnostics.json`.
- Le paiement Cash est simulé par l’application, avec l’état `pending`; aucun prestataire financier externe n’est contacté.
- Les exécutions utilisent des fixtures synthétiques dédiées et des bases nouvellement créées par le runner. Les bases `data/mon-resto.db` et `data/mon-resto-test.db` sont rejetées par les gardes; elles n’ont pas été ouvertes ou utilisées.
- Jira/Xray n’a pas été modifié, conformément à la consigne. La matrice locale `traceability-matrix-acceptance-criteria.md` a été actualisée avec les sept preuves finales; AC-17.3 y reste partiel. Ces lignes de couverture ne sont pas encore enregistrées dans Jira/Xray.
- Les résultats de cette phase ne vérifient pas les exigences officielles complètes, la traçabilité Epic → Story → critères → Xray → Test Execution, ni les priorités des Stories. La partie 3 ne peut donc pas être déclarée terminée sur la seule base de ce complément.
