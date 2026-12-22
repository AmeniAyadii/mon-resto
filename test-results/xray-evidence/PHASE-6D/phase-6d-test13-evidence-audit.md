# Phase 6D — audit des preuves persistantes TEST-13

Date de vérification : 2026-12-15  
Méthode : lecture seule des artefacts persistants. Aucun test, serveur, seed ou migration n’a été lancé; aucune base SQLite n’a été ouverte. `sqlite-checks.json` a été lu uniquement comme export JSON.

## Run PASS identifié

Le dernier run PASS trouvé sous `test-results/xray-evidence/TEST-13/` est :

`test-results/xray-evidence/TEST-13/ui-20261214T234818582Z-17196-e7947e731141d44580926c7b6911863b/`

Son `run.json` indique `scenario: TEST-13`, `status: PASS`, collecte UTC `2026-12-14T23:48:37.482Z`, et un seul test PASS : `PHASE2C-AC-14.3 — livraison persistée, frais et adresse obligatoire`. Les indicateurs d’isolation, d’arrêt gracieux et de suppression du répertoire temporaire valent tous `true`.

## Présence et lisibilité des six fichiers

| Fichier | État | Vérification |
|---|---|---|
| `screenshots/xray-screenshot-commande-livraison-adresse-frais.png` | PASS | Présent (105 429 octets), ouvert et examiné. La capture montre une commande en livraison, l’adresse synthétique sur le détail, les frais de 3,00 TND, ainsi que le paiement « À la réception » / « À régler à la réception ». |
| `http-responses.json` | PASS | Présent (14 956 octets), JSON valide et lisible. Le premier `POST /api/orders` répond 201 et confirme `order_type: delivery`, `delivery_fee: 300`, `payment_method: cash`, `payment_status: pending`; le paiement imbriqué est cash/pending pour 1534 centimes. Le second `POST /api/orders`, sans adresse, répond 400 avec `Une adresse de livraison est requise`. |
| `sqlite-checks.json` | PASS | Présent (354 octets), JSON valide et lisible. Le snapshot confirme `order_type: delivery`, frais 300, Cash/pending, total de 1534; la ligne `payments` est cash/pending pour 1534, égal au total. Le second snapshot indique une commande et un paiement seulement après le refus sans adresse. |
| `browser-diagnostics.json` | PASS | Présent (94 octets), JSON valide et lisible. `pageErrors`, `consoleErrors`, `failedRequests` et `serverResponses` sont vides. |
| `run.json` | PASS | Présent (755 octets), JSON valide et lisible. TEST-13 et le test AC-14.3 sont PASS, avec `errors: []`; les trois indicateurs d’isolation/arrêt/nettoyage sont vrais. |
| `evidence.md` | PASS | Présent (2 260 octets) et lisible. Il récapitule le PASS, l’isolation, l’arrêt, la suppression temporaire, les réponses 201/400, l’export SQLite et la capture. |

## Cohérence et limites de conservation

Les éléments persistants concordent sur la commande et son paiement : HTTP 201, livraison, frais de 300, Cash/pending et montant 1534; le snapshot SQLite exporté confirme les mêmes valeurs dans `orders` et `payments`. Le snapshot final à un seul enregistrement de chaque type concorde avec le refus HTTP 400 du client sans adresse. Aucun diagnostic navigateur en erreur n’est enregistré.

Le mécanisme de filtrage des preuves retire la propriété d’adresse des exports JSON. L’adresse synthétique exacte est néanmoins visible dans la capture ouverte et examinée; elle n’est pas présentée comme une donnée issue des JSON. La capture affiche aussi les coordonnées synthétiques du scénario sur le détail de commande; en tenir compte avant un partage plus large. Aucun artefact n’a été modifié.

## Six fichiers disponibles

Tous les fichiers demandés sont présents dans le dossier PASS indiqué :

- `screenshots/xray-screenshot-commande-livraison-adresse-frais.png`
- `http-responses.json`
- `sqlite-checks.json`
- `browser-diagnostics.json`
- `run.json`
- `evidence.md`

## Conclusion

**EVIDENCE VERIFIED**

Les six fichiers du dernier run PASS sont présents, lisibles et cohérents avec les critères examinés. L’adresse est étayée par la capture visuelle; les exports JSON l’omettent par filtrage. L’audit n’a pas ouvert de base SQLite ni modifié de code, d’artefact historique ou de résultat Jira/Xray.
