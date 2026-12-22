# Phase 8D — rapport d’exécution TEST-15

Date : 2026-12-15

## Validations avant exécution

- `SCENARIO_FILTERS` associe uniquement TEST-15 à `PHASE2C-AC-09.1-09.2`; `specByScenario` cible `test/e2e/phase-2c.spec.js`. Le runner accepte un seul sélecteur `--grep` et le transforme en filtre du titre AC-09.1/09.2. La sortie Playwright confirme un seul test exécuté.
- Les assertions Phase 8B sont présentes : GET HTTP 200 et présence de Pizza Soleil E2E; comparaison des valeurs initiales UI/API; vérification PATCH 200; lecture SQLite en lecture seule de `stock.quantity` avec l’ID dynamique; concordance avec la réponse PATCH et la quantité initiale moins deux; mouvement, valeurs UI rechargées et capture.
- `assertNewTemporaryDb()` exige un fichier neuf dans le répertoire temporaire dédié, hors de `data/`, et exclut explicitement `data/mon-resto.db` et `data/mon-resto-test.db`. `verifiedTestDatabasePath()` revérifie le chemin à l’inspection.
- Le serveur enfant bind sur `127.0.0.1` avec `listen(0, ...)` et valide le port attribué. Les preuves sont activées et écrites dans un répertoire de run exclusif sous TEST-15; les collisions n’écrasent pas les runs précédents.

## Commande exécutée

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-15
```

Playwright : **1 passed (5.2s)**, avec un seul scénario : `PHASE2C-AC-09.1-09.2 — colonnes admin et ajustement stock vérifiés`. Le processus s’est terminé avec le code 0.

## Résultat `E2E_SCENARIO_RESULT`

```json
{
  "scenario": "TEST-15",
  "status": "PASS",
  "durationMs": 11487,
  "tests": [
    {
      "name": "PHASE2C-AC-09.1-09.2 — colonnes admin et ajustement stock vérifiés",
      "status": "PASS",
      "durationMs": 2955,
      "errors": []
    }
  ],
  "assertionsSummary": "Colonnes de stock administrateur et ajustement du stock vérifiés.",
  "browserDiagnostics": [
    {
      "pageErrors": [],
      "consoleErrors": [],
      "failedRequests": [],
      "serverResponses": []
    }
  ],
  "serverErrors": [],
  "error": null,
  "retainedArtifacts": [],
  "isolationVerified": true,
  "serverStopped": true,
  "serverGracefullyStopped": true,
  "temporaryDirectoryRemoved": true,
  "evidenceArtifacts": [
    "screenshots/xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png",
    "http-responses.json",
    "sqlite-checks.json",
    "browser-diagnostics.json",
    "run.json",
    "evidence.md"
  ]
}
```

Confirmations : `isolationVerified=true`, `serverGracefullyStopped=true` et `temporaryDirectoryRemoved=true`. Le runner a confirmé l’arrêt du serveur et la suppression de son répertoire temporaire possédé. Aucune base protégée n’a été utilisée.

## Dossier de preuves

`test-results/xray-evidence/TEST-15/ui-20261215T004031961Z-18404-a0085e287e8dbb7fad40f16942672ee4/`

Les six fichiers générés et vérifiés présents :

1. `screenshots/xray-screenshot-admin-stock-physique-reserve-disponible-ajustement.png` — 259181 octets.
2. `http-responses.json` — 10528 octets.
3. `sqlite-checks.json` — 190 octets.
4. `browser-diagnostics.json` — 94 octets.
5. `run.json` — 756 octets.
6. `evidence.md` — 1688 octets.

`run.json` indique TEST-15/PASS et les trois drapeaux d’isolation/arrêt/nettoyage à `true`. Les réponses archivées montrent GET `/api/admin/stock` en HTTP 200, PATCH `/api/admin/stock/items/1` en HTTP 200, et les valeurs finales `quantity=18`, `reserved=0`, `available=18`. Le snapshot SQLite exporté en preuve en lecture seule indique `item_id=1`, `quantity=18` et un mouvement `adjustment` de `-2`. Les diagnostics navigateur sont vides.

## Jira/Xray et modifications

Aucune preuve n’a été téléversée et aucun résultat Jira/Xray n’a été modifié. Aucun code source n’a été modifié pendant cette exécution. Les preuves antérieures n’ont pas été supprimées ni écrasées; un nouveau dossier exclusif a été créé.
