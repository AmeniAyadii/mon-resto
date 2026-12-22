# Phase 4H — préflight statique de TEST-11

Date : 2026-12-14  
Portée : vérification statique ciblée du parcours TEST-11 après Phase 4G. Les références SCRUM-38 / SCRUM-11 sont reprises du contexte fourni; aucun système Jira/Xray n’a été consulté.

## Parcours et sélection prévus

Commande de lancement proposée, depuis la racine du projet dans PowerShell, pour activer la preuve locale et éviter une copie d’artefacts de campagne héritée :

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-11
```

Le runner identifie `TEST-11`, vérifie qu’il n’y a qu’un seul filtre, sélectionne `test/e2e/phase-2c.spec.js`, puis convertit le grep en filtre littéral `PHASE2C-AC-11.3`. Cette spec contient le test `PHASE2C-AC-11.3 — refus atomique d’un panier multi-articles`. Le filtre Playwright porte sur ce seul titre; il ne sélectionne pas les autres tests de la spec.

Le runner fixe `E2E_SCENARIO=TEST-11` et `E2E_SEED_SCENARIO=PHASE-2C`. Il crée un runDir sous le répertoire temporaire OS et y place `mon-resto-e2e.sqlite`; les gardes du parent et du script enfant contrôlent les chemins avant l’import DB. Les migrations et seeds du futur run s’appliqueraient à cette DB neuve. La fixture ajoute un utilisateur client sentinelle, trois catégories et trois produits E2E, stock initial de 20 unités chacun, ainsi qu’un menu. Le chemin PHASE-2C ajoute un administrateur synthétique; le scénario crée son client synthétique par inscription. Les noms de compte utilisés par les tests sont en `example.invalid`; aucun mot de passe ni jeton n’est reproduit. `createApp()` appelle aussi le seed de démonstration, mais le sentinelle fait prendre à `seed()` la branche base non vide; l’effet éventuel `ensureDemoStock()` reste sur la DB temporaire.

Le scénario ajoute la pizza et la salade au panier, règle le stock de la salade à zéro via l’API admin, vérifie l’état SQLite initial attendu, puis poste une commande pickup/Cash. Il attend HTTP 409 « Stock indisponible » et exige l’égalité des snapshots avant/après (commandes, paiements, réservations, mouvements et stock). Les IDs produits sont lus par nom dans l’API; aucune donnée d’une DB existante n’est présupposée.

## Contrôles

| Contrôle | Résultat | Justification |
|---|---|---|
| 1. Mapping TEST-11 → PHASE2C-AC-11.3 | PASS | `SCENARIO_FILTERS` associe exactement `TEST-11` à `PHASE2C-AC-11.3`; le titre de test dans `phase-2c.spec.js` correspond. |
| 2. Filtre Playwright exact | PASS | `requestedScenario()` et `assertSafePlaywrightArgs()` acceptent un seul sélecteur. `playwrightArgs()` remplace `TEST-11` par `PHASE2C-AC-11.3` et échappe les caractères regex spéciaux. Le runner cible `phase-2c.spec.js`; le grep exact ne cible que le test TEST-11. |
| La commande proposée sélectionne uniquement TEST-11 | PASS | Elle fournit exactement `--grep TEST-11`, sans autres arguments de scénario. Le mapping interne sélectionne le titre unique de TEST-11 dans la spec Phase 2C. |
| 3. Seed PHASE-2C et données synthétiques | PASS | Le runner passe `E2E_SEED_SCENARIO=PHASE-2C`. `seedTestDatabase()` crée des données E2E, puis ajoute l’admin synthétique pour PHASE-2C. Le test inscrit un client synthétique et utilise les comptes catalog fixture / admin / client, tous dans l’espace `example.invalid`. |
| 4. Isolation de la DB temporaire | PASS | `runFunctional()` crée un runDir neuf avec `mkdtemp`, fixe `DB_FILE` et `E2E_EXPECTED_DB_FILE` à `mon-resto-e2e.sqlite`, et valide l’absence du fichier. `playwright.config.js` et `isolated-app.js` recoupent le chemin et son parent canonique. Les gardes excluent les deux bases protégées et l’ensemble de `data/`. |
| 5. Gardes SQLite avant ouverture | PASS | Le parent exécute `assertNewTemporaryDb()` avant spawn. Dans l’enfant, le script vérifie chemins, égalité `DB_FILE`/expected, fichier absent, répertoire temporaire, bases protégées et exclusion de `data/` avant `require('./server/lib/db')`. `db.js` appelle aussi son garde avant `DatabaseSync`; pour le mode fonctionnel il retourne sans contrôle boot-only, donc la protection effective préalable repose sur les gardes parent/enfant du runner. |
| 6. Absence Google Fonts | PASS | `public/index.html` ne contient plus les preconnect ni la stylesheet Google Fonts. Les styles du projet fournissent des piles de polices système/serif locales. |
| 7. Autres ressources externes réellement utilisées par TEST-11 | PASS | La page catalogue utilise le hero local `/images/hero-carte-burger.jpg`; les appels API de l’application sont relatifs à `/api`. Les images de fixture sont une data URI, un chemin local manquant et `null`; aucun nom ne correspond aux clés Unsplash de `PHOTO_OVERRIDES`. L’inscription utilise un fond `.auth-side` local défini ultérieurement dans `premium.css`. Les URL distantes encore présentes concernent d’autres sélecteurs/pages (notamment `.orders-hero-photo`, l’ancien `.hero` ou l’admin); elles ne sont pas actives dans le parcours TEST-11 décrit. |
| 8. Création exclusive du dossier de preuves | PASS | `evidenceDirectory()` valide la racine/scénario puis crée le dossier de run et `screenshots` avec `mkdirExclusive()` sans récursion. Le run label comporte un aléa de 128 bits; toute collision provoque une erreur. |
| 9. Protection contre les liens symboliques | PASS | `assertNoSymlinkComponents()` vérifie avec `lstat` chaque composant depuis la racine autorisée et compare les chemins `realpath`. La destination est ensuite vérifiée contre l’enregistrement du run courant par `assertOwnedEvidenceDirectory()`. |
| 10. Absence d’écrasement de preuves existantes | PASS | `writeExclusiveFile()` vérifie le confinement et l’absence de cible puis écrit avec `flag: 'wx'`. Captures, JSON, `run.json` et `evidence.md` ne remplacent pas de fichier existant. Le résumé est créé après le nettoyage et n’est pas réécrit. Les dossiers historiques ne sont pas supprimés. |
| 11. Protection de `E2E_CAMPAIGN_DIR` | PASS | Le chemin doit être un dossier existant, canonique et sans lien sous `test-results/campaigns`; le root lui-même et tout chemin extérieur sont refusés. En cas d’échec de test, la copie éventuelle va dans un nouveau sous-dossier run exclusif, avec écritures `wx`. La commande proposée enlève cette variable pour ce run. |
| 12. Arrêt serveur et nettoyage du run temporaire | PASS | Le `finally` envoie `E2E_STOP` au processus serveur et attend son événement `exit`; après cinq secondes, il demande son arrêt et attend toujours la fin avant de continuer. `removeOwnedRunDirectory()` vérifie le chemin canonique capturé et le runDir temporaire possédé avant suppression. Si le processus n’émet pas `exit`, le nettoyage n’est pas atteint. |
| Réussite réelle de TEST-11 | NOT VERIFIED | Aucun scénario, navigateur ou serveur n’a été lancé pendant ce préflight. Les assertions et le comportement observé restent à confirmer lors d’une exécution contrôlée. |
| Absence effective de trafic réseau externe | NOT VERIFIED | Les ressources actives du parcours sont locales selon l’analyse statique; aucun navigateur n’a été lancé pour observer le trafic réel. |
| Références Jira/Xray SCRUM-38 / SCRUM-11 | NOT VERIFIED | Ces associations sont fournies par la demande; aucune vérification Jira/Xray n’a été faite. |

## Risques résiduels

- Les CSS et le JavaScript gardent des URL Unsplash pour d’autres pages ou d’autres données. Une évolution du markup, des fixtures ou du scénario pourrait rendre ces ressources actives.
- `lstat`/`realpath` et les créations exclusives réduisent les risques de collision et de liens, mais une course avec un acteur local qui modifie simultanément les répertoires ne peut pas être exclue statiquement.
- Une réussite statique du préflight ne prouve pas le succès fonctionnel du scénario.

## Conclusion

**READY FOR CONTROLLED TEST-11 EXECUTION**

Ce verdict autorise à proposer une exécution contrôlée de TEST-11 selon la commande ci-dessus; il ne signifie pas que le test a été exécuté ou réussi.

Confirmation : aucun serveur, scénario Playwright, seed, migration ou accès à une base SQLite n’a été effectué. Aucun résultat Jira/Xray n’a été modifié.
