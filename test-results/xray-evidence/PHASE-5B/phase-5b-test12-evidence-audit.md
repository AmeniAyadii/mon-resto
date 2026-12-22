# Phase 5B — audit des preuves persistantes TEST-12

Date de vérification : 2026-12-15  
Méthode : lecture seule des preuves persistantes. Aucun test ni serveur n’a été lancé; aucune base SQLite n’a été ouverte. `sqlite-checks.json` a été lu comme fichier JSON exporté.

## Dossier exact du dernier run PASS

`test-results/xray-evidence/TEST-12/ui-20261214T231405355Z-18912-dfe3e1789e2d29d97d72556081d54d03/`

L’inventaire des dossiers TEST-12 et leurs `run.json` n’a trouvé qu’un run; celui-ci indique PASS et correspond au titre `PHASE2C-AC-14.2 — paiement Cash explicitement choisi et persisté`. Horodatage de collecte : `2026-12-14T23:14:20.004Z`.

## Vérification des six fichiers

| Fichier | Résultat | Justification |
|---|---|---|
| `screenshots/xray-screenshot-commande-paiement-cash.png` | PASS | Présent (107 675 octets), ouvert et visualisé. La capture montre le détail de commande, le paiement « À la réception » et le statut « À régler à la réception ». Elle contient aussi le numéro synthétique utilisé par le scénario, visible sur le détail; en tenir compte avant un partage plus large. |
| `http-responses.json` | PASS | Présent (11 896 octets), JSON valide et lisible. `POST /api/orders` a répondu HTTP 201. Son corps indique `payment_method: cash`, `payment_status: pending`; l’objet paiement porte également `method: cash`, `status: pending`. Les consultations ultérieures de la commande répondent HTTP 200. |
| `sqlite-checks.json` | PASS | Présent (230 octets), JSON valide et lisible. L’export en lecture seule contient la commande avec `payment_method: cash` et `payment_status: pending`, ainsi que le paiement avec `method: cash`, `status: pending` et le même montant de 1234 centimes. |
| `browser-diagnostics.json` | PASS | Présent (94 octets), JSON valide et lisible. `pageErrors`, `consoleErrors`, `failedRequests` et `serverResponses` sont des tableaux vides. |
| `run.json` | PASS | Présent (709 octets), JSON valide et lisible. `scenario` vaut `TEST-12`, `status` vaut `PASS`; un seul test AC-14.2 est PASS avec `errors: []`. `isolationVerified`, `serverGracefullyStopped` et `temporaryDirectoryRemoved` valent `true`. |
| `evidence.md` | PASS | Présent (1 785 octets) et lisible. Le résumé répète le statut PASS et les trois indicateurs; il liste POST `/api/orders` en 201, l’inspection SQLite exportée et le lien vers la capture attendue. |

## Cohérence

Les preuves s’accordent sur le résultat : le run et son unique test sont PASS; la création de commande a retourné 201; la réponse HTTP et l’export `sqlite-checks.json` confirment le paiement Cash `pending`; les diagnostics ne rapportent aucune erreur; la capture est lisible et affiche le paiement à la réception. Les états d’isolation, d’arrêt gracieux et de suppression du répertoire temporaire sont vrais dans `run.json` et repris dans `evidence.md`.

La capture présente le numéro synthétique défini dans le scénario alors qu’il est affiché en texte sur le détail de commande. Les fichiers sont cohérents avec ce test; ce constat est une réserve de diffusion de la capture, pas une preuve manquante. Aucun fichier n’a été retouché.

## Six fichiers disponibles

Dans le dossier exact ci-dessus, les six fichiers disponibles sont :

- `screenshots/xray-screenshot-commande-paiement-cash.png`
- `http-responses.json`
- `sqlite-checks.json`
- `browser-diagnostics.json`
- `run.json`
- `evidence.md`

## Conclusion

**EVIDENCE VERIFIED**

Les six preuves du dernier run PASS TEST-12 sont présentes, lisibles et cohérentes avec la création d’une commande Cash et la persistance attendue. Aucune base SQLite n’a été ouverte; aucun fichier source, résultat Jira/Xray ou preuve historique n’a été modifié.
