# Phase 4I — diagnostic de l’échec TEST-11

Date : 2026-12-14  
Portée : analyse statique du scénario, du rendu de carte, de son gestionnaire et des artefacts locaux du run échoué. Aucun test ni serveur n’a été lancé pour ce diagnostic.

## Résultat

La cause racine est identifiée : le scénario attend un bouton nommé « Ajouter au panier », alors que `dishCard()` produit pour une carte `.dish` un bouton dont le texte accessible est simplement « Ajouter ». Le bouton est présent et le produit `Pizza Soleil E2E` est rendu comme disponible. Playwright attend donc un nom qui n’existe pas dans cette carte et expire au clic de la ligne 28.

La capture d’écran conservée montre les trois cartes E2E; la carte Pizza est visible, marquée « Disponible », avec un bouton « Ajouter ». Le clic n’ayant pas abouti, le scénario n’a pas atteint ses assertions métier d’atomicité. Les métadonnées du runner indiquent séparément `isolationVerified: true`, `serverGracefullyStopped: true` et `temporaryDirectoryRemoved: true` : l’échec observé est une incompatibilité de sélecteur/texte, pas un indice d’échec d’isolation SQLite.

## Hypothèses vérifiées

| Hypothèse / contrôle | Résultat | Fichier/fonction | Justification |
|---|---|---|---|
| 1. Le sélecteur Playwright ne correspond pas au nom accessible du bouton de carte | PASS | `test/e2e/phase-2c.spec.js`, `addItem()` ligne 28 | Le locator demande `getByRole('button', { name: /Ajouter au panier/ })`. Le HTML généré pour `.dish` expose le nom accessible « Ajouter »; aucun texte « au panier » n’est inclus dans ce bouton. C’est la cause directe de l’attente expirée. |
| 2. Le HTML généré omet ou désactive le bouton | FAIL | `public/js/app.js`, `dishCard()` lignes 122–136 | Le bouton est bien généré pour `i.available` avec `data-act="add"` et un `<span>Ajouter</span>`. Le screenshot montre le bouton actif. Le libellé diffère seulement du texte recherché par le test. |
| 3. Le produit Pizza Soleil E2E n’est pas rendu | FAIL | `public/js/app.js`, `renderGrid()` lignes 499–511; artefact `screenshots/xray-screenshot-final-state.png` | La carte correspondante apparaît dans le screenshot avec le titre « Pizza Soleil E2E » et l’état « Disponible ». Le test a aussi passé l’assertion `expect(product).toBeVisible()` avant le clic. |
| 4. La fixture manque le produit ou le rend indisponible | FAIL | `test/e2e/fixtures/test-data.js`, `seedTestDatabase()` | Le seed insère `Pizza Soleil E2E` dans les données synthétiques avec `available=1`; le stock est initialisé à 20 pour ce produit dans le chemin PHASE-2C. La capture confirme sa disponibilité dans l’interface. |
| 5. Le mécanisme d’ajout au panier est absent de la carte | FAIL | `public/js/app.js`, `dishCard()` et `actions.add()` ligne 2843 | Le bouton porte `data-act="add"` et `data-item`. Le gestionnaire `add()` poste vers `/cart/lines?type=…`, actualise le panier et affiche « Ajouté au panier ». La recherche Playwright échoue avant de cliquer : le fonctionnement de ce mécanisme n’est donc pas exercé dans ce run. |
| 6. Différence entre l’interface actuelle et le scénario écrit | PASS | `public/js/app.js`, `dishCard()`; `test/e2e/phase-2c.spec.js`, `addItem()` | L’interface actuelle de la carte utilise « Ajouter »; le helper commun `addItem()` de la spec attend « Ajouter au panier ». L’interface contient par ailleurs un autre bouton favori dont le nom inclut « Ajouter aux favoris », mais il ne correspond pas au bouton d’ajout au panier. |
| 7. Artefacts du run et contexte d’erreur disponibles | PASS | `test-results/xray-evidence/TEST-11/ui-20261214T222856000Z-20052-1f47070b93b98e35255098eced52fdba/` | Le dossier de preuves existe encore avec `run.json`, `evidence.md`, `browser-diagnostics.json`, `http-responses.json`, `sqlite-checks.json` et la capture finale. Aucun `error-context.md` n’apparaît dans l’inventaire de ce dossier; il est donc indisponible dans les artefacts inspectés. `run.json` conserve le locator qui a expiré et confirme les états d’isolation/arrêt/nettoyage. |
| 8. Le scénario métier TEST-11 a échoué par assertion fonctionnelle après soumission | FAIL | `test/e2e/phase-2c.spec.js`, TEST `PHASE2C-AC-11.3` | La trace situe l’échec dans `addItem()` avant l’ajout des lignes au panier, avant le changement de stock et avant POST `/api/orders`. Les assertions de refus atomique n’ont pas été atteintes. |

## Artefacts examinés

- `run.json` : statut `FAIL`, timeout Playwright de 30 000 ms, locator en attente et ligne 28, plus indicateurs d’isolation, d’arrêt propre et de suppression du run temporaire.
- `evidence.md` : liste les réponses HTTP 200 du catalogue et l’inscription 201; aucune lecture SQLite du scénario n’a été enregistrée.
- `browser-diagnostics.json` : aucun `pageError`, `consoleError`, échec de requête ou réponse serveur en erreur conservé.
- `screenshots/xray-screenshot-final-state.png` : montre `Pizza Soleil E2E` visible/disponible et son bouton « Ajouter ».
- `error-context.md` : absent du dossier d’artefacts disponible.

## Correction minimale proposée — non appliquée

Aligner le helper `addItem()` dans `test/e2e/phase-2c.spec.js` sur le nom accessible réellement produit par la carte, par exemple remplacer le motif `/Ajouter au panier/` par `/^Ajouter$/`. Cette correction est ciblée et distingue le bouton de carte du bouton du menu (« Ajouter le menu ») et du favori (« Ajouter aux favoris »). Autre option, si le libellé long est le choix produit souhaité, serait de modifier le texte du bouton dans `dishCard()`; ce serait une modification de l’interface et n’est pas nécessaire pour corriger ce scénario. Aucun changement n’a été effectué.

## Conclusion

**ROOT CAUSE IDENTIFIED**

Cause : discordance entre le nom accessible du bouton de carte (« Ajouter ») et le nom recherché par le scénario (« Ajouter au panier »). Cette conclusion explique le timeout du clic; elle ne valide ni le résultat métier TEST-11 ni une exécution future réussie.

Confirmation : aucune exécution de test ou Playwright, aucun serveur, seed, migration ou accès à une base SQLite n’a été effectué pendant cette phase. Aucun fichier source ni résultat Jira/Xray n’a été modifié.
