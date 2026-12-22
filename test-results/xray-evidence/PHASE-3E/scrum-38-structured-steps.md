# SCRUM-38 — étapes structurées proposées

**Story cible :** SCRUM-11. **Critère :** AC-11.3, refus atomique d'une commande multi-articles dès qu'une ligne dépasse le stock disponible.

Ce fichier est un support local Action / Expected Result. La Phase 3D a vu dans Jira la description de SCRUM-38 et a constaté après actualisation « Aucune étape n'est définie ». Le contenu ci-dessous n'est donc pas enregistré dans Xray, et SCRUM-38 n'a ni run ni résultat visible. Ne pas lui attribuer PASS.

**Préconditions locales à appliquer au run :** base E2E temporaire isolée; client synthétique authentifié; articles A et B distincts; A disponible; B insuffisant; snapshots de référence avant soumission. Utiliser les fixtures dédiées, sans toucher aux bases projet.

| # | Action | Expected Result |
|---|---|---|
| 1 | Dans l'environnement E2E isolé, préparer deux articles distincts. Configurer A avec un stock disponible suffisant pour la quantité demandée et B avec un stock disponible insuffisant. Capturer l'état initial des commandes, paiements, stocks, réservations et mouvements. | Les deux articles existent; A est disponible pour sa quantité; B ne l'est pas; les snapshots « avant » sont conservés et aucune donnée réelle n'est utilisée. |
| 2 | Authentifier un client synthétique. | La session client est authentifiée et associée au seed isolé. |
| 3 | Ajouter A et B au panier avec les quantités prévues. | Le panier contient exactement les deux lignes distinctes prévues. |
| 4 | Vérifier la disponibilité des deux lignes avant soumission. | A est indiqué comme disponible; B dépasse le stock disponible. |
| 5 | Soumettre la commande multi-articles une seule fois. | La requête de commande est envoyée pour les deux lignes comme une seule commande. |
| 6 | Examiner le statut HTTP et le message de refus renvoyés. | La requête est refusée avec HTTP 409 et un message identifiant le stock insuffisant de B, conforme à la réponse observée dans la preuve locale. |
| 7 | Contrôler les commandes, paiements, réservations, mouvements et quantités de stock après le refus. | Aucune commande ni paiement n'est créé; aucune réservation, aucun mouvement ni aucune consommation partielle n'apparaît; aucune quantité n'est modifiée par la tentative. |
| 8 | Comparer les snapshots SQLite avant et après la tentative. | Les états pertinents avant/après sont identiques pour les commandes, paiements, réservations, mouvements et stocks; la commande entière a été refusée de façon atomique. |

**Résultat final attendu :** refus HTTP 409 du panier entier en présence d'une ligne insuffisante; zéro effet partiel sur commande, paiement ou stock.

**Preuve locale correspondante :** `../PHASE-2C/ui-20261213T192644418Z-21076/`. Le PASS rapporté dans ce dossier est local et ne constitue pas un résultat de Test Run Xray.
