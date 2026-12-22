# Phase 4L — audit des preuves persistantes TEST-11

Date de l’audit : 2026-12-14  
Méthode : lecture seule des fichiers de preuves. Aucune base SQLite n’a été ouverte; `sqlite-checks.json` a été lu comme JSON déjà exporté.

## Dossier identifié

Run PASS de TEST-11 :

`test-results/xray-evidence/TEST-11/ui-20261214T223647350Z-28384-53833ad78f363c0abc2e93ead7e2f07b/`

Le dossier porte un identifiant de run distinct. Deux autres dossiers TEST-11 du même jour contiennent des runs FAIL plus anciens; ils n’ont pas été confondus avec celui-ci.

## Présence et lisibilité

| Fichier | Résultat | Vérification |
|---|---|---|
| `screenshots/xray-screenshot-panier-multi-lignes-refuse-atomique.png` | PASS | Présent (633 886 octets) et ouvert comme image. Capture du catalogue avec les deux articles au panier et les notifications d’ajout. |
| `http-responses.json` | PASS | Présent (11 755 octets), JSON valide et lisible. Contient les appels du scénario, dont deux `POST /api/cart/lines` en 201, le `PATCH /api/admin/stock/items/2` en 200 et `POST /api/orders` en 409 avec le refus pour `Salade Verte E2E`. |
| `sqlite-checks.json` | PASS | Présent (862 octets), JSON valide et lisible. Les snapshots avant/après sont identiques : 0 commande, 0 paiement, aucune réservation, stock inchangé après l’ajustement administrateur, et aucun mouvement de commande/paiement ajouté. |
| `browser-diagnostics.json` | PASS | Présent (94 octets), JSON valide et lisible; aucune erreur de page, console, requête échouée ou réponse serveur en erreur n’y est consignée. |
| `run.json` | PASS | Présent (761 octets), JSON valide et lisible; scénario `TEST-11`, statut `PASS`, horodatage `2026-12-14T22:36:55.075Z`, un test `PHASE2C-AC-11.3` PASS sans erreur. Les trois indicateurs d’isolation, arrêt propre du serveur et suppression du répertoire temporaire sont `true`. |
| `evidence.md` | PASS | Présent (2 283 octets), lisible; résume le statut PASS, le test, les réponses HTTP, les snapshots et référence la capture attendue. |

## Cohérence avec le résultat PASS

Les artefacts concordent entre eux : `run.json` décrit un seul test réussi (`PHASE2C-AC-11.3`); les réponses HTTP montrent l’ajout des deux lignes, la mise à zéro du stock de l’article B, puis le refus HTTP 409 de la commande pour stock indisponible; `sqlite-checks.json` conserve des snapshots identiques avant/après la tentative de commande; `browser-diagnostics.json` ne rapporte aucune erreur navigateur. `evidence.md` reprend ces observations et la capture persistante existe.

L’audit confirme la présence et la cohérence des preuves enregistrées. Il ne constitue pas une nouvelle exécution du test ni une vérification indépendante des données de la base sous-jacente.

## Fichiers candidats à joindre à l’exécution Xray SCRUM-39 / TEST-11

Tous les éléments ci-dessous sont présents dans le dossier du run indiqué et peuvent être joints comme artefacts locaux :

- `screenshots/xray-screenshot-panier-multi-lignes-refuse-atomique.png` — capture visuelle.
- `evidence.md` — synthèse lisible du run et des observations.
- `run.json` — identité du scénario, statut PASS, date et état d’isolation/arrêt/nettoyage.
- `http-responses.json` — échanges API pertinents, dont le refus 409.
- `sqlite-checks.json` — snapshots structurés avant/après permettant d’étayer l’atomicité.
- `browser-diagnostics.json` — état des diagnostics navigateur.

Ces fichiers n’ont pas été téléversés et aucun résultat Jira/Xray n’a été modifié.

## Conclusion

**EVIDENCE VERIFIED**

Les six fichiers demandés sont présents et lisibles dans le dossier exact du run PASS daté du 14 décembre 2026. Aucun test, serveur ou scénario n’a été lancé pendant cet audit; aucune base SQLite n’a été ouverte ou modifiée.
