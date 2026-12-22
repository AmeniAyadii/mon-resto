# Phase 4G — corrections de sécurité TEST-11

Date : 2026-12-14  
Portée des modifications : `public/index.html` et `test/e2e/run-isolated.js` uniquement.

## Corrections effectuées

- Retrait des deux preconnects et de la feuille Google Fonts de `public/index.html`. Les styles déjà chargés définissent une pile système pour le texte (`Avenir Next`, `Segoe UI`, `system-ui`, etc.) et une pile serif locale (`Georgia`, `Times New Roman`). Aucun nouveau paquet ou service externe n’est ajouté.
- Remplacement du répertoire de preuves direct/partagé par un dossier de run portant un identifiant aléatoire de 128 bits, créé exclusivement sous `test-results/xray-evidence/<scénario>/`. La hiérarchie parente peut être réutilisée si elle existe, mais chaque composant est vérifié contre les liens symboliques et le chemin canonique.
- Validation de la destination avant copie : le scénario doit appartenir à la liste locale autorisée, le dossier doit être celui créé et enregistré par le run courant, et son parent canonique doit être exactement le dossier du scénario. Les destinations qui existent déjà ou dont le chemin a changé provoquent une erreur explicite.
- Copie des pièces jointes limitée aux noms autorisés, aux sources régulières sous le runDir courant et aux destinations sous le dossier de preuves du scénario. Les captures, JSON, `run.json` et `evidence.md` sont créés avec `wx`; aucun fichier existant n’est remplacé.
- Écriture de `run.json` et `evidence.md` déplacée après l’arrêt/clean-up du run temporaire. Ces deux fichiers sont créés une seule fois avec l’état final; l’ancien mécanisme de réécriture après création a été retiré.
- Sécurisation de `E2E_CAMPAIGN_DIR` : le répertoire doit être existant, canonique et sans lien symbolique sous `test-results/campaigns`. Les artefacts d’échec, quand cette option est activée, sont déposés dans un nouveau sous-dossier exclusif nommé avec le runDir; les fichiers sont créés avec `wx`. Aucun répertoire de campagne n’est supprimé par le runner.
- Le nettoyage continue de supprimer uniquement le runDir temporaire dont le chemin canonique a été capturé et validé; aucune preuve historique n’est supprimée.

## Contrôles statiques

