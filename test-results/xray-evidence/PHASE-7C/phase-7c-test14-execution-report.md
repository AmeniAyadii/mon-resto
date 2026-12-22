# Phase 7C — rapport d’exécution TEST-14

Date : 2026-12-15

## Vérifications préalables

- `SCENARIO_FILTERS` mappe TEST-14 vers `PHASE2C-AC-14.4`; `runPlaywright()` cible `test/e2e/phase-2c.spec.js` et le filtre du runner ne permet qu’un seul scénario.
- Les gardes du runner créent une DB neuve sous un dossier temporaire, contrôlent les chemins avant l’import de `server/lib/db.js` et rejettent les deux DB protégées ainsi que tout chemin sous `data/`.
- Le serveur enfant écoute sur `127.0.0.1` avec le port 0, puis valide le port attribué avant `E2E_READY`.
- Le dossier de preuves TEST-14 est créé avec un nom de run unique et `mkdirExclusive()`; les collisions sont refusées et les fichiers sont écrits sans écrasement (`wx`).

## Résultat Playwright

Commande exécutée :

```powershell
Remove-Item Env:E2E_CAMPAIGN_DIR -ErrorAction SilentlyContinue
$env:E2E_COLLECT_XRAY_EVIDENCE = '1'
node test/e2e/run-isolated.js --grep TEST-14
```

Résultat : **1 passed (9.5s)**. Un seul test a été exécuté : `PHASE2C-AC-14.4 — Pickup choisi, persisté et affiché au détail`.

## `E2E_SCENARIO_RESULT`

```json
{
  "scenario": "TEST-14",
  "status": "PASS",
  "durationMs": 20466,
  "tests": [
    {
      "name": "PHASE2C-AC-14.4 — Pickup choisi, persisté et affiché au détail",
      "status": "PASS",
      "durationMs": 5303,
      "errors": []
    }
  ],
  "assertionsSummary": "Pickup choisi, persisté et affiché au détail de la commande.",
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
    "screenshots/xray-screenshot-commande-pickup-detail.png",
    "http-responses.json",
    "sqlite-checks.json",
    "browser-diagnostics.json",
    "run.json",
    "evidence.md"
  ]
}
```

Confirmation : `isolationVerified=true`, `serverGracefullyStopped=true` et `temporaryDirectoryRemoved=true`. La sortie indique que le serveur s’est arrêté et que le dossier temporaire possédé a été supprimé.

## Dossier de preuves et fichiers

Dossier du run :

`test-results/xray-evidence/TEST-14/ui-20261215T001927021Z-20548-c20686d8418d98b49090548245e2b650/`

Les six fichiers existent dans ce nouveau dossier :

- `screenshots/xray-screenshot-commande-pickup-detail.png`
- `http-responses.json`
- `sqlite-checks.json`
- `browser-diagnostics.json`
- `run.json`
- `evidence.md`

`run.json` indique TEST-14/PASS et le test AC-14.4. Les réponses HTTP incluent la création de commande en 201. L’export `sqlite-checks.json` confirme `order_type: pickup`, `payment_method: cash`, `payment_status: pending`, `delivery_fee: 0`, total 1234, et un paiement cash/pending de 1234 lié à la commande. L’adresse est masquée dans les exports selon le filtrage des preuves; l’assertion du scénario vérifiant `address: null` a passé. Les diagnostics navigateur sont vides.

## Modifications et résultats externes

Aucun fichier source ni résultat Jira/Xray n’a été modifié. Les preuves n’ont pas été téléversées dans Jira. Aucune DB protégée n’a été utilisée; le run s’est servi de sa DB temporaire isolée.