| Contrôle | Résultat | Justification |
|---|---|---|
| Liens Google Fonts supprimés | PASS | `public/index.html` ne contient plus de preconnect ou stylesheet Google Fonts. Les polices de repli système/serif sont déjà spécifiées dans les CSS du projet. |
| Ressources externes actives sur le parcours TEST-11 | PASS | La page catalogue utilisée par TEST-11 rend un `.carte-hero` avec `/images/hero-carte-burger.jpg`. Les trois produits de fixture utilisent une image data URI, une ressource locale manquante, ou aucune image; leurs noms ne correspondent pas aux entrées Unsplash de repli dans `app.js`. La règle `.orders-hero-photo` n’est pas utilisée par ce parcours; les anciennes règles `.hero` avec URL distante ne ciblent pas le markup courant. La zone `.auth-side` de l’inscription est remplacée par un fond CSS local dans les règles plus tardives. |
| Aucune URL externe directe dans la page HTML | PASS | Le scan statique de `public/index.html` ne trouve plus d’URL réseau; le `http://` restant est le namespace XML de l’icône SVG incluse comme `data:image`, pas une ressource téléchargée. Les liens de styles/scripts pointent vers des chemins locaux. |
| Dossiers de preuves de run créés exclusivement | PASS | `evidenceDirectory()` valide le scénario et la racine canonique; `mkdirExclusive()` crée le dossier `ui-…` et `screenshots` sans mode récursif. Une collision `EEXIST` déclenche une erreur. |
| Liens symboliques refusés dans les chemins de preuves | PASS | `assertNoSymlinkComponents()` inspecte chaque composant avec `lstat`, refuse les liens et vérifie `realpath` avant toute écriture. Cette validation est répétée lors de la copie et du résumé. |
| Destination canonique confinée au scénario autorisé | PASS | `assertOwnedEvidenceDirectory()` vérifie l’enregistrement du dossier créé par le run, le scénario, le parent direct et le chemin canonique sous `test-results/xray-evidence/<scénario>`. |
| Aucun écrasement de capture ou résumé | PASS | `writeExclusiveFile()` vérifie la destination et ouvre avec `flag: 'wx'`. Toute cible préexistante provoque une erreur explicite. `run.json` et `evidence.md` ne sont plus modifiés après leur création. |
| Copie des sources d’attachement confinée au run courant | PASS | Les chemins d’attachement doivent être sous le runDir canonique, sans composant symbolique, et désigner des fichiers réguliers. Seuls les noms d’attachements attendus sont exportés. |
| `E2E_CAMPAIGN_DIR` confiné et non destructif | PASS | `campaignDirectory()` refuse toute destination hors de `test-results/campaigns`, tout chemin non canonique et tout lien. `copyFailedArtifacts()` crée un sous-dossier propre au run et utilise des écritures exclusives; il ne supprime pas de dossier campagne. |
| Nettoyage limité au run temporaire possédé | PASS | `removeOwnedRunDirectory()` reste la seule suppression récursive; elle exige le chemin capturé, le parent temp direct, le préfixe du runner et l’absence de lien symbolique. Les dossiers de preuves et de campagne ne sont pas nettoyés. |
| Syntaxe JavaScript du runner | PASS | `node --check test/e2e/run-isolated.js` s’est terminé sans erreur. Aucune autre commande d’exécution n’a été lancée. |
| Absence réelle de requêtes réseau externes pendant TEST-11 | NOT VERIFIED | Les chemins statiques du scénario n’appellent aucune ressource externe après les corrections. Aucun navigateur n’a été démarré; l’absence effective de trafic réseau ne peut donc pas être observée dans cet audit. |
| Rendu visuel sans Google Fonts | NOT VERIFIED | Les piles locales sont présentes et aucun service de polices n’est requis par HTML, mais l’apparence réelle n’a pas été observée dans un navigateur. |

## Vérification des diff et modifications locales

- `public/index.html` et `test/e2e/run-isolated.js` sont les seuls fichiers source modifiés pour cette demande; ce rapport est le seul autre fichier créé.
- `public/index.html` contenait déjà des modifications locales (marque, scripts et feuille de style notamment); elles ont été conservées. La sortie `git diff` a été examinée.
- `test/e2e/run-isolated.js` était déjà un fichier non suivi par Git dans l’arbre de travail. Git ne fournit donc pas de diff indexé antérieur pour ce fichier; les fonctions modifiées ont été relues directement après édition. Le fichier est resté non suivi et aucun autre changement local n’a été réinitialisé ou écrasé.
- Aucune modification n’a été apportée aux CSS/JS référencés, aux résultats Xray, aux autres fichiers du dépôt ou aux bases SQLite.

## Risques résiduels

- Les CSS et le JavaScript contiennent encore des URL Unsplash pour d’autres pages ou des produits de démonstration. L’analyse confirme qu’elles ne sont pas sélectionnées par le parcours TEST-11 et ses fixtures actuels; une future modification du markup, des données ou du scénario pourrait les rendre actives.
- Un acteur concurrent capable de remplacer des composants de répertoire entre validation et écriture peut créer une course temporelle que `lstat`/`realpath` ne suppriment pas totalement. Les créations exclusives et les revalidations réduisent ce risque; aucune primitive de descripteur de répertoire sans course n’est employée.
- Les vérifications sont statiques. Elles ne prouvent ni que TEST-11 passe, ni que le navigateur n’émettra aucune requête dans l’environnement réel.

## Conclusion

**FIXES IMPLEMENTED — STATIC CHECKS PASSED**

Cette conclusion porte uniquement sur les corrections et contrôles statiques demandés. Elle ne déclare pas TEST-11 prêt à être exécuté et ne constitue pas une preuve d’exécution réussie.

Confirmation : aucun serveur, scénario, test Playwright, seed, migration, commande npm ou accès à une base SQLite n’a été effectué. Aucun résultat Jira/Xray n’a été modifié.
